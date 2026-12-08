import mqtt from "mqtt";
import { TOPIC_ROOT, QOS } from "../../shared/mqtt/messages.js";

const KINDS = ['reading', 'status', 'online'];

export function parseTopic(topic){
    const prefix = `${TOPIC_ROOT}/`;
    if(!topic.startsWith(prefix)) return null;
    const parts = topic.slice(prefix.length).split('/');
    if(parts.length !==2 || !KINDS.includes(parts[1])) return null;
    return{nodeId: parts[0], kind: parts[1]};
}

export function handleIncoming(core, topic, payload, now){
    const where = parseTopic(topic);
    if(!where) return {result: 'rejected', reason: 'unknown topic'};
    let message;
    try{
        message = JSON.parse(payload.toString());
    } catch {
        return {result: 'rejected', reason: 'not JSON'}
    }
    return core.handleMessage(where.nodeId, where.kind, message, now);
}

export function startSubscriber({core, clock, url= 'mqtt://127.0.0.1:1883'}){
    const client = mqtt.connect(url, {
        clientId: 'smartpark-backend',
        clean: false,
    });

    client.on('connect', () => {
        console.log(`MQQT connected to ${url}`);
        client.subscribe(`${TOPIC_ROOT}/+/+`, {qos: QOS});
    });

    client.on('message', (topic, payload) => {
        const outcome = handleIncoming(core, topic, payload, clock.now());
        if(outcome.result !== 'accepted') console.log(`MQTT ${topic}: ${outcome.result}${outcome.reason ? `(${outcome.reason})`: ``}`);
    });

    client.on('error', (err) => console.log(`MQTT error: ${err.message}`));
    return client;
}