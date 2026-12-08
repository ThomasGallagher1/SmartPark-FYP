import { createCore } from "./core.js";
import { validateReading } from "./validate.js";
import { makeDemoBookings, plateOf } from "./demoData.js";
import { makeReading, makeStatus, makeOnline } from "../../shared/mqtt/messages.js";
import { MAP_STATE, TIME, HOLD_MS, NO_SHOW_MS, MAP_STATE_PRIORITY } from "../../shared/rules/constants.js";
import { NODE_OFFLINE_ALLOWANCE_S } from "./config.js";

const at = (hour, minute = 0) => new Date(2026, 10, 25, hour, minute).getTime();

function setup(){
    const core = createCore({bookings: makeDemoBookings(at(0)), plateOf});
    const pi = {id: 'pi1', bootId: 1234, seq: 0, mode: 'edge', trigger: 'sensor', fw: '0.1.0', nextReportS: 30};
    const send = (built, now) => core.handleMessage(pi.id, built.topic.split('/').pop(), built.message, now);
    const heartbeat = (now) => send(makeStatus(pi, { S1: false}, {rssiDbm: -49}, now), now);
    const car = (spaceId, plate, now, extra = {}) =>
        send(makeReading(pi, {spaceId, occupied: true, plate, plateConfidence: 0.95, lux: 400, elapsedMs: 900, ...extra}, now), now);
    const stateOf = (spaceId, now) => core.spaceStates(now).find((s) => s.spaceId === spaceId).state;
    return {core, pi, send, heartbeat, car, stateOf};
}

describe('validating messages', () => {
    const good = {version: 1, boot_id: 1, seq: 1, space_id: 'S1', occupied: true, plate: 'DEMO456', plate_confidence: 0.9};
    test('a good reading passes', () => {
        expect(validateReading(good)).toBeNull();
    });

    test('bad readings are rejected with a reason', () => {
        expect(validateReading({...good, version: 2})).toMatch(/version/);
        expect(validateReading({...good, space_id: 'S9'})).toMatch(/space/);
        expect(validateReading({...good, plate: 'demo-456'})).toMatch(/plate/);
        expect(validateReading({...good, plate_confidence: 1.5 })).toMatch(/confidence/);
        expect(validateReading(null)).toMatch(/object/);
    });
});

describe('the core', () => {
    test('a dupliacte message is only handled once', () => {
        const{pi, send} = setup();
        const built =  makeReading(pi, {spaceId: 'S1', occupied: true, plate: 'DEMO456', plateConfidence: 0.95, lux: 400, elapsedMs: 900}, at(9,5));
        expect(send(built, at(9,5)).result).toBe('accepted');
        expect(send(built, at(9,5)).result).toBe('duplicate');
    });

    test('a bad message is rejected, not crashed on', () => {
        const{core} = setup();
        expect(core.handleMessage('pi1', 'reading', {nonsense: true}, at(9)).result).toBe('rejected');
    });

    test('the booked car arriving turn its space green and stops the a no-show', () => {
        const{heartbeat, car, stateOf} = setup();
        heartbeat(at(9,5));
        car('S1', 'DEMO456', at(9,5));
        expect(stateOf('S1', at(9,5))).toBe(MAP_STATE.OCCUPIED);
        heartbeat(at(9,40));
        expect(stateOf('S1', at(9,40))).toBe(MAP_STATE.OCCUPIED);
    });

    test('the wrong car is unauthorised', () => {
        const{heartbeat, car, stateOf} = setup();
        heartbeat(at(9,5));
        car('S1', 'FAKE321', at(9,5));
        expect(stateOf('S1', at(9,5))).toBe(MAP_STATE.UNAUTHORIZED);
    });

    test('reading from a node that is not active do not change the map', () => {
        const{core, heartbeat, stateOf} = setup();
        heartbeat(at(9, 5));
        const esp = {id: 'esp1', bootId: 9, seq: 0, mode: 'edge', trigger: 'sensor'};
        const built = makeReading(esp, {spaceId: 'S1', occupied: true, plate: 'FAKE321', plateConfidence: 0.95, lux: 400, elapsedMs: 900}, at(9, 5));
        expect(core.handleMessage('esp1', 'reading', built.message, at(9,5)).result).toBe('ignored');
        expect(stateOf('S1', at(9, 5))).toBe(MAP_STATE.RESERVED);
    });
});

