// core.js – the heart of the backend. It takes in messages from the nodes, remembers what each
// space looks like, works out every space's map state with the shared rules, and handles
// bookings. Express (app.js) and MQTT (subscriber.js) just call into it.
import { SPACE_IDS, BOOKING_STATUS, HOLD_MS } from "../../shared/rules/constants.js";
import { mapStateFor, isInToleranceWindow, plateIsValid, isHoldActive, isLiveBooking, isInBookedWindow, windowsOverlap } from "../../shared/rules/booking.js";
import { validateReading, validateStatus } from "./validate.js";
import { ACTIVE_NODE_ID, NODE_OFFLINE_ALLOWANCE_S } from "./config.js";
 
// Makes a core. Everything it remembers is private; the only way in is the functions it returns.
export function createCore({bookings, plateOf, activeNodeId = ACTIVE_NODE_ID}){
    const seenMessages = new Set();      // node + boot_id + seq of every message already handled
    const latestReadings = {};           // spaceId → what the camera last reported there
    const nodes = {};                    // nodeId → { lastHeardAt, nextReportS, online }
    const faultySpaces = new Set();      // demo setting: spaces forced to show a fault
    let nextBookingNumber = bookings.length + 1;
 
    // Remember that we heard from a node, on the backend's own clock.
    function heardFrom(nodeId, now){
        // ...nodes[nodeId] copies what we already know (e.g. nextReportS) and only replaces lastHeardAt.
        nodes[nodeId] = {...nodes[nodeId], lastHeardAt: now};
    }
 
    // The first time the booked car is seen in its space, mark the booking as arrived,
    // so it can't become a no-show.
    function markArrival(spaceId, plate, now){
        for(const booking of bookings){
            // This space, not already marked, near its booked time (10 min either side), and the right plate.
            if(booking.spaceId === spaceId && !booking.arrivedAt && isInToleranceWindow(booking, now) && plateIsValid(plate, plateOf(booking.userId))){
                booking.arrivedAt = now;
            }
        }
    }
 
    // Takes in one message from a node. kind is 'reading', 'status' or 'online'.
    // Returns { result: 'accepted' | 'duplicate' | 'ignored' | 'rejected', reason? }.
    function handleMessage(nodeId, kind, message, now){
        // Online / offline from the Pi (offline is its last will, sent by the broker if it vanishes).
        if(kind === 'online'){
            if(!message || typeof message.online !== 'boolean') return {result: 'rejected', reason: 'bad online'};
            nodes[nodeId] = { ...nodes[nodeId], online: message.online};
            if (message.online) heardFrom(nodeId, now);
            return{result: 'accepted'};
        }
 
        // Check the message before trusting it.
        // Readings and statuses each have their own checks; any other kind is rejected.
        const problem = kind === 'reading' ? validateReading(message) : kind === 'status' ? validateStatus(message) : 'unknown kind';
        if(problem) return {result: 'rejected', reason: problem};
 
        // QoS 1 can deliver the same message twice: same node + boot_id + seq means already handled.
        const messageKey = `${nodeId}:${message.boot_id}:${message.seq}`;
        if (seenMessages.has(messageKey)) return {result: 'duplicate'};
        seenMessages.add(messageKey);
        heardFrom(nodeId, now);
 
        // A heartbeat: remember when the node promised to check in next.
        if(kind === 'status'){
            nodes[nodeId].nextReportS = message.next_report_s;
            return{result: 'accepted'};
        }
 
        // A reading. Only the active node's readings change the map. The field names are turned
        // into the ones the shared rules use (plate_confidence → plateConf).
        if(nodeId !== activeNodeId) return {result: 'ignored', reason: 'not the active node'};
        const observation = {
            occupied: message.occupied,
            plate: message.plate,
            plateConf: message.plate_confidence,
            lux: message.lux
        };
        latestReadings[message.space_id] = observation;
        if(observation.occupied && observation.plate) markArrival(message.space_id, observation.plate, now);
        return{result: 'accepted'};
    }
 
    // Is this node offline? Never heard from, said it's offline, or silent for longer than it
    // promised plus the allowance. The * 1000 turns seconds into milliseconds.
    function isNodeOffline(nodeId, now){
        const node = nodes[nodeId];
        if(!node || node.lastHeardAt == null) return true;
        if(node.online === false) return true;
        // Heard from it but no heartbeat yet, so there's no promise to break: treat it as online.
        if(node.nextReportS == null) return false;
        return now > node.lastHeardAt + (node.nextReportS + NODE_OFFLINE_ALLOWANCE_S) * 1000;
    }
 
    // Demo setting: make one space show a fault (true) or clear it (false).
    function setSpaceFault(spaceId, isFaulty){
        if(isFaulty) faultySpaces.add(spaceId);
        else faultySpaces.delete(spaceId);
    }
 
    // Demo: the demo clock just jumped by jumpMs. Move every node's "last heard" time with it,
    // so jumping from 00:10 to 09:00 doesn't look like 9 hours of silence.
    function clockJumped(jumpMs){
        for (const node of Object.values(nodes)){
            if(node.lastHeardAt != null) node.lastHeardAt += jumpMs;
        }
    }
 
    // The map state of every space at `now`. A space shows a fault if the whole node is down,
    // or if the demo has marked that one space faulty.
    function spaceStates(now){
        const nodeDown = isNodeOffline(activeNodeId, now);
        return SPACE_IDS.map((spaceId) => ({
            spaceId,
            ...mapStateFor(spaceId, {
                bookings, observation: latestReadings[spaceId], plateOf, now,
                fault: nodeDown || faultySpaces.has(spaceId),            
            }),
        }));
    }
 
    // ---- Booking actions (the website calls these through app.js) ----
 
    // Step 1 of booking: hold a space for 3 minutes, unless a booking or another hold already
    // has it for an overlapping time.
    function holdSpace(userId, spaceId, start, end, now){
        if(!SPACE_IDS.includes(spaceId))return{error: 'Unknown space'};
        // A clash is any booking for this space that still counts (confirmed or a running hold)
        // and overlaps the hours asked for.
        const clash = bookings.some((existing) => existing.spaceId === spaceId && (isLiveBooking(existing, now) || isHoldActive(existing, now)) && windowsOverlap(start, end, existing.start, existing.end));
        if(clash) return {error: 'That space is already taken for that time'};
        // A new ID (b4, b5, ...) and a hold that runs out 3 minutes from now.
        const booking = {id: `b${nextBookingNumber++}`, userId, spaceId, start, end, status: BOOKING_STATUS.HELD, heldUntil: now + HOLD_MS, arrivedAt: null};
        bookings.push(booking);
        return{booking};
    }
 
    // Step 2 of booking: confirm the hold, but only while it's still running.
    function confirmBooking(bookingId, now){
        const booking = bookings.find((candidate) => candidate.id === bookingId);
        if(!booking || !isHoldActive(booking, now)) return {error: 'the hold has run out. Pick a space again'};
        booking.status = BOOKING_STATUS.CONFIRMED;
        return {booking};
    }
 
    // "I'm here": only during the student's own booking, and before it becomes a no-show.
    function checkIn(bookingId, now){
        const booking = bookings.find((candidate) => candidate.id === bookingId);
        // Refused if the booking doesn't exist, isn't confirmed, has become a no-show, or isn't running right now.
        if(!booking || !isLiveBooking(booking, now) || !isInBookedWindow(booking, now)) return {error: 'You can only check in during your booking'};
        booking.checkedInAt = now;
        return {booking};
    }
 
    // Every booking that's confirmed, or held with time left, earliest first.
    function listBookings(now){
        return bookings
            .filter((booking) => booking.status === BOOKING_STATUS.CONFIRMED || isHoldActive(booking, now))
            .sort((first, second) => first.start - second.start);
    }
 
    // The only functions the rest of the backend is allowed to use.
    return{handleMessage, clockJumped, spaceStates, isNodeOffline, setSpaceFault, holdSpace, confirmBooking, checkIn, listBookings};
}