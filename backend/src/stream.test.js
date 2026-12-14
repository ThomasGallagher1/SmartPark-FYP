// stream.test.js – tests for the live map stream (/api/stream in app.js).
import { createApp } from "./app.js";
import { createCore } from "./core.js";
import { makeDemoBookings, plateOf } from "./demoData.js";
 
// A fixed time on a fixed day, so the test gives the same answer whenever it runs.
const at = (hour, minute = 0) => new Date(2026, 10, 25, hour, minute).getTime();
 
// A stream never finishes, so this test starts the app on any free port (port 0), reads the
// first message with fetch, then hangs up and shuts the server down.
test('sends the map down the live stream straight away', async () => {
    const core = createCore({bookings: makeDemoBookings(at(0)), plateOf});
    const app = createApp({core, clock: {now: () => at(9, 5)}});
    const server = app.listen(0);
    const {port} = server.address();
 
    const hangUp = new AbortController();
    const res = await fetch(`http://localhost:${port}/api/stream`, {signal: hangUp.signal});
    expect(res.headers.get('content-type')).toMatch(/text\/event-stream/);
 
    // The first chunk sent: "data: {...map...}"
    const {value} = await res.body.getReader().read();
    const text = new TextDecoder().decode(value);
    expect(text.startsWith('data: ')).toBe(true);
    const message = JSON.parse(text.slice('data: '.length));
    expect(message.now).toBe(at(9, 5));
    expect(message.spaces).toHaveLength(4);
    expect(message.bookings.map((booking) => booking.id)).toEqual(['b1', 'b2', 'b3']);
 
    hangUp.abort();
    await new Promise((resolve) => server.close(resolve));
});