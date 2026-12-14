// booking.js – the booking and map rules, shared by the website and the backend so they
// always agree. Every function is given "now" rather than reading the clock, so tests can
// pick any time they like.
import {OPEN_HOUR, CLOSE_HOUR, PLATE_MIN_LENGTH, PLATE_MAX_LENGTH, TOLERANCE_MS, NO_SHOW_MS, MIN_PLATE_CONFIDENCE, MIN_LUX, BOOKING_STATUS, MAP_STATE, MAP_STATE_PRIORITY, TIME} from './constants.js';
 
// ---- Time helpers ----
 
// Midnight at the start of the day that `ms` falls on.
export function startOfDay(ms){
    const date = new Date(ms);
    // Hours, minutes, seconds, milliseconds all to 0, in local (Irish) time.
    date.setHours(0, 0, 0, 0);
    return date.getTime();
}
 
// True if both times fall on the same calendar day.
export function isSameDay(firstMs, secondMs){
    return startOfDay(firstMs) === startOfDay(secondMs);
}
 
// A given hour (e.g. 9 for 09:00) on the same day as `dayMs`.
export function atHour(dayMs, hour){
    const date = new Date(startOfDay(dayMs));
    date.setHours(hour, 0, 0, 0);
    return date.getTime();
}
 
// The start hour of every bookable slot: 8, 9, ... 18 (the last slot ends at 19:00).
export function slotStartHours(){
    const hours = [];
    for(let hour = OPEN_HOUR; hour < CLOSE_HOUR; hour++){
        hours.push(hour);
    }
    return hours;
}
 
// True if two time windows overlap. Windows that only touch (one ends as the next starts) don't.
export function windowsOverlap(start1, end1, start2, end2){
    // Each must start before the other ends. 09:00-10:00 and 10:00-11:00 fail this, so they don't clash.
    return start1 < end2 && start2 < end1;
}
 
// ---- Plates ----
 
// Cleans up a plate: capitals, letters and digits only ("231-g-test" → "231GTEST").
export function normalizePlate(plate){
    if (plate == null) return '';
    // [^A-Z0-9] = anything that isn't a capital letter or digit; /g = remove every one, not just the first.
    return String(plate).toUpperCase().replace(/[^A-Z0-9]/g, '');
}
 
// Checks a typed plate's length. Returns an error message, or null if it's fine.
export function validatePlate(raw){
    const plate = normalizePlate(raw);
    if (plate.length < PLATE_MIN_LENGTH) return `Plate must be at least ${PLATE_MIN_LENGTH} character`;
    if (plate.length > PLATE_MAX_LENGTH) return `Plate must be at most ${PLATE_MAX_LENGTH} characters`;
    return null;
}
 
// True only if two plates are exactly the same once cleaned up. One character off is a mismatch.
export function plateIsValid(plateA, plateB){
    const cleanA = normalizePlate(plateA);
    const cleanB = normalizePlate(plateB);
    // length > 0 so two missing plates don't count as a match.
    return cleanA.length > 0 && cleanA === cleanB;
}
 
// ---- Booking timing ----
 
// True while `now` is inside the booked hours themselves.
export function isInBookedWindow(booking, now){
    // From the start up to (not including) the end, so a 09:00-10:00 booking is over at 10:00 exactly.
    return now >= booking.start && now < booking.end;
}
 
// The booked hours stretched by the grace period at both ends (arrive a bit early, leave a bit late).
export function isInToleranceWindow(booking, now){
    // 10 min before the start until 10 min after the end.
    return now >= booking.start - TOLERANCE_MS && now < booking.end + TOLERANCE_MS;
}
 
// The moment a booking becomes a no-show if the car hasn't arrived.
export function noShowTime(booking){
    return booking.start + NO_SHOW_MS;
}
 
// True once a confirmed booking's car hasn't been seen and the student hasn't pressed "I'm here" in time.
export function isNoShow(booking, now){
    // All four must be true: a real booking, no car seen, no "I'm here", and 15 min have passed.
    return booking.status === BOOKING_STATUS.CONFIRMED && !booking.arrivedAt && !booking.checkedInAt && now >= noShowTime(booking);
}
 
// A booking that still counts: confirmed and not a no-show.
export function isLiveBooking(booking, now){
    return booking.status === BOOKING_STATUS.CONFIRMED && !isNoShow(booking, now);
}
 
// When the car must be gone after its booking ends (admin only: the grace period isn't advertised).
export function leaveByTime(booking){
    return booking.end + TOLERANCE_MS;
}
 
// Whole minutes left to leave, rounded up and never below 0, for the "4 min to leave" countdown.
export function minutesToLeave(leaveBy, now){
    // Rounded up so 30 seconds left still shows "1 min", not "0 min".
    return Math.max(0, Math.ceil((leaveBy - now) / TIME.MINUTE));
}
 
// True while a hold is still running (the student has 3 minutes to confirm).
export function isHoldActive(booking, now){
    return booking.status === BOOKING_STATUS.HELD && now < booking.heldUntil;
}
 
// ---- Camera reads ----
 
