import { SPACE_IDS, BOOKING_STATUS, HOLD_MS } from "../../shared/rules/constants.js";
import { mapStateFor, isInToleranceWindow, plateIsValid, isHoldActive, isLiveBooking, isInBookedWindow, windowsOverlap } from "../../shared/rules/booking.js";
import { validateReading, validateStatus } from "./validate.js";
import { ACTIVE_NODE_ID, NODE_OFFLINE_ALLOWANCE_S } from "./config.js";

export function createCore({bookings, plateOf, activeNodeId = ACTIVE_NODE_ID}){
    const seen = new Set();
    const observations = {};
    const nodes = {};
    const faultySpaces = new Set();
    let nextBookingNumber = bookings.length + 1;

    function heardFrom(nodeId, now){
        nodes[nodeId] = {...nodes[nodeId], lastHeardAt: now};
    }

    function markArrival(spaceId, plate, now){
        for(const b of bookings){
            if(b.spaceId === spaceId && !b.arrivedAt && isInToleranceWindow(b, now) && plateIsValid(plate, plateOf(b.userId))){
                b.arrivedAt = now;
            }
        }
    }

    function handleMessage(nodeId, kind, message, now){
        if(kind === 'online'){
            if(!message || typeof message.online !== 'boolean') return {result: 'rejected', reason: 'bad online'};
            nodes[nodeId] = { ...nodes[nodeId], online: message.online};
            if (message.online) heardFrom(nodeId, now);
            return{result: 'accepted'};
        }

        const problem = kind === 'reading' ? validateReading(message) : kind === 'status' ? validateStatus(message) : 'unknown kind';
        if(problem) return {result: 'rejected', reason: problem};

        const key = `${nodeId}:${message.boot_id}:${message.seq}`;
        if (seen.has(key)) return {result: 'duplicate'};
        seen.add(key);
        heardFrom(nodeId, now);

        if(kind === 'status'){
            nodes[nodeId].nextReportS = message.next_report_s;
            return{result: 'accepted'};
        }

        if(nodeId !== activeNodeId) return {result: 'ignored', reason: 'not the active node'};
        const obs = {
            occupied: message.occupied,
            plate: message.plate,
            plateConf: message.plate_confidence,
            lux: message.lux
        };
        observations[message.space_id] = obs;
        if(obs.occupied && obs.plate) markArrival(message.space_id, obs.plate, now);
        return{result: 'accepted'};
    }

    function isNodeOffline(nodeId, now){
        const node = nodes[nodeId];
        if(!node || node.lastHeardAt == null) return true;
        if(node.online === false) return true;
        if(node.nextReportS == null) return false;
        return now > node.lastHeardAt + (node.nextReportS + NODE_OFFLINE_ALLOWANCE_S) * 1000;
    }

    function setSpaceFault(spaceId, isFaulty){
        if(isFaulty) faultySpaces.add(spaceId);
        else faultySpaces.delete(spaceId);
    }

    function clockJumped(ms){
        for (const node of Object.values(nodes)){
            if(node.lastHeardAt != null) node.lastHeardAt += ms;
        }
    }

    function spaceStates(now){
        const nodeDown = isNodeOffline(activeNodeId, now);
        return SPACE_IDS.map((spaceId) => ({
            spaceId,
            ...mapStateFor(spaceId, {
                bookings, observation: observations[spaceId], plateOf, now,
                fault: nodeDown || faultySpaces.has(spaceId),            
            }),
        }));
    }

    function holdSpace(userId, spaceId, start, end, now){
        if(!SPACE_IDS.includes(spaceId))return{error: 'Unknown space'};
        const clash = bookings.some((b) => b.spaceId === spaceId && (isLiveBooking(b, now) || isHoldActive(b, now)) && windowsOverlap(start, end, b.start, b.end));
        if(clash) return {error: 'That space is already taken for that time'};
        const booking = {id: `b${nextBookingNumber++}`, userId, spaceId, start, end, status: BOOKING_STATUS.HELD, heldUntil: now + HOLD_MS, arrivedAt: null};
        bookings.push(booking);
        return{booking};
    }

    function confirmBooking(bookingId, now){
        const booking = bookings.find((b) => b.id === bookingId);
        if(!booking || !isHoldActive(booking, now)) return {error: 'the hold has run out. Pick a space again'};
        booking.status = BOOKING_STATUS.CONFIRMED;
        return {booking};
    }

    function checkIn(bookingId, now){
        const booking = bookings.find((b) => b.id === bookingId);
        if(!booking || !isLiveBooking(booking, now) || !isInBookedWindow(booking, now)) return {error: 'You can only check in during your booking'};
        booking.checkedInAt = now;
        return {booking};
    }

    function listBookings(now){
        return bookings
            .filter((b) => b.status === BOOKING_STATUS.CONFIRMED || isHoldActive(b, now))
            .sort((a, b) => a.start - b.start);
    }

    return{handleMessage, clockJumped, spaceStates, isNodeOffline, setSpaceFault, holdSpace, confirmBooking, checkIn, listBookings};
}
