import { BOOKING_STATUS } from "../../../shared/rules/constants.js";
 
// Turns a time in milliseconds into "09:05" (Irish format, 24-hour).
const hhmm = (timeMs) => new Date(timeMs).toLocaleTimeString('en-IE', {hour: '2-digit', minute: '2-digit'});
 
// For a free space on the admin map: "Next: 09:00-10:00" for its soonest confirmed booking
// that hasn't started yet, or null if there is none. Holds don't count, they aren't bookings yet.
export function nextBooked(spaceId, bookings, now){
    const upcoming = bookings
        // Only this space's bookings that are confirmed (a hold isn't a booking yet) and still to come
        // (start is later than now). Once a booking starts, the space isn't free any more.
        .filter((booking) => booking.spaceId === spaceId && booking.status === BOOKING_STATUS.CONFIRMED && booking.start > now)
        .sort((first, second) => first.start - second.start);
    // Soonest first, so upcoming[0] is the next one.
    if (upcoming.length === 0) return null;
    return `Next: ${hhmm(upcoming[0].start)}-${hhmm(upcoming[0].end)}`;
}