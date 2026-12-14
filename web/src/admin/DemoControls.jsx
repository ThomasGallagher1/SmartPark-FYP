import { useState } from "react";
import { atHour } from "../../../shared/rules/booking.js";
import { api } from "../api.js";
import { HOLD_MS } from "../../../shared/rules/constants.js";
 
// DemoControls.jsx – yellow box of buttons for the demo only: jump the clock, switch a camera
// fault on and off, and have another student hold S4. Removed after the demo.
export default function DemoControls({now}){
    const [message, setMessage] = useState('');
 
    // Runs one button's backend call, then shows doneMessage, or the error if the backend said no.
    async function run(action, doneMessage) {
        try {
            await action();
            setMessage(doneMessage);
        }catch(error){
            setMessage(error.message);
        }
    }
 
    // A time today on the demo clock, e.g. timeToday(0, 10) = 00:10. 60 * 1000 = one minute in ms.
    const timeToday = (hour, minute = 0) => atHour(now, hour) + minute * 60 * 1000;
 
    return (
        <section className="demo" aria-label="Demo Controls">
            <h2>Demo Controls</h2>
            <div className="demo__buttons">
                <button type="button" onClick={() => run(() => api.setClock(timeToday(0, 10)), 'Clock set to 00:10')}>Go to 00:10</button>
                <button type="button" onClick={() => run(() => api.setClock(timeToday(9)), 'Clock set to 09:00')}>Go to 09:00</button>
                <button type="button" onClick={() => run(() => api.setFault('S4', true), 'S4 camera fault on')}>Fault on S4</button>
                <button type="button" onClick={() => run(() => api.setFault('S4', false), 'S4 camera fault cleared')}>Clear fault</button>
                {/* Joe (u3) holds S4 for 09:00-10:00, so Sam sees it go blue. HOLD_MS / 60000 = hold length in minutes. */}
                <button
                    type="button"
                    onClick={() => run (() => api.hold('S4', timeToday(9), timeToday(10), 'u3'), `Joe is holding S4 for 09:00(runs out in ${HOLD_MS/ 60000} min)`)}
                >
                    Another Student holds S4
                </button>
            </div>
            {message && <p className="demo__message" role="status">{message}</p>}
        </section>
    );
}