import mqtt from "mqtt";
import readline from 'node:readline';
import { makeReading, makeStatus, makeOnline, topicFor, QOS} from '../../shared/mqtt/messages.js';
import { SPACE_IDS } from "../../shared/rules/constants.js";
import { parseCommand, HELP } from "../src/fakeNodeCommands.js";

const pi = {
    id: 'pi1',
    bootId: Math.floor(Math.random() * 1e9),
    seq: 0,
    mode: 'edge',
    trigger: 'sensor',
    fw: 'fake-0.1.0',
    nextReportS: 30,
};

const HEARTBEAT_MS = 10 * 1000;
const spaces = Object.fromEntries(SPACE_IDS.map((id) => [id, false]));

const client = mqtt.connect('mqtt://127.0.0.1:1883', {
    clientId: pi.id,
    will: {topic: topicFor(pi.id, 'online'), payload: JSON.stringify({online: false}), qos: QOS, retain: true},
});

function send(built){
    client.publish(built.topic, JSON.stringify(built.message), {qos: QOS, retain: built.retain});
}

const health = () => ({rssiDbm: -50, batteryV: null, solarMa: null, lux: 410});

client.on('connect', () => {
    console.log('Fake Pi connected. Type "help" for commands');
    send(makeOnline(pi.id, true));
    send(makeStatus(pi, spaces, health(), Date.now()));
    setInterval(() => send(makeStatus(pi, spaces, health(), Date.now())), HEARTBEAT_MS);
    for(const spaceId of SPACE_IDS){
        send(makeReading(pi, {spaceId, occupied: false, plate: null, plateConfidence: null, lux: 410, elapsedMs: 600}, Date.now()));
    }
});
client.on('error', (err) => console.log(`MQTT error: ${err.message}`));

const input = readline.createInterface({input: process.stdin});
input.on('line', (line) => {
    if(line.trim().toLowerCase() === 'help') return console.log(HELP);
    const result = parseCommand(line);
    if (result.error) return console.log(result.error);
    if (result.quit) return client.end(false, () => process.exit(0));
    for(const action of result.actions){
        spaces[action.spaceId] = action.occupied;
        send(makeReading(pi, {...action, plateConfidence: action.plate ? 0.93 : null, lux: 410, elapsedMs: 600}, Date.now()));
        console.log(`sent: ${action.spaceId} ${action.occupied ? `occupied ${action.plate ?? '(unreadable)'}` : 'empty'}`);
    }
});