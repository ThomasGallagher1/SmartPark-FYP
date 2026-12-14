// server.js – starts the backend for real: demo clock, story bookings, the web API and MQTT.
// Run it with: npm start   (from the backend folder)
import { createApp } from "./app.js";
import { createCore } from "./core.js";
import { createDemoClock } from "./clock.js";
import { makeStoryBookings, plateOf } from "./demoData.js";
import { atHour } from "../../shared/rules/booking.js";
import { startSubscriber } from "./subscriber.js";
 
// The website (Vite) uses port 5173, so the backend gets its own.
const PORT = 3001;
 
// The demo starts at 00:10 today (midnight + 10 minutes), so every rehearsal begins the same way.
const clock = createDemoClock(atHour(Date.now(), 0) + 10 * 60 * 1000);
const core = createCore({bookings: makeStoryBookings(clock.now()), plateOf});
const app = createApp({ core, clock});
// Listen to Mosquitto, so node messages reach the core.
startSubscriber({core, clock});
 
app.listen(PORT, () => {
    console.log(`Smart Park backend on http://localhost:${PORT}`);
});