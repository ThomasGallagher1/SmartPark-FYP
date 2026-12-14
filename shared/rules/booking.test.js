// booking.test.js – tests for the shared booking and map rules (booking.js).
import * as booking from './booking.js';
import { MAP_STATE, MAP_STATE_PRIORITY, BOOKING_STATUS, TOLERANCE_MS, NO_SHOW_MS, HOLD_MS, TIME } from './constants.js';
 
// A fixed time on a fixed day (25 Nov 2026), so the tests give the same answer whenever they run.
const at = (hour, minute = 0) =>  new Date(2026, 10, 25, hour, minute).getTime();
 
// Opening hours, midnight / hour helpers and overlapping windows.
describe('time helpers', () => {
    test('gives one slot per hour from 08:00, the last one starting at 18:00', () => {
        expect(booking.slotStartHours()).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
    });
 
test('finds midnight, a given hour and the same day correctly', () => {
    expect(booking.startOfDay(at(12, 50))).toBe(at(0));
    expect(booking.atHour(at(12, 50), 9)).toBe(at(9));
    expect(booking.isSameDay(at(0), at(23, 59))).toBe(true);
    });
 
test('treats windows that only touch as not overlapping', () => {
    expect(booking.windowsOverlap(at(12), at(13), at(13), at(14))).toBe(false);
    expect(booking.windowsOverlap(at(12), at(14), at(13), at(15))).toBe(true);
    });
});
 
// Cleaning up, checking and matching plates.
describe('plates', () => {
    test('stores plates in capitals with only letters and digits', () => {
        expect(booking.normalizePlate('141-g-test')).toBe('141GTEST');
        expect(booking.normalizePlate(null)).toBe('');
    });
 
    test('gives a message for a wrong plate and null for a good one', () => {
        expect(booking.validatePlate('')).toMatch(/at least/);
        expect(booking.validatePlate('ABCDEFGHIJK')).toMatch(/at most/);
        expect(booking.validatePlate('abcdefghij')).toBeNull();
    });
 
    test('only matches plates that are exactly the same, so one character off is a mismatch', () => {
        expect(booking.plateIsValid('TEST123', 'test 123')).toBe(true);
        expect(booking.plateIsValid('TEST124', 'test 123')).toBe(false);
        expect(booking.plateIsValid('TEST123', 'test 12')).toBe(false);
        expect(booking.plateIsValid(null, null)).toBe(false);
    });
});
 
// A made-up student, Sam, and a way to look up a user's plate.
const sam = { id: 'u1', plate: 'DEMO456'};
const plateOf = (userId) => (userId === sam.id ? sam.plate : null);
 
// Sam's booking for S1, 12:00-14:00. Pass in anything you want to change for a test.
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
 
// What the camera sees: a car with a clear read, or an empty space.
const car = (plate, changes = {}) => ({occupied: true, plate, plateConfidence: 0.95, lux: 400, ...changes});
const EMPTY = {occupied: false};
 
// The map state of S1 at a given time, for what the camera sees and the bookings.
const stateOf = (now, observation, bookings = [makeBooking()], fault = false) => 
    booking.mapStateFor('S1', {bookings, observation, plateOf, now, fault}).state;
 
