import express from 'express';
import { minutesToLeave } from '../../shared/rules/booking.js';
import { MAP_STATE } from '../../shared/rules/constants.js';

const STREAM_EVERY_MS =1000;

export function createApp({core, clock}){
    const app = express();
    app.use(express.json());
    app.get('/api/health', (req, res) => {
        res.json({ok: true, now: clock.now()});
    });

    function snapshot(){
        const now = clock.now();
        const spaces = core.spaceStates(now).map((s) => ({
            ...s,
            minutesToLeave: s.state === MAP_STATE.LEAVING ? minutesToLeave(s.leaveBy, now) : null,
        }));
        return {now, spaces, bookings: core.listBookings(now)};
    }

    app.get('/api/spaces', (req, res) => {
        res.json(snapshot());
    });

    app.get('/api/stream', (req, res) => {
        res.set({
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
        });
        res.flushHeaders();
        const send = () => res.write(`data: ${JSON.stringify(snapshot())}\n\n`);
        send();
        const timer =setInterval(send, STREAM_EVERY_MS);
        req.on('close', () => clearInterval(timer));
    });

    app.get('/api/bookings', (req, res) => {
        const all = core.listBookings(clock.now());
        const{userId} = req.query;
        res.json(userId ? all.filter((b) => b.userId === userId) : all);
    });

    app.post('/api/bookings/hold', (req, res) => {
        const{userId, spaceId, start, end} = req.body ?? {};
        if(!userId || !spaceId || !Number.isFinite(start) || !Number.isFinite(end) || end <= start){
            return res.status(400).json({error: 'userId, spaceId, start and end are needed'});
        }
        const result = core.holdSpace(userId, spaceId, start, end, clock.now());
        if(result.error) return res.status(409).json(result);
        res.status(201).json(result);
    });

    app.post('/api/bookings/:id/confirm', (req, res) => {
        const result = core.confirmBooking(req.params.id, clock.now());
        if(result.error) return res.status(409).json(result);
        res.json(result);
    });

    app.post('/api/bookings/:id/checkin', (req, res) => {
        const result = core.checkIn(req.params.id, clock.now());
        if(result.error) return res.status(409).json(result);
        res.json(result);
    });

    app.post('/api/demo/clock', (req, res) => {
        const at = req.body?.at;
        if (!Number.isFinite(at)) return res.status(400).json({error: ' at(milliseconds) is needed/'});
        const before = clock.now();
        clock.set(at);
        core.clockJumped(clock.now() - before);
        res.json({now: clock.now()});
    });

    app.post('/api/demo/fault', (req, res) => {
        const{spaceId, faulty} = req.body ?? {};
        core.setSpaceFault(spaceId, !!faulty);
        res.json({ok: true});
    });

    return app;
}