describe('node offline', () => {
    test('never heard from the Pi: every space shows a fault', () => {
        const{stateOf} = setup();
        expect(stateOf('S4', at(9))).toBe(MAP_STATE.FAULT);
    });

    test('the Pi goes offline after the next_report_s plus the allowance', () => {
        const{heartbeat, stateOf} = setup();
        heartbeat(at(9));
        const limit = at (9) + (30 + NODE_OFFLINE_ALLOWANCE_S) * 1000;
        expect(stateOf('S4', limit)).toBe(MAP_STATE.AVAILABLE);
        expect(stateOf('S4', limit + 1)).toBe(MAP_STATE.FAULT);
    });

    test('the Pi saying online: false is a fault at once', () => {
        const{heartbeat, send, stateOf} = setup();
        heartbeat(at(9));
        send(makeOnline('pi1', false), at(9));
        expect(stateOf('S4', at(9) + TIME.MINUTE / 6)).toBe(MAP_STATE.FAULT);
    });
});

describe('the demo story', () => {
    test('a hold shows blue and goes white if not confirmed in time', () => {
        const{core, heartbeat, stateOf} = setup();
        heartbeat(at(0,10));
        const{booking}=core.holdSpace('u2', 'S4', at(14), at(15), at(0, 10));
        expect(stateOf('S4', at(0, 10))).toBe(MAP_STATE.RESERVED);
        heartbeat(at(0, 13));
        expect(core.confirmBooking(booking.id, at(0, 10) + HOLD_MS).error).toMatch(/run out/);
        expect(stateOf('S4', at(0, 10) + HOLD_MS)).toBe(MAP_STATE.AVAILABLE);
    });

    test('a confirmed booking for a 09:00 leaves the map white at 00:10', () => {
        const{core, heartbeat, stateOf} = setup();
        heartbeat(at(0, 10));
        const{booking}=core.holdSpace('u2', 'S4', at(9), at(10), at(0, 10));
        heartbeat(at(0, 11));
        expect(core.confirmBooking(booking.id, at(0, 11)).error).toBeUndefined();
        expect(stateOf('S4', at(0, 11))).toBe(MAP_STATE.AVAILABLE);
    });

    test('two students cannot hold the same space for the same time', () => {
        const{core} = setup();
        core.holdSpace('u2', 'S4', at(9), at(10), at(0, 10));
        expect(core.holdSpace('u3', 'S4', at(9), at(10), at(0,11)).error).toMatch(/taken/);
    });

    test('Im here turns the space green, without it, the booking is a no-show at 09:15', () => {
        const a = setup();
        a.heartbeat(at(9, 5));
        expect(a.core.checkIn('b1', at(9, 5)).error).toBeUndefined();
        a.heartbeat(at(9, 20));
        expect(a.stateOf('S1', at(9, 20))).toBe(MAP_STATE.OCCUPIED);
        const b = setup();
        b.heartbeat(at(9) + NO_SHOW_MS);
        expect(b.stateOf('S1', at(9) + NO_SHOW_MS)).toBe(MAP_STATE.AVAILABLE);
    });

    test('the demo can make one space show a fault', () => {
        const{core, heartbeat, stateOf} = setup();
        heartbeat(at(9));
        core.setSpaceFault('S4', true);
        expect(stateOf('S4', at(9))).toBe(MAP_STATE.FAULT);
        expect(stateOf('S3', at(9))).toBe(MAP_STATE.AVAILABLE);
    });
});