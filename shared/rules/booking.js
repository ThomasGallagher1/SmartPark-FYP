import {OPEN_HOUR, CLOSE_HOUR, PLATE_MIN_LENGTH, PLATE_MAX_LENGTH} from './constants.js';

export function startOfDay(ms){
    const date = new Date(ms);
    date.setHours(0, 0, 0, 0);
    return date.getTime();
}

export function isSameDay(ms1, ms2){
    return startOfDay(ms1) === startOfDay(ms2);
}

export function atHour(Dayms, hour){
    const date = new Date(startOfDay(Dayms));
    date.setHours(hour, 0, 0, 0);
    return date.getTime();
}

export function slotStartHours(){
    const hours = [];
    for(let hour = OPEN_HOUR; hour < CLOSE_HOUR; hour++){
        hours.push(hour);
    }
    return hours;
}

export function windowsOverlap(start1, end1, start2, end2){
    return start1 < end2 && start2 < end1;
}

export function normalizePlate(plate){
    if (plate == null) return '';
    return String(plate).toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function validatePlate(raw){
    const plate = normalizePlate(raw);
    if (plate.length < PLATE_MIN_LENGTH) return `Plate must be at least ${PLATE_MIN_LENGTH} character`;
    if (plate.length > PLATE_MAX_LENGTH) return `Plate must be at most ${PLATE_MAX_LENGTH} characters`;
    return null;
}

export function plateIsValid(a,b){
    const pa = normalizePlate(a);
    const pb = normalizePlate(b);
    return pa.length > 0 && pa === pb;
}