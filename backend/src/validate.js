// validate.js – checks a message from a node before the backend trusts it.
// Each check returns null if the message is fine, or a short reason if it isn't.
// A bad message is dropped with that reason; it must never crash the backend.
import { MESSAGE_VERSION } from "../../shared/mqtt/messages.js";
import { SPACE_IDS } from "../../shared/rules/constants.js";
import { normalizePlate, validatePlate } from "../../shared/rules/booking.js";
 
// True for 0, 1, 2 ... and false for anything else (negative, decimal, text).
const isWholeNumber = (value) => Number.isInteger(value) && value >= 0;
 
// The fields every message type has: version, boot_id and seq (used to spot duplicates).
function checkCommon(message){
    if(message == null || typeof message !== 'object') return 'not an object';
    if(message.version !== MESSAGE_VERSION) return 'unknown version';
    if(!isWholeNumber(message.boot_id)) return 'bad boot_id';
    if(!isWholeNumber(message.seq)) return 'bad seq';
    return null;
}
 
// A reading must name a real space, say occupied true/false, and send plates already cleaned up.
// Confidence, if sent, must be a number from 0 to 1.
export function validateReading(message){
    const problem = checkCommon(message);
    if(problem) return problem;
    if(!SPACE_IDS.includes(message.space_id)) return 'unknown space';
    if(typeof message.occupied !== 'boolean') return 'bad occupied';
    if(message.plate != null){
        // Bad if cleaning it up would change it (the node didn't clean it), or it's the wrong length.
        if(normalizePlate(message.plate) != message.plate || validatePlate(message.plate)) return 'bad plate';
    }
    const confidence = message.plate_confidence;
    // A missing confidence is fine; one that is sent must be a number between 0 and 1.
    if(confidence != null && !(typeof confidence === 'number' && confidence >= 0 && confidence <= 1)) return 'bad plate_confidence';
    return null;
}
 
// A status (heartbeat) must promise its next check-in in whole seconds, and list the spaces.
export function validateStatus(message){
    const problem = checkCommon(message);
    if(problem) return problem;
    // Must be a whole number above 0, or the backend can't work out when the node is overdue.
    if (!Number.isInteger(message.next_report_s) || message.next_report_s <= 0) return 'bad next_report_s';
    if(message.spaces == null || typeof message.spaces != 'object') return 'bad spaces';
    return null;
}
