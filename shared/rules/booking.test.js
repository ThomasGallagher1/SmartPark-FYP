import * as booking from './booking.js';

const at = (hour, minute = 0) =>  new Date(2026, 10, 25, hour, minute).getTime();

describe('time helpers', () => {
    test('slots run 08:00 to 19:00 in one-hour steps (last slot is 18:00)', () => {
        expect(booking.slotStartHours()).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
    });

test('startOfDay, atHour, isSameDay land on the right times', () => {
    expect(booking.startOfDay(at(12, 50))).toBe(at(0));
    expect(booking.atHour(at(12, 50), 9)).toBe(at(9));
    expect(booking.isSameDay(at(0), at(23, 59))).toBe(true);
    });

test('windows that only touch do not overlap', () => {
    expect(booking.windowsOverlap(at(12), at(13), at(13), at(14))).toBe(false);
    expect(booking.windowsOverlap(at(12), at(14), at(13), at(15))).toBe(true);
    });
});

describe('plates', () => {
    test('stored uppercase, letters and digits only', () => {
        expect(booking.normalizePlate('141-g-test')).toBe('141GTEST');
        expect(booking.normalizePlate(null)).toBe('');
    });

    test('validatePlate: a message when wrong, null when fine', () => {
        expect(booking.validatePlate('')).toMatch(/at least/);
        expect(booking.validatePlate('ABCDEFGHIJK')).toMatch(/at most/);
        expect(booking.validatePlate('abcdefghij')).toBeNull();
    });

    test('plateIsValid: excat match only, one character off is a mismatch', () => {
        expect(booking.plateIsValid('TEST123', 'test 123')).toBe(true);
        expect(booking.plateIsValid('TEST124', 'test 123')).toBe(false);
        expect(booking.plateIsValid('TEST123', 'test 12')).toBe(false);
        expect(booking.plateIsValid(null, null)).toBe(false);
    });
});
