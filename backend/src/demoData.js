import { atHour } from "../../shared/rules/booking.js";
import { BOOKING_STATUS } from "../../shared/rules/constants.js";

export const USERS = [
    {id: 'u1', name: 'Sam', plate: 'DEMO456'},
    {id: 'u2', name: 'Alex', plate: 'TEST123'},
    {id: 'u3', name: 'Joe', plate: 'FAKE456'},
    {id: 'u4', name: 'Pat', plate: 'TEST789'},
];

export function plateOf(userId){
    const user = USERS.find((u) => u.id === userId);
    return user ? user.plate : null;
}

export function makeDemoBookings(dayMs){
    return[
        {id: 'b1', userId: 'u1', spaceId: 'S1', start: atHour(dayMs, 9), end: atHour(dayMs, 11), status: BOOKING_STATUS.CONFIRMED, arrivedAt: null},
        {id: 'b2', userId: 'u2', spaceId: 'S2', start: atHour(dayMs, 10), end: atHour(dayMs, 12), status: BOOKING_STATUS.CONFIRMED, arrivedAt: null},
        {id: 'b3', userId: 'u3', spaceId: 'S3', start: atHour(dayMs, 14), end: atHour(dayMs, 15), status: BOOKING_STATUS.CONFIRMED, arrivedAt: null},
    ]
}

export function makeStoryBookings(dayMs){
    return [
        {id: 'b1', userId: 'u3', spaceId: 'S1', start: atHour(dayMs, 8), end: atHour(dayMs, 9), status: BOOKING_STATUS.CONFIRMED, arrivedAt: atHour(dayMs, 8) + 5 * 60 * 1000},
        {id: 'b2', userId: 'u4', spaceId: 'S1', start: atHour(dayMs, 9), end: atHour(dayMs, 10), status: BOOKING_STATUS.CONFIRMED, arrivedAt: null},
        {id: 'b3', userId: 'u2', spaceId: 'S3', start: atHour(dayMs, 9), end: atHour(dayMs, 10), status: BOOKING_STATUS.CONFIRMED, arrivedAt: null},
    ];
}