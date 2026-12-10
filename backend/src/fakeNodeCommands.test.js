import { parseCommand } from "./fakeNodeCommands.js";

describe('fake node commands', () => {
    test('arrive parks a car with a cleaned-up plate', () => {
        expect(parseCommand('arrive S3 fake-321')).toEqual({actions: [{spaceId: 'S3', occupied: true, plate: 'FAKE321'}]});
    });

    test('leave empties the space', () => {
        expect(parseCommand('leave S1')).toEqual({actions: [{spaceId: 'S1', occupied: false, plate: null}]});
    });

    test('unclear parks a car with no plate read', () => {
        expect(parseCommand('unclear S2').actions[0].plate).toBeNull();
    });

    test('story puts Joe car is S1 and a wrong car is S3', () => {
        expect(parseCommand('story').actions.map((a) => a.spaceId)).toEqual(['S1', 'S3']);
    });

    test('mistakes give a message, not a crash', () => {
        expect(parseCommand('arrive S9 FAKE321').error).toMatch(/Space/);
        expect(parseCommand('dance').error).toMatch(/Unknown/);
        expect(parseCommand('arrive S1').error).toMatch(/at least/);
    });
});