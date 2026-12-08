import { handleIncoming, parseTopic } from "./subscriber.js";
import { createCore } from "./core.js";
import { makeDemoBookings, plateOf } from "./demoData.js";
import { makeReading, makeStatus } from "../../shared/mqtt/messages.js";
import { MAP_STATE } from "../../shared/rules/constants.js";

const at = (hour, minute = 0) => new Date(2026, 10, 25, hour, minute).getTime();
const overMqtt = (built) => [built.topic, Buffer.from(JSON.stringify(built.message))];

describe('topics', () => {
    test('our topics are split into and kind', () => {
        expect(parseTopic('smartpark/v1/node/pi1/reading')).toEqual({nodeId: 'pi1', kind: 'reading'});
    });

    test('other topics are not ours', () => {
        expect(parseTopic('something/else')).toBeNull();
        expect(parseTopic('smartpark/v1/node/pi1/selfie')).toBeNull();
        expect(parseTopic('smartpark/v1/node/pi1/reading/extra')).toBeNull();
    });
});

describe('incoming messages', () => {
    test('a reading sent over MQTT reaches the core and turns the space green', () => {
        const core = createCore({bookings: makeDemoBookings(at(0)), plateOf});
        const pi = {id: 'pi1', bootId: 7, seq: 0, mode: 'edge', trigger: 'sensor', fw: '0.1.0', nextReportS: 30};
        expect(handleIncoming(core, ...overMqtt(makeStatus(pi, {}, {rssiDbm: -50}, at(9, 5))), at(9,5)).result).toBe('accepted');
        const reading = makeReading(pi, {spaceId: 'S1', occupied: true, plate: 'DEMO456', plateConfidence: 0.95, lux: 400, elapsed: 900}, at(9,5));
        expect(handleIncoming(core, ...overMqtt(reading), at(9,5)).result).toBe('accepted');
        expect(core.spaceStates(at(9, 5)).find((s) => s.spaceId === 'S1').state).toBe(MAP_STATE.OCCUPIED);
    });

    test('broken JSON is rejected, not crashed on', () => {
        const core = createCore({bookings: [], plateOf});
        expect(handleIncoming(core, 'smartpark/v1/node/pi1/reading', Buffer.from('{oops'),at (9))).toEqual({result: 'rejected', reason: 'not JSON'});
    });
});