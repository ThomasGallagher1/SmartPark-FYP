// fakeNode.js – pretends to be the Pi so the demo runs without hardware. It sends the same
// MQTT messages the real node will, and you type commands to park and move cars.
// Run it with: node scripts/fakeNode.js   (from the backend folder, with Mosquitto running)
import mqtt from "mqtt";
import readline from 'node:readline';
import { makeReading, makeStatus, makeOnline, topicFor, QOS} from '../../shared/mqtt/messages.js';
import { SPACE_IDS } from "../../shared/rules/constants.js";
import { parseCommand, HELP } from "../src/fakeNodeCommands.js";
 
// The pretend Pi. bootId is a random number that changes each run, so the backend knows it
// restarted and doesn't reject its new messages as repeats. It promises a report every 30 s.
const pi = {
    id: 'pi1',
    // A random whole number up to 1e9 (one billion), so two runs almost never get the same one.
    bootId: Math.floor(Math.random() * 1e9),
    seq: 0,
    mode: 'edge',
    trigger: 'sensor',
    fw: 'fake-0.1.0',
    nextReportS: 30,
};
 
// Check in every 10 seconds, well inside the 30 s promise (plus the backend's 15 s slack).
const HEARTBEAT_MS = 10 * 1000;
// Which spaces have a car right now. All empty at the start: {S1: false, S2: false, ...}.
// Builds the object from pairs: [['S1', false], ['S2', false], ...] → {S1: false, S2: false, ...}.
const spaceOccupied = Object.fromEntries(SPACE_IDS.map((id) => [id, false]));
 
// Connect to Mosquitto. The last will is a retained "offline" message: if this script dies
// without saying goodbye, the broker publishes it, so the backend knows the node is gone.
const client = mqtt.connect('mqtt://127.0.0.1:1883', {
    clientId: pi.id,
    will: {topic: topicFor(pi.id, 'online'), payload: JSON.stringify({online: false}), qos: QOS, retain: true},
});
 
// Publish one message built by shared/mqtt/messages.js.
function send(builtMessage){
    // retain comes from the builder: only the online message is retained.
    client.publish(builtMessage.topic, JSON.stringify(builtMessage.message), {qos: QOS, retain: builtMessage.retain});
}
 
// Made-up but realistic health numbers: good wifi (-50 dBm), indoor light (410 lux).
// Battery and solar are null because the Pi is on mains power.
const health = () => ({rssiDbm: -50, batteryV: null, solarMa: null, lux: 410});
 
// On connect: say we're online, send a first heartbeat, keep sending them, and report every
// space as empty (a clean start, so old cars from the last run don't linger on the map).
client.on('connect', () => {
    console.log('Fake Pi connected. Type "help" for commands');
    send(makeOnline(pi.id, true));
    send(makeStatus(pi, spaceOccupied, health(), Date.now()));
    setInterval(() => send(makeStatus(pi, spaceOccupied, health(), Date.now())), HEARTBEAT_MS);
    for(const spaceId of SPACE_IDS){
        send(makeReading(pi, {spaceId, occupied: false, plate: null, plateConfidence: null, lux: 410, elapsedMs: 600}, Date.now()));
    }
});
// Log connection problems (e.g. Mosquitto not running) instead of crashing.
client.on('error', (error) => console.log(`MQTT error: ${error.message}`));
 
// Read what you type, one line at a time. Each action becomes a reading (0.93 is a made-up
// plate confidence, 600 ms a made-up processing time) and is printed so you can see it went.
const input = readline.createInterface({input: process.stdin});
input.on('line', (line) => {
    if(line.trim().toLowerCase() === 'help') return console.log(HELP);
    const result = parseCommand(line);
    if (result.error) return console.log(result.error);
    // Disconnect properly first (false = don't force it), then stop the script. A proper goodbye means
    // the broker doesn't send the last will.
    if (result.quit) return client.end(false, () => process.exit(0));
    for(const action of result.actions){
        spaceOccupied[action.spaceId] = action.occupied;
        send(makeReading(pi, {...action, plateConfidence: action.plate ? 0.93 : null, lux: 410, elapsedMs: 600}, Date.now()));
        // e.g. "sent: S3 occupied FAKE321", "sent: S2 occupied (unreadable)" or "sent: S1 empty".
        console.log(`sent: ${action.spaceId} ${action.occupied ? `occupied ${action.plate ?? '(unreadable)'}` : 'empty'}`);
    }
});