// nextBooked.test.js – tests for the "Next: HH:MM-HH:MM" label on free admin spaces.
import { nextBooked } from "./nextBooked.js";
 
// A time on demo day (15 Dec 2026; JavaScript months start at 0, so 11 = December).
const at = (hour) => new Date(2026, 11, 15, hour).getTime();
// A quick way to make a booking for one space between two hours.
const booking = (spaceId, startHour, endHour, status = 'confirmed') => ({spaceId, start: at(startHour), end: at(endHour), status});
 
// Which booking the label shows, and which ones it ignores.
describe('next booking on the admin map', () => {
    test('shows nothing when the space has no bookings', () => {
        expect(nextBooked('S2', [], at(0))).toBeNull();
    });
 
    test('shows the soonest booking only', () => {
        const bookings = [booking('S2', 10, 12), booking('S2', 9, 10)];
        expect(nextBooked('S2', bookings, at(0))).toBe('Next: 09:00-10:00');
    });
 
    test('shows a later booking when it is the only one', () => {
        const bookings = [booking('S2', 14, 15)];
        expect(nextBooked('S2', bookings, at(0))).toBe('Next: 14:00-15:00');
    });
 
    test('ignores holds, other spaces and bookings that have already started', () => {
        const bookings = [booking('S2', 9, 10, 'held'), booking('S3', 9, 10), booking('S2', 8 ,9)];
        expect(nextBooked('S2', bookings, at(8))).toBeNull();
    });
})