// True if the camera saw a car but its read can't be trusted: no plate, unsure reader, or too dark.
export function isUnclearRead(observation){
    // No reading, or no car: nothing to be unclear about.
    if (!observation || !observation.occupied) return false;
    if (!observation.plate) return true;
    // != null: a value that wasn't sent isn't held against the read, only a low one is.
    if (observation.plateConf != null && observation.plateConf < MIN_PLATE_CONFIDENCE) return true;
    if (observation.lux != null && observation.lux < MIN_LUX) return true;
    return false;
}
 
// ---- The map state of a space ----
 
// Works out which of the seven map states a space is in at `now`. Every state that applies is
// collected as a candidate, then MAP_STATE_PRIORITY picks the winner.
export function mapStateFor(spaceId, context){
    const { bookings, observation, plateOf, now, fault = false } = context;
    // What the camera currently sees here (treated as empty if nothing has been reported yet).
    const seen = observation || {occupied: false};
    // This space's bookings that still count, and the one running right now (if any).
    const liveBookingsHere = bookings.filter((booking) => booking.spaceId === spaceId && isLiveBooking(booking, now));
    const currentBooking = liveBookingsHere.find((booking) => isInBookedWindow(booking, now));
    const candidates = [];
 
    // A car is in the space.
    if (seen.occupied){
        if(isUnclearRead(seen)){
            // Can't read the plate, so an admin needs to look.
            candidates.push({state:MAP_STATE.FLAGGED, booking: currentBooking, reason: 'Camera could not read the plate clearly. '});
        } else if (currentBooking){
            // A booking is running. The right car is green; the previous booking's car still in its
            // grace period is orange; any other car is red.
            // justEnded: a booking here that has ended, is still in its 10 min grace, and matches this car.
            const justEnded = liveBookingsHere.find((booking) => now >= booking.end && now < leaveByTime(booking) && plateIsValid(seen.plate, plateOf(booking.userId)));    
            if (plateIsValid(seen.plate, plateOf(currentBooking.userId))){
                candidates.push({state:MAP_STATE.OCCUPIED, booking: currentBooking, reason: 'Plate matches the booking.'});
            } else if (justEnded){
                candidates.push({state:MAP_STATE.LEAVING, booking: justEnded, leaveBy: leaveByTime(justEnded), reason: 'Booking has ended. The car has a few minutes to leave.'});
            } else{
                candidates.push({state:MAP_STATE.UNAUTHORIZED, booking: currentBooking, reason: 'Plate does not match the booking.'});
            }
        } else {
            // No booking running. The car is only OK if its booking has just ended (orange) or is
            // about to start (green); otherwise it has no booking (red).
            const nearbyBooking = liveBookingsHere.find((booking) => isInToleranceWindow(booking, now) && plateIsValid(seen.plate, plateOf(booking.userId)));
            // Its car, within the 10 min either side. If the booking has ended, it's leaving; if not, it's early.
            if (nearbyBooking && now >= nearbyBooking.end){
                candidates.push({state:MAP_STATE.LEAVING, booking: nearbyBooking, leaveBy:leaveByTime(nearbyBooking),reason: 'Booking has ended. The car has a few minutes to leave'});
            } else if (nearbyBooking){
                candidates.push({state:MAP_STATE.OCCUPIED, booking: nearbyBooking, reason: 'Arrived a little before the booking starts.'});
            } else {
                candidates.push({state:MAP_STATE.UNAUTHORIZED, booking: null, reason: 'Car is in the space without a booking.'});
            }
        }
    }else{
        // The space is empty. Green if the student pressed "I'm here"; blue if a booking is about
        // to start or running, or if someone has it on hold right now.
        // Running now, or starting within the next 10 minutes.
        const upcomingBooking = liveBookingsHere.find((booking) => now >= booking.start - TOLERANCE_MS && now < booking.end);
        // Searches all bookings, not liveBookingsHere: a hold isn't confirmed yet, so that list leaves it out.
        const activeHold = bookings.find((booking) => booking.spaceId === spaceId && isHoldActive(booking, now));
        if(currentBooking && currentBooking.checkedInAt){
            candidates.push({state: MAP_STATE.OCCUPIED, booking: currentBooking, reason: "Student pressed I'm here"});
        } else if (upcomingBooking){
            candidates.push({state:MAP_STATE.RESERVED, booking: upcomingBooking, reason: 'Booking is active but the car has not arrived yet.'});
        } else if (activeHold){
            candidates.push({state:MAP_STATE.RESERVED, booking: activeHold, reason: 'On hold: someone is currently booking this space'});
        }
    }
 
    // A camera or node fault can apply on top of anything else.
    if (fault){
        candidates.push({state:MAP_STATE.FAULT, booking: currentBooking, reason: 'Camera is reporting a fault.'});
    }
 
    // Always a fallback: if nothing else applies, the space is free.
    candidates.push({state:MAP_STATE.AVAILABLE, booking: null, reason: 'Space is available.'});
 
    // Highest priority first (earlier in MAP_STATE_PRIORITY), and that one wins.
    // indexOf gives each state's place in the priority list (fault = 0); the smallest number sorts first.
    candidates.sort((first, second) => MAP_STATE_PRIORITY.indexOf(first.state) - MAP_STATE_PRIORITY.indexOf(second.state));
    return candidates[0];
}