// messages.js – builds the MQTT messages a parking node sends, in the agreed v1 format.
// Shared, so the fake node and anything else that sends messages all build them the same way.
import {normalizePlate} from '../rules/booking.js';
 
// The format version in every message, the start of every topic, and the MQTT delivery level.
// QoS 1 means "guaranteed to arrive, but maybe twice", so the backend drops duplicates.
export const MESSAGE_VERSION = 1;
export const TOPIC_ROOT = 'smartpark/v1/node';
export const QOS = 1;
 
// The topic for one node's message type, e.g. 'smartpark/v1/node/pi1/reading'.
export function topicFor(nodeId, kind){
    return `${TOPIC_ROOT}/${nodeId}/${kind}`;
}
 
// The node's next sequence number. It counts every message of any type, so the backend can
// spot a repeat (same boot_id + seq) or a gap (a lost message).
function nextSeq(node){
    node.seq += 1;
    return node.seq;
}
 
// Milliseconds → "2026-11-25T12:05:00.000Z", or null if the node's clock isn't set yet.
function isoTime(atMs){
    return atMs == null ? null : new Date(atMs).toISOString();
}
 
// A `reading` message: one space changed (a car arrived or left). Plates are sent cleaned up,
// and a missing value is sent as null so the field never disappears from the JSON.
export function makeReading(node, reading, atMs){
    // !! turns anything (undefined, 0, "yes") into a plain true or false.
    const occupied = !!reading.occupied;
    // An empty space never sends a plate, even if the reader returned one.
    const plate = occupied && reading.plate ? normalizePlate(reading.plate) : null;
    const message = {
        version: MESSAGE_VERSION,
        boot_id: node.bootId,
        seq: nextSeq(node),
        space_id: reading.spaceId,
        ts: isoTime(atMs),
        elapsed_ms: reading.elapsedMs,
        occupied,
        plate,
        // Confidence only means something when there's a plate. ?? null = use null if it's missing.
        plate_confidence: plate ? (reading.plateConfidence ?? null) : null,
        lux: reading.lux ?? null,
        mode: node.mode,
        trigger: node.trigger,
    };
    // Not retained: a reading can hold a plate, and the broker must not store personal data.
    return { topic: topicFor(node.id, 'reading'), message, retain: false};
}
 
// A `status` message: the node's regular check-in (heartbeat). It never carries a plate.
// next_report_s promises when the next check-in will come; battery and solar are null on the Pi.
export function makeStatus(node, spaces, health, atMs){
    const message = {
        version: MESSAGE_VERSION,
        boot_id: node.bootId,
        seq: nextSeq(node),
        ts: isoTime(atMs),
        next_report_s: node.nextReportS,
        mode: node.mode,
        trigger: node.trigger,
        fw: node.fw,
        // Whether each space has a car right now, e.g. {S1: true, S2: false}.
        spaces,
        rssi_dbm: health.rssiDbm,
        battery_v: health.batteryV ?? null,
        solar_ma: health.solarMa ?? null,
        lux: health.lux ?? null,
    };
    return {topic: topicFor(node.id, 'status'), message, retain: false};
}
 
// An `online` message (Pi only). The only retained message, because it never has a plate,
// and retained messages stay stored on the broker.
export function makeOnline(nodeId, isOnline){
    return { topic: topicFor(nodeId, 'online'), message: { online: isOnline}, retain: true};
}