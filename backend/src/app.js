// app.js – the backend's web API, built with Express. The website calls these routes.
// The routes only translate between web requests and the core: all the rules live in core.js.
import express from 'express';
import { minutesToLeave } from '../../shared/rules/booking.js';
import { MAP_STATE } from '../../shared/rules/constants.js';
 
// How often the live stream sends a fresh map: once a second.
const STREAM_EVERY_MS =1000;
 
// Builds the Express app around a core and a clock (the tests pass in their own clock).
export function createApp({core, clock}){
    const app = express();
    // Turns a JSON request body into req.body.
    app.use(express.json());
 
    // Is the backend up? A quick first check.
    app.get('/api/health', (req, res) => {
        res.json({ok: true, now: clock.now()});
    });
 
    // The whole picture right now: the demo time, every space's state (with "X min to leave"
    // for orange spaces) and the bookings. Shared by /api/spaces and the live stream so they agree.
    function snapshot(){
        const now = clock.now();
        const spaces = core.spaceStates(now).map((space) => ({
            ...space,
            // Only orange (leaving) spaces have a countdown; every other space gets null.
            minutesToLeave: space.state === MAP_STATE.LEAVING ? minutesToLeave(space.leaveBy, now) : null,
        }));
        return {now, spaces, bookings: core.listBookings(now)};
    }
 
    // The map, once.
    app.get('/api/spaces', (req, res) => {
        res.json(snapshot());
    });
 
    // The map, live (Server-Sent Events): the connection stays open and a fresh snapshot is
    // written every second. When the browser closes it, the timer stops.
    app.get('/api/stream', (req, res) => {
        res.set({
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
        });
        // Send the headers now, so the browser knows the stream has started before the first message.
        res.flushHeaders();
        // SSE format: each message is "data: <text>" followed by a blank line (\n\n).
        const send = () => res.write(`data: ${JSON.stringify(snapshot())}\n\n`);
        send();
        const timer =setInterval(send, STREAM_EVERY_MS);
        req.on('close', () => clearInterval(timer));
    });
 
    // Bookings that are confirmed or on hold. ?userId=u1 gives just that user's.
    app.get('/api/bookings', (req, res) => {
        const allBookings = core.listBookings(clock.now());
        const{userId} = req.query;
        res.json(userId ? allBookings.filter((booking) => booking.userId === userId) : allBookings);
    });
 
    // Step 1 of booking: hold a space. 400 if details are missing, 409 if the space is taken,
    // 201 when the hold is made.
    app.post('/api/bookings/hold', (req, res) => {
        // ?? {} so a request with no body gives a 400 below instead of crashing.
        const{userId, spaceId, start, end} = req.body ?? {};
        // Everything must be there, start and end must be real numbers, and the end must be after the start.
        if(!userId || !spaceId || !Number.isFinite(start) || !Number.isFinite(end) || end <= start){
            return res.status(400).json({error: 'userId, spaceId, start and end are needed'});
        }
        const result = core.holdSpace(userId, spaceId, start, end, clock.now());
        if(result.error) return res.status(409).json(result);
        res.status(201).json(result);
    });
 
    // Step 2 of booking: confirm the hold (409 if it has run out).
    app.post('/api/bookings/:id/confirm', (req, res) => {
        const result = core.confirmBooking(req.params.id, clock.now());
        if(result.error) return res.status(409).json(result);
        res.json(result);
    });
 
    // "I'm here" (409 if it's not during the booking).
    app.post('/api/bookings/:id/checkin', (req, res) => {
        const result = core.checkIn(req.params.id, clock.now());
        if(result.error) return res.status(409).json(result);
        res.json(result);
    });
 
    // ---- Demo controls (for the 15 Dec demo only) ----
 
    // Jump the demo clock, and tell the core how far it jumped so the Pi doesn't look offline.
    app.post('/api/demo/clock', (req, res) => {
        const jumpTo = req.body?.at;
        if (!Number.isFinite(jumpTo)) return res.status(400).json({error: ' at(milliseconds) is needed/'});
        const timeBefore = clock.now();
        clock.set(jumpTo);
        // How far it jumped (e.g. 00:10 → 09:00 is 8 h 50 min).
        core.clockJumped(clock.now() - timeBefore);
        res.json({now: clock.now()});
    });
 
    // Make one space show a camera fault, or clear it.
    app.post('/api/demo/fault', (req, res) => {
        const{spaceId, faulty} = req.body ?? {};
        // !! turns a missing value into false, so a request without faulty clears the fault.
        core.setSpaceFault(spaceId, !!faulty);
        res.json({ok: true});
    });
 
    return app;
}