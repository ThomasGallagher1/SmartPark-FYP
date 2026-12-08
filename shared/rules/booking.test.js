import * as booking from './booking.js';
import { MAP_STATE, MAP_STATE_PRIORITY, BOOKING_STATUS, TOLERANCE_MS, NO_SHOW_MS, HOLD_MS, TIME } from './constants.js';

const at = (hour, minute = 0) =>  new Date(2026, 10, 25, hour, minute).getTime();

describe('time helpers', () => {
    test('slots run 08:00 to 19:00 in one-hour steps (last slot is 18:00)', () => {
        expect(booking.slotStartHours()).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
    });

test('startOfDay, atHour, isSameDay land on the right times', () => {
    expect(booking.startOfDay(at(12, 50))).toBe(at(0));
    expect(booking.atHour(at(12, 50), 9)).toBe(at(9));
    expect(booking.isSameDay(at(0), at(23, 59))).toBe(true);
    });

test('windows that only touch do not overlap', () => {
    expect(booking.windowsOverlap(at(12), at(13), at(13), at(14))).toBe(false);
    expect(booking.windowsOverlap(at(12), at(14), at(13), at(15))).toBe(true);
    });
});

describe('plates', () => {
    test('stored uppercase, letters and digits only', () => {
        expect(booking.normalizePlate('141-g-test')).toBe('141GTEST');
        expect(booking.normalizePlate(null)).toBe('');
    });

    test('validatePlate: a message when wrong, null when fine', () => {
        expect(booking.validatePlate('')).toMatch(/at least/);
        expect(booking.validatePlate('ABCDEFGHIJK')).toMatch(/at most/);
        expect(booking.validatePlate('abcdefghij')).toBeNull();
    });

    test('plateIsValid: excat match only, one character off is a mismatch', () => {
        expect(booking.plateIsValid('TEST123', 'test 123')).toBe(true);
        expect(booking.plateIsValid('TEST124', 'test 123')).toBe(false);
        expect(booking.plateIsValid('TEST123', 'test 12')).toBe(false);
        expect(booking.plateIsValid(null, null)).toBe(false);
    });
});

const sam = { id: 'u1', plate: 'DEMO456'};
const plateOf = (userId) => (userId === sam.id ? sam.plate : null);

const makeBooking = (changes = {}) => ({
    id: 'b1',
    userId: sam.id,
    spaceId: 'S1',
    start: at(12),
    end: at(14),
    status: BOOKING_STATUS.CONFIRMED,
    arrivedAt: null,
    ...changes,
});

const car = (plate, changes = {}) => ({occupied: true, plate, plateConfidence: 0.95, lux: 400, ...changes});
const EMPTY = {occupied: false};

const stateOf = (now, observation, bookings = [makeBooking()], fault = false) => 
    booking.mapStateFor('S1', {bookings, observation, plateOf, now, fault}).state;

