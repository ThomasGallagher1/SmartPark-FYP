// subscriber.test.js – tests for the MQTT listener (subscriber.js), without a real broker.
import { handleIncoming, parseTopic } from "./subscriber.js";
import { createCore } from "./core.js";
import { makeDemoBookings, plateOf } from "./demoData.js";
import { makeReading, makeStatus } from "../../shared/mqtt/messages.js";
import { MAP_STATE } from "../../shared/rules/constants.js";
 
// A fixed time on a fixed day, so the tests give the same answer whenever they run.
const at = (hour, minute = 0) => new Date(2026, 10, 25, hour, minute).getTime();
// Turns a built message into what really arrives over MQTT: the topic and the raw bytes.
const overMqtt = (builtMessage) => [builtMessage.topic, Buffer.from(JSON.stringify(builtMessage.message))];
 
// Reading the node ID and message kind out of a topic.
describe('topics', () => {
    test('splits one of our topics into the node ID and the kind', () => {
        expect(parseTopic('smartpark/v1/node/pi1/reading')).toEqual({nodeId: 'pi1', kind: 'reading'});
    });
 
    test('ignores topics that are not ours', () => {
        expect(parseTopic('something/else')).toBeNull();
        expect(parseTopic('smartpark/v1/node/pi1/selfie')).toBeNull();
        expect(parseTopic('smartpark/v1/node/pi1/reading/extra')).toBeNull();
    });
});
 
// Whole messages, from raw bytes all the way to the map.
describe('incoming messages', () => {
    test('turns the space green when a reading arrives over MQTT', () => {
        const core = createCore({bookings: makeDemoBookings(at(0)), plateOf});
        // The Pi checks in first (status), so it's online, then sends a reading.
    const pi = {id: 'pi1', bootId: 7, seq: 0, mode: 'edge', trigger: 'sensor', fw: '0.1.0', nextReportS: 30};
        expect(handleIncoming(core, ...overMqtt(makeStatus(pi, {}, {rssiDbm: -50}, at(9, 5))), at(9,5)).result).toBe('accepted');
        const reading = makeReading(pi, {spaceId: 'S1', occupied: true, plate: 'DEMO456', plateConfidence: 0.95, lux: 400, elapsed: 900}, at(9,5));
        expect(handleIncoming(core, ...overMqtt(reading), at(9,5)).result).toBe('accepted');
        expect(core.spaceStates(at(9, 5)).find((space) => space.spaceId === 'S1').state).toBe(MAP_STATE.OCCUPIED);
    });
 
    test('rejects broken JSON instead of crashing', () => {
        const core = createCore({bookings: [], plateOf});
        expect(handleIncoming(core, 'smartpark/v1/node/pi1/reading', Buffer.from('{oops'),at (9))).toEqual({result: 'rejected', reason: 'not JSON'});
    });
});