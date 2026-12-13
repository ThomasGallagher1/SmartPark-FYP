import { BOOKING_STATUS } from "../../../shared/rules/constants.js";

const hhmm = (ms) => new Date(ms).toLocaleTimeString('en-IE', {hour: '2-digit', minute: '2-digit'});

export function nextBooked(spaceId, bookings, now){
    const upcoming = bookings
        .filter((b) => b.spaceId === spaceId && b.status === BOOKING_STATUS.CONFIRMED && b.start > now)
        .sort((a,b) => a.start - b.start);
    if (upcoming.length === 0) return null;
    return `Next: ${hhmm(upcoming[0].start)}-${hhmm(upcoming[0].end)}`;
}