// fakeNodeCommands.test.js – tests for the fake node's typed commands.
import { parseCommand } from "./fakeNodeCommands.js";
 
// Each command, plus mistakes that should give a message.
describe('fake node commands', () => {
    test('parks a car with a cleaned-up plate on arrive', () => {
        expect(parseCommand('arrive S3 fake-321')).toEqual({actions: [{spaceId: 'S3', occupied: true, plate: 'FAKE321'}]});
    });
 
    test('empties the space on leave', () => {
        expect(parseCommand('leave S1')).toEqual({actions: [{spaceId: 'S1', occupied: false, plate: null}]});
    });
 
    test('parks a car with no plate read on unclear', () => {
        expect(parseCommand('unclear S2').actions[0].plate).toBeNull();
    });
 
    test('puts Joe\'s car in S1 and a wrong car in S3 on story', () => {
        expect(parseCommand('story').actions.map((action) => action.spaceId)).toEqual(['S1', 'S3']);
    });
 
    test('gives a message for mistakes instead of crashing', () => {
        expect(parseCommand('arrive S9 FAKE321').error).toMatch(/Space/);
        expect(parseCommand('dance').error).toMatch(/Unknown/);
        expect(parseCommand('arrive S1').error).toMatch(/at least/);
    });
});