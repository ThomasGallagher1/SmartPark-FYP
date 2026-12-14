// fakeNodeCommands.js – turns what you type into the fake node's terminal into actions.
// Kept apart from scripts/fakeNode.js so it can be tested without MQTT.
import { SPACE_IDS } from "../../shared/rules/constants.js";
import { normalizePlate, validatePlate } from "../../shared/rules/booking.js";
import { plateOf } from "./demoData.js";
 
// The help text shown when you type "help" or a command it doesn't know.
export const HELP = [
    'arrive <space><plate>  a car parks, e.g. arrive S3 FAKE321',
    'unclear <space>        a car parks but the plate can\'t be read',
    'leave <space>          the car drives off, e.g. leave S1',
    'story                  the 9:00 scene: Joe car is S1, a wrong car in S3',
    'quit                   stop the fake node,'
].join('\n');
 
// Turns one typed line into {actions: [...]}, {quit: true} or {error: "..."}.
// Each action says what one space now holds: occupied or not, and the plate seen.
export function parseCommand(line){
    // Split on spaces: "arrive S3 FAKE321" → the command, the space and the plate.
    const [word, spaceId, plate] = line.trim().split(/\s+/);
    // An empty line gives no word, so use '' instead (it falls through to "Unknown command").
    // Lower case so ARRIVE and Arrive work too.
    const command = (word || '').toLowerCase();
 
    // The 9:00 demo scene in one go: Joe's own car in S1, and a car that isn't booked in S3.
    if(command === 'story'){
        return{actions: [
            {spaceId: 'S1', occupied: true, plate: plateOf('u3')},
            {spaceId: 'S3', occupied: true, plate: 'FAKE321'},
        ]};
    }
    if(command === 'quit') return {quit: true};
    // Every other command needs a real space ID.
    if(!['arrive', 'unclear', 'leave'].includes(command)) return{error: `Unknown command.\n${HELP}`};
    if(!SPACE_IDS.includes(spaceId))return {error: `Space must be oneof ${SPACE_IDS.join(',')}.`};
 
    // leave = empty space; unclear = a car is there but the plate couldn't be read.
    if(command === 'leave') return {actions: [{spaceId, occupied: false, plate: null}]};
    if(command === 'unclear') return {actions: [{spaceId, occupied: true, plate: null}]};
 
    // arrive: check the plate with the same rule the booking form uses, then clean it up.
    const problem = validatePlate(plate);
    if(problem) return {error: problem};
    return {actions: [{spaceId, occupied: true, plate: normalizePlate(plate)}]};
}