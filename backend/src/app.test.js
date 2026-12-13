import request from 'supertest';
import { createApp } from './app.js';
import { createCore } from './core.js';
import { makeDemoBookings, plateOf } from './demoData.js';
import { MAP_STATE, HOLD_MS } from '../../shared/rules/constants.js';
import { set } from 'supertest/lib/cookies';

const at = (hour, minute = 0) => new Date(2026, 10, 25, hour, minute).getTime();

function testClock(start){
    let now = start;
    return{now: () => now, set:(ms) => {now = ms;}};
}

function setup(){
    const clock = testClock(at(0, 10));
    const core = createCore({bookings: makeDemoBookings(at(0)), plateOf});
    const app = createApp({core,clock});
    const heartbeat = () => core.handleMessage('pi1', 'status', {version: 1, boot_id: 1, seq: clock.now(), next_report_s: 30, spaces: {} }, clock.now());
    heartbeat();
    return{app, clock, core, heartbeat};
}

describe('the API', () => {
    test('GET /api/health says the backend is up', async () => {
        const{app} = setup();
        const res = await request(app).get('/api/health');
        expect(res.status).toBe(200);
        expect(res.body.ok).toBe(true);
    });

    test('GET/ api/spaces gives all four spces', async () => {
        const {app} = setup();
        const res = await request(app).get('/api/spaces');
        expect(res.status).toBe(200);
        expect(res.body.spaces.map((s) => s.spaceId)).toEqual(['S1', 'S2', 'S3', 'S4']);
    });

    test('hold then confirm a booking', async() => {
        const{app} = setup();
        const hold = await request(app).post('/api/bookings/hold').send({userId: 'u2', spaceId: 'S4', start: at(9), end: at(10)});
        expect(hold.status).toBe(201);
        expect(hold.body.booking.status).toBe('held');
        const confirm = await request(app).post(`/api/bookings/${hold.body.booking.id}/confirm`);
        expect(confirm.status).toBe(200);
        expect(confirm.body.booking.status).toBe('confirmed');
    });

    test('a hold for a taken space is refused with 409', async () => {
        const {app} = setup();
        await request(app).post('/api/bookings/hold').send({userId: 'u2', spaceId: 'S4', start: at(9), end: at(10)});
        const second = await request(app).post('/api/bookings/hold').send({userId: 'u3', spaceId: 'S4', start: at(9), end: at(10)});
        expect(second.status).toBe(409);
        expect(second.body.error).toMatch(/taken/);
    });

    test('a hold with missing details is refused with 400', async () => {
        const {app} = setup();
        const res = await request(app).post('/api/bookings/hold').send({spaceId: 'S4'});
        expect(res.status).toBe(400);
    });

    test('confirmming after the hold runs out is refused', async () => {
        const{app,clock} = setup();
        const hold = await request(app).post('/api/bookings/hold').send({userId: 'u2', spaceId: 'S4', start: at(9), end: at(10)});
        clock.set(at(0,10) + HOLD_MS);
        const confirm = await request(app).post(`/api/bookings/${hold.body.booking.id}/confirm`);
        expect(confirm.status).toBe(409);
    });

    test("I'm here at 09:05 turns the space green", async () => {
        const {app, heartbeat, clock} = setup();
        await request(app).post('/api/demo/clock').send({at: at(9,5)});
        heartbeat();
        const res = await request(app).post('/api/bookings/b1/checkin');
        expect(res.status).toBe(200);
        const map = await request(app).get('/api/spaces');
        expect(map.body.spaces.find((s) => s.spaceId === 'S1').state).toBe(MAP_STATE.OCCUPIED);
        expect(clock.now()).toBe(at(9, 5));
    });

    test('the demo can mark a space as faulty', async () => {
        const {app} = setup();
        await request(app).post('/api/demo/fault').send({spaceId: 'S4', faulty: true});
        const map = await request(app).get('/api/spaces');
        expect(map.body.spaces.find((s) => s.spaceId === 'S4').state).toBe(MAP_STATE.FAULT);
    });

    test('GET /api/bookings?userId= gives only that user\'s bookings', async () => {
        const{app} = setup();
        const res = await request(app).get('/api/bookings?userId=u1');
        expect(res.body.map((b) => b.id)).toEqual(['b1']);
    });

    test('a hold that ran out drops off the booking list', async () => {
        const {app, clock} = setup();
        await request(app).post('/api/bookings/hold').send({userId: 'u2', spaceId: 'S4', start: at(9), end: at(10) });
        expect((await request(app).get('/api/bookings')).body.map((b) => b.spaceId)).toContain('S4');
        clock.set(at(0,10) + HOLD_MS);
        expect((await request(app).get('/api/bookings')).body.map((b) => b.spaceId)).not.toContain('S4');
    })

    test('jumping the demo clock does not make the Pi look offline', async () => {
        const {app} = setup();
        await request(app).post('/api/demo/clock').send({at: at(9)});
        const map = await request(app).get('/api/spaces');
        expect(map.body.spaces.find((s) => s.spaceId === 'S4').state).toBe(MAP_STATE.AVAILABLE);
    });
});









