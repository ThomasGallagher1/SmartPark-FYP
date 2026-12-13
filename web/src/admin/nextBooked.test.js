import { nextBooked } from "./nextBooked.js";

const at = (hour) => new Date(2026, 11, 15, hour).getTime();
const booking = (spaceId, startHour, endHour, status = 'confirmed') => ({spaceId, start: at(startHour), end: at(endHour), status});

describe('next booking on the admin map', () => {
    test('no booking on the admin map', () => {
        expect(nextBooked('S2', [], at(0))).toBeNull();
    });

    test('shows the soonest booking only', () => {
        const bookings = [booking('S2', 10, 12), booking('S2', 9, 10)];
        expect(nextBooked('S2', bookings, at(0))).toBe('Next: 09:00-10:00');
    });

    test('a later booking still shows when there is only one', () => {
        const bookings = [booking('S2', 14, 15)];
        expect(nextBooked('S2', bookings, at(0))).toBe('Next: 14:00-15:00');
    });

    test('holds, other spaces and bookings already started are ignored', () => {
        const bookings = [booking('S2', 9, 10, 'held'), booking('S3', 9, 10), booking('S2', 8 ,9)];
        expect(nextBooked('S2', bookings, at(8))).toBeNull();
    });
})