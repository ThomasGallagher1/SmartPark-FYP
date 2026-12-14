// app.test.js – tests for the web API (app.js), sent as real requests with supertest.
import request from 'supertest';
import { createApp } from './app.js';
import { createCore } from './core.js';
import { makeDemoBookings, plateOf } from './demoData.js';
import { MAP_STATE, HOLD_MS } from '../../shared/rules/constants.js';
 
// A fixed time on a fixed day, so the tests give the same answer whenever they run.
const at = (hour, minute = 0) => new Date(2026, 10, 25, hour, minute).getTime();
 
// A clock the test controls: time only moves when the test says so.
function testClock(start){
    let now = start;
    return{now: () => now, set:(newTimeMs) => {now = newTimeMs;}};
}
 
// A fresh app for each test, with the clock at 00:10 and the Pi checked in.
function setup(){
    const clock = testClock(at(0, 10));
    const core = createCore({bookings: makeDemoBookings(at(0)), plateOf});
    const app = createApp({core,clock});
    // A check-in so the Pi counts as online (seq is the time, so each one is new).
    const heartbeat = () => core.handleMessage('pi1', 'status', {version: 1, boot_id: 1, seq: clock.now(), next_report_s: 30, spaces: {} }, clock.now());
    heartbeat();
    return{app, clock, core, heartbeat};
}
 
// Every route: status codes, booking steps and demo controls.
describe('the API', () => {
    test('says the backend is up on GET /api/health', async () => {
        const{app} = setup();
        const res = await request(app).get('/api/health');
        expect(res.status).toBe(200);
        expect(res.body.ok).toBe(true);
    });
 
    test('gives all four spaces on GET /api/spaces', async () => {
        const {app} = setup();
        const res = await request(app).get('/api/spaces');
        expect(res.status).toBe(200);
        expect(res.body.spaces.map((space) => space.spaceId)).toEqual(['S1', 'S2', 'S3', 'S4']);
    });
 
    test('holds and then confirms a booking', async() => {
        const{app} = setup();
        const hold = await request(app).post('/api/bookings/hold').send({userId: 'u2', spaceId: 'S4', start: at(9), end: at(10)});
        expect(hold.status).toBe(201);
        expect(hold.body.booking.status).toBe('held');
        const confirm = await request(app).post(`/api/bookings/${hold.body.booking.id}/confirm`);
        expect(confirm.status).toBe(200);
        expect(confirm.body.booking.status).toBe('confirmed');
    });
 
    test('refuses a hold on a taken space with 409', async () => {
        const {app} = setup();
        await request(app).post('/api/bookings/hold').send({userId: 'u2', spaceId: 'S4', start: at(9), end: at(10)});
        const second = await request(app).post('/api/bookings/hold').send({userId: 'u3', spaceId: 'S4', start: at(9), end: at(10)});
        expect(second.status).toBe(409);
        expect(second.body.error).toMatch(/taken/);
    });
 
    test('refuses a hold with missing details with 400', async () => {
        const {app} = setup();
        const res = await request(app).post('/api/bookings/hold').send({spaceId: 'S4'});
        expect(res.status).toBe(400);
    });
 
    test('refuses to confirm after the hold has run out', async () => {
        const{app,clock} = setup();
        const hold = await request(app).post('/api/bookings/hold').send({userId: 'u2', spaceId: 'S4', start: at(9), end: at(10)});
        clock.set(at(0,10) + HOLD_MS);
        const confirm = await request(app).post(`/api/bookings/${hold.body.booking.id}/confirm`);
        expect(confirm.status).toBe(409);
    });
 
    test("turns the space green when I'm here is pressed at 09:05", async () => {
        const {app, heartbeat, clock} = setup();
        await request(app).post('/api/demo/clock').send({at: at(9,5)});
        heartbeat();
        const res = await request(app).post('/api/bookings/b1/checkin');
        expect(res.status).toBe(200);
        const map = await request(app).get('/api/spaces');
        expect(map.body.spaces.find((space) => space.spaceId === 'S1').state).toBe(MAP_STATE.OCCUPIED);
        expect(clock.now()).toBe(at(9, 5));
    });
 
    test('lets the demo mark a space as faulty', async () => {
        const {app} = setup();
        await request(app).post('/api/demo/fault').send({spaceId: 'S4', faulty: true});
        const map = await request(app).get('/api/spaces');
        expect(map.body.spaces.find((space) => space.spaceId === 'S4').state).toBe(MAP_STATE.FAULT);
    });
 
    test('gives only that user\'s bookings on GET /api/bookings?userId=', async () => {
        const{app} = setup();
        const res = await request(app).get('/api/bookings?userId=u1');
        expect(res.body.map((booking) => booking.id)).toEqual(['b1']);
    });
 
    test('drops a hold that has run out from the bookings list', async () => {
        const {app, clock} = setup();
        await request(app).post('/api/bookings/hold').send({userId: 'u2', spaceId: 'S4', start: at(9), end: at(10) });
        expect((await request(app).get('/api/bookings')).body.map((booking) => booking.spaceId)).toContain('S4');
        clock.set(at(0,10) + HOLD_MS);
        expect((await request(app).get('/api/bookings')).body.map((booking) => booking.spaceId)).not.toContain('S4');
    })
 
    test('keeps the Pi online when the demo clock jumps', async () => {
        const {app} = setup();
        await request(app).post('/api/demo/clock').send({at: at(9)});
        const map = await request(app).get('/api/spaces');
        expect(map.body.spaces.find((space) => space.spaceId === 'S4').state).toBe(MAP_STATE.AVAILABLE);
    });
});