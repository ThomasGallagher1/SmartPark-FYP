import express from 'express';
import { minutesToLeave } from '../../shared/rules/booking.js';
import { MAP_STATE } from '../../shared/rules/constants.js';

export function createApp({core, clock}){
    const app = express();
    app.use(express.json());
    app.get('/api/health', (req, res) => {
        res.json({ok: true, now: clock.now()});
    });

    app.get('/api/spaces', (req, res) => {
        const now = clock.now();
        const spaces = core.spaceStates(now).map((s) => ({
            ...s,
            minutesToLeave: s.state === MAP_STATE.LEAVING ? minutesToLeave(s.leaveBy, now) : null,
        }));
        res.json({now, spaces})
    });

    app.get('/api/bookings', (req, res) => {
        const all = core.listBookings();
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
        clock.set(at);
        res.json({now: clock.now()});
    });

    app.post('/api/demo/fault', (req, res) => {
        const{spaceId, faulty} = req.body ?? {};
        core.setSpaceFault(spaceId, !!faulty);
        res.json({ok: true});
    });

    return app;
}