// The seven map states, the grace period, holds, "I'm here" and no-shows.
describe('map states', () => {
    test('shows an empty space with no booking running as available (white)', () => {
        expect(stateOf(at(10), EMPTY)).toBe(MAP_STATE.AVAILABLE);
    });
 
    test('shows an empty space with a booking running as reserved (blue)', () => {
        expect(stateOf(at(12, 5), EMPTY)).toBe(MAP_STATE.RESERVED);
    });
 
    test('turns reserved as soon as the grace period before the booking starts', () => {
        expect(stateOf(at(12) - TOLERANCE_MS, EMPTY)).toBe(MAP_STATE.RESERVED);
        expect(stateOf(at(12) - TOLERANCE_MS - TIME.MINUTE, EMPTY)).toBe(MAP_STATE.AVAILABLE);
    });
 
    test('shows a car one character off as unauthorised (red)', () => {
        expect(stateOf(at(12, 5), car('DEMO457'))).toBe(MAP_STATE.UNAUTHORIZED);
    });
 
    test('gives the last car its grace period while the next student still has time to arrive', () => {
        const samBooking = makeBooking({start: at (9), end: at(10), arrivedAt: at(9,2)});
        const nextBooking = makeBooking({id: 'b2', userId: 'u2', start: at(10), end: at(11)});
        const both = [samBooking, nextBooking];
        expect(stateOf(at(10,5), car('DEMO456'), both)).toBe(MAP_STATE.LEAVING);
        expect(stateOf(at(10) + TOLERANCE_MS, car('DEMO456'), both)).toBe(MAP_STATE.UNAUTHORIZED);
        expect(stateOf(at(10,6), EMPTY, both)).toBe(MAP_STATE.RESERVED);
        expect(stateOf(at(10) + NO_SHOW_MS, both)).toBe(MAP_STATE.AVAILABLE);
    })
 
    test('shows a hold as blue, then white once it has run out', () => {
        const held = [makeBooking({status: BOOKING_STATUS.HELD, heldUntil: at (0,10) + HOLD_MS})];
        expect(stateOf(at(0,10), EMPTY, held)).toBe(MAP_STATE.RESERVED);
        expect(stateOf(at(0,10) + NO_SHOW_MS, EMPTY, held)).toBe(MAP_STATE.AVAILABLE);
    });
 
    test("turns the space green when the student presses I'm here, and stops the no-show", () => {
        const checkedIn = [makeBooking({checkedInAt: at(12, 5)})];
        expect(stateOf(at(12, 5), EMPTY, checkedIn)).toBe(MAP_STATE.OCCUPIED);
        expect(stateOf(at(12) + NO_SHOW_MS, EMPTY, checkedIn)).toBe(MAP_STATE.OCCUPIED);
    });
 
    test('shows the booked car in its space as correctly parked (green)', () => {
        expect(stateOf(at(12, 5), car('demo 456'))).toBe(MAP_STATE.OCCUPIED);
    });
 
    test('shows a car with no booking at all as unauthorised', () => {
        expect(stateOf(at(10), car('DEMO456'), [])).toBe(MAP_STATE.UNAUTHORIZED);
    });
 
    test('flags unclear reads for review', () => {
        expect(stateOf(at(12, 5), car(null))).toBe(MAP_STATE.FLAGGED); // no plate read
        expect(stateOf(at(12, 5), car('DEMO456', { plateConf: 0.3 }))).toBe(MAP_STATE.FLAGGED); // unsure
        expect(stateOf(at(12, 5), car('DEMO456', { lux: 5 }))).toBe(MAP_STATE.FLAGGED); // too dark
    });
 
    test('gives the car time to leave (orange) after its booking ends, then turns it red', () => {
        const arrived = [makeBooking({ arrivedAt: at(12, 1) })];
        const result = booking.mapStateFor('S1', { bookings: arrived, observation: car('DEMO456'), plateOf, now: at(14) });
        expect(result.state).toBe(MAP_STATE.LEAVING);
        expect(result.leaveBy).toBe(at(14) + TOLERANCE_MS);
        expect(stateOf(at(14) + TOLERANCE_MS, car('DEMO456'), arrived)).toBe(MAP_STATE.UNAUTHORIZED);
    });
 
    test('rounds the minutes left to leave up, and never below 0', () => {
        const leaveBy = at(14, 5);
        expect(booking.minutesToLeave(leaveBy, at(14, 1))).toBe(4);
        expect(booking.minutesToLeave(leaveBy, at(14, 1) + 30 * 1000)).toBe(4); // 3½ minutes left
        expect(booking.minutesToLeave(leaveBy, at(14, 6))).toBe(0);
    });
 
    test('releases the space once the no-show time passes', () => {
        expect(stateOf(at(12) + NO_SHOW_MS - TIME.MINUTE, EMPTY)).toBe(MAP_STATE.RESERVED);
        expect(stateOf(at(12) + NO_SHOW_MS, EMPTY)).toBe(MAP_STATE.AVAILABLE);
    });
 
    test('lets a camera fault beat every other state', () => {
        expect(stateOf(at(12, 5), car('FAKE321'), undefined, true)).toBe(MAP_STATE.FAULT);
    });
 
    test('keeps the priority order: fault, flagged, unauthorised, leaving, occupied, reserved, available', () => {
        expect(MAP_STATE_PRIORITY).toEqual([
            MAP_STATE.FAULT, MAP_STATE.FLAGGED, MAP_STATE.UNAUTHORIZED, MAP_STATE.LEAVING,
            MAP_STATE.OCCUPIED, MAP_STATE.RESERVED, MAP_STATE.AVAILABLE,
        ]);
    });
});