import { createApp } from "./app.js";
import { createCore } from "./core.js";
import { createDemoClock } from "./clock.js";
import { makeDemoBookings, plateOf } from "./demoData.js";
import { startSubscriber } from "./subscriber.js";

const PORT = 3001;

const clock = createDemoClock();
const core = createCore({bookings: makeDemoBookings(clock.now()), plateOf});
const app = createApp({ core, clock});
startSubscriber({core, clock});

app.listen(PORT, () => {
    console.log(`Smart Park backend on http://localhost:${PORT}`);
});