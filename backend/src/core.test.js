// core.test.js – tests for message checking (validate.js) and the backend core (core.js).
import { createCore } from "./core.js";
import { validateReading } from "./validate.js";
import { makeDemoBookings, plateOf } from "./demoData.js";
import { makeReading, makeStatus, makeOnline } from "../../shared/mqtt/messages.js";
import { MAP_STATE, TIME, HOLD_MS, NO_SHOW_MS, MAP_STATE_PRIORITY } from "../../shared/rules/constants.js";
import { NODE_OFFLINE_ALLOWANCE_S } from "./config.js";
 
// A fixed time on a fixed day, so the tests give the same answer whenever they run.
const at = (hour, minute = 0) => new Date(2026, 10, 25, hour, minute).getTime();
 
// A fresh core and a fresh fake Pi for each test. Sam is booked in S1, 09:00-11:00.
function setup(){
    const core = createCore({bookings: makeDemoBookings(at(0)), plateOf});
    const pi = {id: 'pi1', bootId: 1234, seq: 0, mode: 'edge', trigger: 'sensor', fw: '0.1.0', nextReportS: 30};
    // Send a built message into the core, the way the MQTT subscriber does.
    const send = (built, now) => core.handleMessage(pi.id, built.topic.split('/').pop(), built.message, now);
    // A check-in, so the Pi counts as online.
    const heartbeat = (now) => send(makeStatus(pi, { S1: false}, {rssiDbm: -49}, now), now);
    // A car with a clear plate read parks in a space.
    const car = (spaceId, plate, now, extra = {}) =>
        send(makeReading(pi, {spaceId, occupied: true, plate, plateConfidence: 0.95, lux: 400, elapsedMs: 900, ...extra}, now), now);
    // The map state of one space.
    const stateOf = (spaceId, now) => core.spaceStates(now).find((space) => space.spaceId === spaceId).state;
    return {core, pi, send, heartbeat, car, stateOf};
}
 
// Checking messages before they're trusted.
describe('validating messages', () => {
    const good = {version: 1, boot_id: 1, seq: 1, space_id: 'S1', occupied: true, plate: 'DEMO456', plate_confidence: 0.9};
    test('lets a good reading through', () => {
        expect(validateReading(good)).toBeNull();
    });
 
    test('rejects bad readings with a reason', () => {
        expect(validateReading({...good, version: 2})).toMatch(/version/);
        expect(validateReading({...good, space_id: 'S9'})).toMatch(/space/);
        expect(validateReading({...good, plate: 'demo-456'})).toMatch(/plate/);
        expect(validateReading({...good, plate_confidence: 1.5 })).toMatch(/confidence/);
        expect(validateReading(null)).toMatch(/object/);
    });
});
 
// Taking in messages and working out the map.
describe('the core', () => {
    test('only handles a duplicate message once', () => {
        const{pi, send} = setup();
        const built =  makeReading(pi, {spaceId: 'S1', occupied: true, plate: 'DEMO456', plateConfidence: 0.95, lux: 400, elapsedMs: 900}, at(9,5));
        expect(send(built, at(9,5)).result).toBe('accepted');
        expect(send(built, at(9,5)).result).toBe('duplicate');
    });
 
    test('rejects a bad message instead of crashing', () => {
        const{core} = setup();
        expect(core.handleMessage('pi1', 'reading', {nonsense: true}, at(9)).result).toBe('rejected');
    });
 
    test('turns the space green when the booked car arrives, and stops a no-show', () => {
        const{heartbeat, car, stateOf} = setup();
        heartbeat(at(9,5));
        car('S1', 'DEMO456', at(9,5));
        expect(stateOf('S1', at(9,5))).toBe(MAP_STATE.OCCUPIED);
        heartbeat(at(9,40));
        expect(stateOf('S1', at(9,40))).toBe(MAP_STATE.OCCUPIED);
    });
 
    test('shows the wrong car as unauthorised', () => {
        const{heartbeat, car, stateOf} = setup();
        heartbeat(at(9,5));
        car('S1', 'FAKE321', at(9,5));
        expect(stateOf('S1', at(9,5))).toBe(MAP_STATE.UNAUTHORIZED);
    });
 
    test('ignores readings from a node that is not the active one', () => {
        const{core, heartbeat, stateOf} = setup();
        heartbeat(at(9, 5));
        const espNode = {id: 'esp1', bootId: 9, seq: 0, mode: 'edge', trigger: 'sensor'};
        const built = makeReading(espNode, {spaceId: 'S1', occupied: true, plate: 'FAKE321', plateConfidence: 0.95, lux: 400, elapsedMs: 900}, at(9, 5));
        expect(core.handleMessage('esp1', 'reading', built.message, at(9,5)).result).toBe('ignored');
        expect(stateOf('S1', at(9, 5))).toBe(MAP_STATE.RESERVED);
    });
});
 
