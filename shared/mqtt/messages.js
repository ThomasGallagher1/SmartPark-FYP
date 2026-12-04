import {normalizePlate} from '../rules/booking.js';

export const MESSAGE_VERSION = 1;
export const TOPIC_ROOT = 'smartpark/v1/node';
export const QOS = 1;

export function topicFor(nodeId, kind){
    return `${TOPIC_ROOT}/${nodeId}/${kind}`;
}

function nextSeq(node){
    node.seq += 1;
    return node.seq;
}

function isoTime(atMs){
    return atMs == null ? null : new Date(atMs).toISOString();
}

export function makeReading(node, reading, atMS){
    const occupied = !!reading.occupied;
    const plate = occupied && reading.plate ? normalizePlate(reading.plate) : null;
    const message = {
        version: MESSAGE_VERSION,
        boot_id: node.bootId,
        seq: nextSeq(node),
        space_id: reading.spaceId,
        ts: isoTime(atMS),
        elapsed_ms: reading.elapsedMs,
        occupied,
        plate,
        plate_confidence: plate ? (reading.plateConfidence ?? null) : null,
        lux: reading.lux ?? null,
        mode: node.mode,
        trigger: node.trigger,
    };
    return { topic: topicFor(node.id, 'reading'), message, retain: false};
}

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
        spaces,
        rssi_dbm: health.rssiDbm,
        battery_v: health.batteryV ?? null,
        solar_ma: health.solarMa ?? null,
        lux: health.lux ?? null,
    };
    return {topic: topicFor(node.id, 'status'), message, retain: false};
}

export function makeOnline(nodeId, isOnline){
    return { topic: topicFor(nodeId, 'online'), message: { online: isOnline}, retain: true};
}
