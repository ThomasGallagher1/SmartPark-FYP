import { useState } from "react";
import { atHour } from "../../../shared/rules/booking.js";
import { api } from "../api.js";
import { HOLD_MS } from "../../../shared/rules/constants.js";

export default function DemoControls({now}){
    const [message, setMessage] = useState('');

    async function run(action, done) {
        try {
            await action();
            setMessage(done);
        }catch(err){
            setMessage(err.message);
        }
    }

    const at = (hour, minute = 0) => atHour(now, hour) + minute * 60 * 1000;

    return (
        <section className="demo" aria-label="Demo Controls">
            <h2>Demo Controls</h2>
            <div className="demo__buttons">
                <button type="button" onClick={() => run(() => api.setClock(at(0, 10)), 'Clock set to 00:10')}>Go to 00:10</button>
                <button type="button" onClick={() => run(() => api.setClock(at(9)), 'Clock set to 09:00')}>Go to 09:00</button>
                <button type="button" onClick={() => run(() => api.setFault('S4', true), 'S4 camera fault on')}>Fault on S4</button>
                <button type="button" onClick={() => run(() => api.setFault('S4', false), 'S4 camera fault cleared')}>Clear fault</button>
                <button
                    type="button"
                    onClick={() => run (() => api.hold('S4', at(9), at(10), 'u3'), `Joe is holding S4 for 09:00(runs out in ${HOLD_MS/ 60000} min)`)}
                >
                    Another Student holds S4
                </button>
            </div>
            {message && <p className="demo__message" role="status">{message}</p>}
        </section>
    );
}