// When the Pi counts as offline (every space grey).
describe('node offline', () => {
    test('shows every space as a fault before the Pi has been heard from', () => {
        const{stateOf} = setup();
        expect(stateOf('S4', at(9))).toBe(MAP_STATE.FAULT);
    });
 
    test('marks the Pi offline after next_report_s plus the allowance', () => {
        const{heartbeat, stateOf} = setup();
        heartbeat(at(9));
        const limit = at (9) + (30 + NODE_OFFLINE_ALLOWANCE_S) * 1000;
        expect(stateOf('S4', limit)).toBe(MAP_STATE.AVAILABLE);
        expect(stateOf('S4', limit + 1)).toBe(MAP_STATE.FAULT);
    });
 
    test('shows a fault straight away when the Pi says online: false', () => {
        const{heartbeat, send, stateOf} = setup();
        heartbeat(at(9));
        send(makeOnline('pi1', false), at(9));
        expect(stateOf('S4', at(9) + TIME.MINUTE / 6)).toBe(MAP_STATE.FAULT);
    });
});
 
// The steps of the 15 Dec demo story.
describe('the demo story', () => {
    test('shows a hold as blue, and white again if it is not confirmed in time', () => {
        const{core, heartbeat, stateOf} = setup();
        heartbeat(at(0,10));
        const{booking}=core.holdSpace('u2', 'S4', at(14), at(15), at(0, 10));
        expect(stateOf('S4', at(0, 10))).toBe(MAP_STATE.RESERVED);
        heartbeat(at(0, 13));
        expect(core.confirmBooking(booking.id, at(0, 10) + HOLD_MS).error).toMatch(/run out/);
        expect(stateOf('S4', at(0, 10) + HOLD_MS)).toBe(MAP_STATE.AVAILABLE);
    });
 
    test('leaves the map white at 00:10 for a booking confirmed for 09:00', () => {
        const{core, heartbeat, stateOf} = setup();
        heartbeat(at(0, 10));
        const{booking}=core.holdSpace('u2', 'S4', at(9), at(10), at(0, 10));
        heartbeat(at(0, 11));
        expect(core.confirmBooking(booking.id, at(0, 11)).error).toBeUndefined();
        expect(stateOf('S4', at(0, 11))).toBe(MAP_STATE.AVAILABLE);
    });
 
    test('stops two students holding the same space for the same time', () => {
        const{core} = setup();
        core.holdSpace('u2', 'S4', at(9), at(10), at(0, 10));
        expect(core.holdSpace('u3', 'S4', at(9), at(10), at(0,11)).error).toMatch(/taken/);
    });
 
    test("turns the space green with I'm here, and without it the booking is a no-show at 09:15", () => {
        const checkedIn = setup();
        checkedIn.heartbeat(at(9, 5));
        expect(checkedIn.core.checkIn('b1', at(9, 5)).error).toBeUndefined();
        checkedIn.heartbeat(at(9, 20));
        expect(checkedIn.stateOf('S1', at(9, 20))).toBe(MAP_STATE.OCCUPIED);
        const noShow = setup();
        noShow.heartbeat(at(9) + NO_SHOW_MS);
        expect(noShow.stateOf('S1', at(9) + NO_SHOW_MS)).toBe(MAP_STATE.AVAILABLE);
    });
 
    test('lets the demo make one space show a fault', () => {
        const{core, heartbeat, stateOf} = setup();
        heartbeat(at(9));
        core.setSpaceFault('S4', true);
        expect(stateOf('S4', at(9))).toBe(MAP_STATE.FAULT);
        expect(stateOf('S3', at(9))).toBe(MAP_STATE.AVAILABLE);
    });
});