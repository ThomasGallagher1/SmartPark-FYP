import {OPEN_HOUR, CLOSE_HOUR, PLATE_MIN_LENGTH, PLATE_MAX_LENGTH, TOLERANCE_MS, NO_SHOW_MS, MIN_PLATE_CONFIDENCE, MIN_LUX, BOOKING_STATUS, MAP_STATE, MAP_STATE_PRIORITY, TIME} from './constants.js';

export function startOfDay(ms){
    const date = new Date(ms);
    date.setHours(0, 0, 0, 0);
    return date.getTime();
}

export function isSameDay(ms1, ms2){
    return startOfDay(ms1) === startOfDay(ms2);
}

export function atHour(Dayms, hour){
    const date = new Date(startOfDay(Dayms));
    date.setHours(hour, 0, 0, 0);
    return date.getTime();
}

export function slotStartHours(){
    const hours = [];
    for(let hour = OPEN_HOUR; hour < CLOSE_HOUR; hour++){
        hours.push(hour);
    }
    return hours;
}

export function windowsOverlap(start1, end1, start2, end2){
    return start1 < end2 && start2 < end1;
}

export function normalizePlate(plate){
    if (plate == null) return '';
    return String(plate).toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function validatePlate(raw){
    const plate = normalizePlate(raw);
    if (plate.length < PLATE_MIN_LENGTH) return `Plate must be at least ${PLATE_MIN_LENGTH} character`;
    if (plate.length > PLATE_MAX_LENGTH) return `Plate must be at most ${PLATE_MAX_LENGTH} characters`;
    return null;
}

export function plateIsValid(a,b){
    const pa = normalizePlate(a);
    const pb = normalizePlate(b);
    return pa.length > 0 && pa === pb;
}

export function isInBookedWindow(booking, now){
    return now >= booking.start && now < booking.end;
}

export function isInToleranceWindow(booking, now){
    return now >= booking.start - TOLERANCE_MS && now < booking.end + TOLERANCE_MS;
}

export function noShowTime(booking){
    return booking.start + NO_SHOW_MS;
}

export function isNoShow(booking, now){
    return booking.status === BOOKING_STATUS.CONFIRMED && !booking.arrivedAt && !booking.checkedInAt && now >= noShowTime(booking);
}

export function isLiveBooking(booking, now){
    return booking.status === BOOKING_STATUS.CONFIRMED && !isNoShow(booking, now);
}

export function leaveByTime(booking){
    return booking.end + TOLERANCE_MS;
}

export function minutesToLeave(leaveBy, now){
    return Math.max(0, Math.ceil((leaveBy - now) / TIME.MINUTE));
}

export function isHoldActive(booking, now){
    return booking.status === BOOKING_STATUS.HELD && now < booking.heldUntil;
}

export function isUnclearRead(observation){
    if (!observation || !observation.occupied) return false;
    if (!observation.plate) return true;
    if (observation.plateConf != null && observation.plateConf < MIN_PLATE_CONFIDENCE) return true;
    if (observation.lux != null && observation.lux < MIN_LUX) return true;
    return false;
}

export function mapStateFor(spaceId, context){
    const { bookings, observation, plateOf, now, fault = false } = context;
    const observations = observation || {occupied: false};
    const here = bookings.filter((b) => b.spaceId === spaceId && isLiveBooking(b, now));
    const current = here.find((b) => isInBookedWindow(b, now));
    const candidates = [];

    if (observations.occupied){
        if(isUnclearRead(observations)){
            candidates.push({state:MAP_STATE.FLAGGED, booking: current, reason: 'Camera could not read the plate clearly. '});
        } else if (current){
            const justEnded = here.find((b) => now >= b.end && now < leaveByTime(b) && plateIsValid(observations.plate, plateOf(b.userId)));    
            if (plateIsValid(observations.plate, plateOf(current.userId))){
                candidates.push({state:MAP_STATE.OCCUPIED, booking: current, reason: 'Plate matches the booking.'});
            } else if (justEnded){
                candidates.push({state:MAP_STATE.LEAVING, booking: justEnded, leaveBy: leaveByTime(justEnded), reason: 'Booking has ended. The car has a few minutes to leave.'});
            } else{
                candidates.push({state:MAP_STATE.UNAUTHORIZED, booking: current, reason: 'Plate does not match the booking.'});
            }
        } else {
            const match = here.find((b) => isInToleranceWindow(b, now) && plateIsValid(observations.plate, plateOf(b.userId)));
            if (match && now >= match.end){
                candidates.push({state:MAP_STATE.LEAVING, booking: match, leaveBy:leaveByTime(match),reason: 'Booking has ended. The car has a few minutes to leave'});
            } else if (match){
                candidates.push({state:MAP_STATE.OCCUPIED, booking: match, reason: 'Arrived a little before the booking starts.'});
            } else {
                candidates.push({state:MAP_STATE.UNAUTHORIZED, booking: null, reason: 'Car is in the space without a booking.'});
            }
        }
    }else{
        const waiting = here.find((b) => now >= b.start - TOLERANCE_MS && now < b.end);
        const hold = bookings.find((b) => b.spaceId === spaceId && isHoldActive(b, now));
        if(current && current.checkedInAt){
            candidates.push({state: MAP_STATE.OCCUPIED, booking: current, reason: "Student pressed I'm here"});
        } else if (waiting){
            candidates.push({state:MAP_STATE.RESERVED, booking: waiting, reason: 'Booking is active but the car has not arrived yet.'});
        } else if (hold){
            candidates.push({state:MAP_STATE.RESERVED, booking: hold, reason: 'On hold: someone is currently booking this space'});
        }
    }

    if (fault){
        candidates.push({state:MAP_STATE.FAULT, booking: current, reason: 'Camera is reporting a fault.'});
    }

    candidates.push({state:MAP_STATE.AVAILABLE, booking: null, reason: 'Space is available.'});

    candidates.sort((a,b) => MAP_STATE_PRIORITY.indexOf(a.state) - MAP_STATE_PRIORITY.indexOf(b.state));
    return candidates[0];
}

