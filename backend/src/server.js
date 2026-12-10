import { createApp } from "./app.js";
import { createCore } from "./core.js";
import { createDemoClock } from "./clock.js";
import { makeStoryBookings, plateOf } from "./demoData.js";
import { atHour } from "../../shared/rules/booking.js";
import { startSubscriber } from "./subscriber.js";

const PORT = 3001;

const clock = createDemoClock(atHour(Date.now(), 0) + 10 * 60 * 1000);
const core = createCore({bookings: makeStoryBookings(clock.now()), plateOf});
const app = createApp({ core, clock});
startSubscriber({core, clock});

app.listen(PORT, () => {
    console.log(`Smart Park backend on http://localhost:${PORT}`);
});