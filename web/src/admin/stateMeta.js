import { MAP_STATE } from "../../../shared/rules/constants.js";

export const STATE_META = {
    [MAP_STATE.AVAILABLE]: {label: 'Available', hint: 'Free, no car'},
    [MAP_STATE.RESERVED]: {label: 'Reserved', hint: 'Booked waiting for the car'},
    [MAP_STATE.OCCUPIED]: {label: 'Correctly parked', hint: 'Plate matches the booking'},
    [MAP_STATE.LEAVING]: {label: 'Time to leave', hint: 'Booking ended, inside the grace period'},
    [MAP_STATE.UNAUTHORIZED]: {label: 'Unauthorized', hint: 'Wrong car, or no booking'},
    [MAP_STATE.FLAGGED]: {label: 'Flagged for review', hint: 'Camera could not read the plate'},
    [MAP_STATE.FAULT]: {label: 'Camera fault', hint: 'Camera or node not working'},
};