// demoData.js – a hardcoded list of users and bookings for the demo. There's no database yet
// (Supabase comes in January). Made-up plates only.
import { atHour } from "../../shared/rules/booking.js";
import { BOOKING_STATUS } from "../../shared/rules/constants.js";
 
// The demo users. Sam is the student who books on the website.
export const USERS = [
    {id: 'u1', name: 'Sam', plate: 'DEMO456'},
    {id: 'u2', name: 'Alex', plate: 'TEST123'},
    {id: 'u3', name: 'Joe', plate: 'FAKE456'},
    {id: 'u4', name: 'Pat', plate: 'TEST789'},
];
 
// A user's plate, or null if there's no such user.
export function plateOf(userId){
    const user = USERS.find((person) => person.id === userId);
    return user ? user.plate : null;
}
 
// Bookings the tests use, all on the day that `dayMs` falls on.
export function makeDemoBookings(dayMs){
    return[
        {id: 'b1', userId: 'u1', spaceId: 'S1', start: atHour(dayMs, 9), end: atHour(dayMs, 11), status: BOOKING_STATUS.CONFIRMED, arrivedAt: null},
        {id: 'b2', userId: 'u2', spaceId: 'S2', start: atHour(dayMs, 10), end: atHour(dayMs, 12), status: BOOKING_STATUS.CONFIRMED, arrivedAt: null},
        {id: 'b3', userId: 'u3', spaceId: 'S3', start: atHour(dayMs, 14), end: atHour(dayMs, 15), status: BOOKING_STATUS.CONFIRMED, arrivedAt: null},
    ]
}
 
// Bookings for the 15 Dec demo story (S1 = A, S2 = B, S3 = C, S4 = D):
//   A: Joe 08:00-09:00 (parked since 08:05), then Pat 09:00-10:00, so orange at 09:00, blue when Joe leaves
//   B: free, for Sam to book at 00:10
//   C: Alex 09:00-10:00, so red when the wrong car parks
//   D: free, made faulty with the demo button
// Joe's arrivedAt is set so his booking isn't treated as a no-show before the demo starts.
export function makeStoryBookings(dayMs){
    return [
        {id: 'b1', userId: 'u3', spaceId: 'S1', start: atHour(dayMs, 8), end: atHour(dayMs, 9), status: BOOKING_STATUS.CONFIRMED, arrivedAt: atHour(dayMs, 8) + 5 * 60 * 1000},
        {id: 'b2', userId: 'u4', spaceId: 'S1', start: atHour(dayMs, 9), end: atHour(dayMs, 10), status: BOOKING_STATUS.CONFIRMED, arrivedAt: null},
        {id: 'b3', userId: 'u2', spaceId: 'S3', start: atHour(dayMs, 9), end: atHour(dayMs, 10), status: BOOKING_STATUS.CONFIRMED, arrivedAt: null},
    ];
}