describe('map states', () => {
    test('an empty space with no bookings is available(white)', () => {
        expect(stateOf(at(10), EMPTY)).toBe(MAP_STATE.AVAILABLE);
    });

    test('an empty space with a future booking is reserved(blue)', () => {
        expect(stateOf(at(12, 5), EMPTY)).toBe(MAP_STATE.RESERVED);
    });

    test('reserved starts as soon as the tolerance before the booking begins', () => {
        expect(stateOf(at(12) - TOLERANCE_MS, EMPTY)).toBe(MAP_STATE.RESERVED);
        expect(stateOf(at(12) - TOLERANCE_MS - TIME.MINUTE, EMPTY)).toBe(MAP_STATE.AVAILABLE);
    });

    test('one character off is unauthorised (red)', () => {
        expect(stateOf(at(12, 5), car('DEMO457'))).toBe(MAP_STATE.UNAUTHORIZED);
    });

    test('back-to-back: the last car gets its grace period, the next student still has time to arrive', () => {
        const sam = makeBooking({start: at (9), end: at(10), arrivedAt: at(9,2)});
        const next = makeBooking({id: 'b2', userId: 'u2', start: at(10), end: at(11)});
        const both = [sam, next];
        expect(stateOf(at(10,5), car('DEMO456'), both)).toBe(MAP_STATE.LEAVING);
        expect(stateOf(at(10) + TOLERANCE_MS, car('DEMO456'), both)).toBe(MAP_STATE.UNAUTHORIZED);
        expect(stateOf(at(10,6), EMPTY, both)).toBe(MAP_STATE.RESERVED);
        expect(stateOf(at(10) + NO_SHOW_MS, both)).toBe(MAP_STATE.AVAILABLE);
    })

    test('a hold shows blue, then white once HOLD_MS has passed', () => {
        const held = [makeBooking({status: BOOKING_STATUS.HELD, heldUntil: at (0,10) + HOLD_MS})];
        expect(stateOf(at(0,10), EMPTY, held)).toBe(MAP_STATE.RESERVED);
        expect(stateOf(at(0,10) + NO_SHOW_MS, EMPTY, held)).toBe(MAP_STATE.AVAILABLE);
    });

    test("pressing I'm here turns the space green and stops the no-show", () => {
        const checkedIn = [makeBooking({checkedInAt: at(12, 5)})];
        expect(stateOf(at(12, 5), EMPTY, checkedIn)).toBe(MAP_STATE.OCCUPIED);
        expect(stateOf(at(12) + NO_SHOW_MS, EMPTY, checkedIn)).toBe(MAP_STATE.OCCUPIED);
    });

    test('the booked car in its space is correctly occupied (green)', () => {
        expect(stateOf(at(12, 5), car('demo 456'))).toBe(MAP_STATE.OCCUPIED);
    });

    test('a car with no booking at all is unauthorised', () => {
        expect(stateOf(at(10), car('DEMO456'), [])).toBe(MAP_STATE.UNAUTHORIZED);
    });

    test('unclear reads are flagged for review', () => {
        expect(stateOf(at(12, 5), car(null))).toBe(MAP_STATE.FLAGGED); // no plate read
        expect(stateOf(at(12, 5), car('DEMO456', { plateConf: 0.3 }))).toBe(MAP_STATE.FLAGGED); // unsure
        expect(stateOf(at(12, 5), car('DEMO456', { lux: 5 }))).toBe(MAP_STATE.FLAGGED); // too dark
    });

    test('after the booking ends the car gets time to leave (orange), then turns red', () => {
        const arrived = [makeBooking({ arrivedAt: at(12, 1) })];
        const result = booking.mapStateFor('S1', { bookings: arrived, observation: car('DEMO456'), plateOf, now: at(14) });
        expect(result.state).toBe(MAP_STATE.LEAVING);
        expect(result.leaveBy).toBe(at(14) + TOLERANCE_MS);
        expect(stateOf(at(14) + TOLERANCE_MS, car('DEMO456'), arrived)).toBe(MAP_STATE.UNAUTHORIZED);
    });

    test('minutes to leave round up and never go below 0', () => {
        const leaveBy = at(14, 5);
        expect(booking.minutesToLeave(leaveBy, at(14, 1))).toBe(4);
        expect(booking.minutesToLeave(leaveBy, at(14, 1) + 30 * 1000)).toBe(4); // 3½ minutes left
        expect(booking.minutesToLeave(leaveBy, at(14, 6))).toBe(0);
    });

    test('no-show: the space is released once the no-show time passes', () => {
        expect(stateOf(at(12) + NO_SHOW_MS - TIME.MINUTE, EMPTY)).toBe(MAP_STATE.RESERVED);
        expect(stateOf(at(12) + NO_SHOW_MS, EMPTY)).toBe(MAP_STATE.AVAILABLE);
    });

    test('a camera fault beats every other state', () => {
        expect(stateOf(at(12, 5), car('FAKE321'), undefined, true)).toBe(MAP_STATE.FAULT);
    });

    test('the priority order is fault, flagged, unauthorised, leaving, occupied, reserved, available', () => {
        expect(MAP_STATE_PRIORITY).toEqual([
            MAP_STATE.FAULT, MAP_STATE.FLAGGED, MAP_STATE.UNAUTHORIZED, MAP_STATE.LEAVING,
            MAP_STATE.OCCUPIED, MAP_STATE.RESERVED, MAP_STATE.AVAILABLE,
        ]);
    });
});
