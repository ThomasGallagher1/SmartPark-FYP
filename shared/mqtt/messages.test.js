import { topicFor, makeReading, makeStatus, makeOnline, MESSAGE_VERSION } from "./messages.js";

const makeNode = () => ({id: 'pi1', bootId: 2839471, seq: 0, mode: 'edge', trigger: 'sensor', fw: '0.1.0', nextReportS: 30});
const AT = Date.UTC(2026, 10, 25, 12, 5, 0);

describe('topics', () => {
    test('topics follow smartpark/v1/node/<id>/<kind>', () => {
        expect(topicFor('pi1', 'reading')).toBe('smartpark/v1/node/pi1/reading');
    });
});

describe('reading', () => {
    test('a car arriving gives a full reading in the v1 shape', () => {
        const { topic, message, retain } = makeReading(makeNode(), { spaceId: 'S1', occupied: true, plate: 'demo-456', plateConfidence: 0.91, lux: 412.5, elapsedMs: 1840}, AT);
        expect(topic).toBe('smartpark/v1/node/pi1/reading');
        expect(retain).toBe(false);
        expect(message).toEqual({
            version: MESSAGE_VERSION, boot_id: 2839471, seq: 1, space_id: 'S1', ts: '2026-11-25T12:05:00.000Z',
            elapsed_ms: 1840, occupied: true, plate: 'DEMO456', plate_confidence: 0.91, lux: 412.5, mode: 'edge', trigger: 'sensor',
        });
    });

    test('a car leaving has null plate fields', () => {
        const{message} = makeReading(makeNode(), {spaceId: 'S1', occupied: false, plate: 'DEMO456', plateConfidence: 0.9, lux: 400, elapsedMs: 900}, AT);
        expect(message.occupied).toBe(false);
        expect(message.plate).toBeNull();
        expect(message.plate_confidence).toBeNull();
    });

        test('a missing confidence arrives as null, not undefined', () => {
        const { message } = makeReading(makeNode(), { spaceId: 'S1', occupied: true, plate: 'DEMO456', elapsedMs: 900 }, AT);
        expect(message.plate_confidence).toBeNull();
    });

    test('ts is null when the node clock is not set', () => {
        const { message } = makeReading(makeNode(), { spaceId: 'S1', occupied: false, elapsedMs: 900 }, null);
        expect(message.ts).toBeNull();
    });
});

describe('status and online', () => {
    test('status never carries a plate, and the Pi has null battery and solar', () => {
        const{message, retain} = makeStatus(makeNode(), {S1: true, S2: false, S3: false, S4: false}, {rssiDbm: -49, lux: 400}, AT);
        expect(retain).toBe(false);
        expect(message).not.toHaveProperty('plate');
        expect(message.battery_v).toBeNull();
        expect(message.solar_ma).toBeNull();
        expect(message.next_report_s).toBe(30);
    });

    test('seq goes up by one fore every message, of any type', () => {
        const node = makeNode();
        makeReading(node,  {spaceId: 'S1', occupied: false, elapsedMs: 900}, AT);
        const {message} = makeStatus(node, {S1: false}, {rssiDbm: -49}, AT);
        expect(message.seq).toBe(2);
    });

    test('online is the only retained message', () => {
        expect(makeOnline('pi1', true)).toEqual({topic: 'smartpark/v1/node/pi1/online', message:{online:true}, retain:true});
    });
});