// subscriber.js – the backend's MQTT listener. It picks up node messages from Mosquitto
// and hands them to the core.
import mqtt from "mqtt";
import { TOPIC_ROOT, QOS } from "../../shared/mqtt/messages.js";
 
// The three message kinds a node can send (the last part of the topic).
const KINDS = ['reading', 'status', 'online'];
 
// Splits "smartpark/v1/node/pi1/reading" into {nodeId: 'pi1', kind: 'reading'}.
// Anything that isn't exactly one of our topics gives null.
export function parseTopic(topic){
    const prefix = `${TOPIC_ROOT}/`;
    if(!topic.startsWith(prefix)) return null;
    const parts = topic.slice(prefix.length).split('/');
    // Exactly two parts after the root (node ID and kind), and the kind must be one we know.
    if(parts.length !==2 || !KINDS.includes(parts[1])) return null;
    return{nodeId: parts[0], kind: parts[1]};
}
 
// One incoming MQTT message: check the topic, turn the bytes into JSON, pass it to the core.
// Bad topics and broken JSON are rejected with a reason instead of crashing the backend.
// Kept separate from startSubscriber so the tests can call it without a real broker.
export function handleIncoming(core, topic, payload, now){
    const topicInfo = parseTopic(topic);
    if(!topicInfo) return {result: 'rejected', reason: 'unknown topic'};
    let message;
    try{
        // MQTT delivers raw bytes: turn them into text, then the text into an object.
        message = JSON.parse(payload.toString());
    } catch {
        return {result: 'rejected', reason: 'not JSON'}
    }
    return core.handleMessage(topicInfo.nodeId, topicInfo.kind, message, now);
}
 
// Connects to Mosquitto (1883 is MQTT's standard port) and listens to every node's topics.
export function startSubscriber({core, clock, url= 'mqtt://127.0.0.1:1883'}){
    // A fixed client ID and clean: false make it a lasting session: if the backend restarts,
    // the broker keeps the QoS 1 messages it missed and delivers them when it reconnects.
    const client = mqtt.connect(url, {
        clientId: 'smartpark-backend',
        clean: false,
    });
 
    // Once connected, subscribe to smartpark/v1/node/<any node>/<any kind>.
    client.on('connect', () => {
        console.log(`MQQT connected to ${url}`);
        client.subscribe(`${TOPIC_ROOT}/+/+`, {qos: QOS});
    });
 
    // Every message goes through handleIncoming. Only problems are logged, to keep the terminal quiet.
    client.on('message', (topic, payload) => {
        const outcome = handleIncoming(core, topic, payload, clock.now());
        // e.g. "MQTT smartpark/v1/node/pi1/reading: rejected(bad plate)". The reason is only added if there is one.
        if(outcome.result !== 'accepted') console.log(`MQTT ${topic}: ${outcome.result}${outcome.reason ? `(${outcome.reason})`: ``}`);
    });
 
    // Log connection problems (e.g. Mosquitto not running) instead of crashing.
    client.on('error', (error) => console.log(`MQTT error: ${error.message}`));
    return client;
}