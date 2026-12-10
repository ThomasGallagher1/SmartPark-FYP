import { SPACE_IDS } from "../../shared/rules/constants.js";
import { normalizePlate, validatePlate } from "../../shared/rules/booking.js";
import { plateOf } from "./demoData.js";

export const HELP = [
    'arrive <space><plate>  a car parks, e.g. arrive S3 FAKE321',
    'unclear <space>        a car parks but the plate can\'t be read',
    'leave <space>          the car drives off, e.g. leave S1',
    'story                  the 9:00 scene: Joe car is S1, a wrong car in S3',
    'quit                   stop the fake node,'
].join('\n');

export function parseCommand(line){
    const [word, spaceId, plate] = line.trim().split(/\s+/);
    const command = (word || '').toLowerCase();

    if(command === 'story'){
        return{actions: [
            {spaceId: 'S1', occupied: true, plate: plateOf('u3')},
            {spaceId: 'S3', occupied: true, plate: 'FAKE321'},
        ]};
    }
    if(command === 'quit') return {quit: true};
    if(!['arrive', 'unclear', 'leave'].includes(command)) return{error: `Unknown command.\n${HELP}`};
    if(!SPACE_IDS.includes(spaceId))return {error: `Space must be oneof ${SPACE_IDS.join(',')}.`};

    if(command === 'leave') return {actions: [{spaceId, occupied: false, plate: null}]};
    if(command === 'unclear') return {actions: [{spaceId, occupied: true, plate: null}]};

    const problem = validatePlate(plate);
    if(problem) return {error: problem};
    return {actions: [{spaceId, occupied: true, plate: normalizePlate(plate)}]};
}