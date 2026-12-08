import { MESSAGE_VERSION } from "../../shared/mqtt/messages.js";
import { SPACE_IDS } from "../../shared/rules/constants.js";
import { normalizePlate, validatePlate } from "../../shared/rules/booking.js";

const isWholeNumber = (x) => Number.isInteger(x) && x >= 0;

function checkCommon(message){
    if(message == null || typeof message !== 'object') return 'not an object';
    if(message.version !== MESSAGE_VERSION) return 'unknown version';
    if(!isWholeNumber(message.boot_id)) return 'bad boot_id';
    if(!isWholeNumber(message.seq)) return 'bad seq';
    return null;
}

export function validateReading(message){
    const problem = checkCommon(message);
    if(problem) return problem;
    if(!SPACE_IDS.includes(message.space_id)) return 'unknown space';
    if(typeof message.occupied !== 'boolean') return 'bad occupied';
    if(message.plate != null){
        if(normalizePlate(message.plate) != message.plate || validatePlate(message.plate)) return 'bad plate';
    }
    const conf = message.plate_confidence;
    if(conf != null && !(typeof conf === 'number' && conf >= 0 && conf <= 1)) return 'bad plate_confidence';
    return null;
}

export function validateStatus(message){
    const problem = checkCommon(message);
    if(problem) return problem;
    if (!Number.isInteger(message.next_report_s) || message.next_report_s <= 0) return 'bad next_report_s';
    if(message.spaces == null || typeof message.spaces != 'object') return 'bad spaces';
    return null;
}