import CarParkMap from "../components/CarParkMap.jsx";
import DemoControls from "./DemoControls.jsx";
import { MAP_STATE } from "../../../shared/rules/constants.js";
import { STATE_META } from "./stateMeta.js";
import { nextBooked } from "./nextBooked.js";
import './Admin.css';

const hhmm = (ms) => new Date(ms).toLocaleTimeString('en-IE', {hour: '2-digit', minute: '2-digit'});

export default function AdminScreen({live}){
    const bays = live.spaces.map((s) => {
        const next = s.state === MAP_STATE.AVAILABLE ? nextBooked(s.spaceId, live.bookings, live.now) : null;
        return {
            spaceId: s.spaceId,
            tone: s.state, 
            label: next || STATE_META[s.state].label,
            pulse: s.state === MAP_STATE.UNAUTHORIZED,
            fault: s.state === MAP_STATE.FAULT,
            countdown: s.minutesToLeave != null ? `${s.minutesToLeave} min to leave` : null,
            detail: s.booking ? `${hhmm(s.booking.start)}-${hhmm(s.booking.end)}` : '',
            disabled: true,
        };  
    });

    return(
        <>
            <h1>Live Map</h1>
            <CarParkMap bays={bays} />

            <ul className="legend" aria-label="Colour key">
                {Object.entries(STATE_META).map(([state, meta]) => (
                    <li key={state}>
                        <span className={`legend__swatch bay--${state}`} aria-hidden="true" />
                        <strong>{meta.label}</strong> - {meta.hint}
                    </li>
                ))}
            </ul>

            <div className="admin__columns">
                <section>
                    <h2>Why each space is the colour</h2>
                    <ul className="admin__list">
                        {live.spaces.map((s) => (
                            <li key={s.spaceId}>
                                <strong>{s.spaceId}</strong> {STATE_META[s.state].label}: {s.reason}
                            </li>
                        ))}
                    </ul>
                </section>
                
                <section>
                    <h2>Today&apos;s bookings</h2>
                    <ul className="admin__list">
                        {live.bookings.map((b) => (
                            <li key ={b.id}>
                                <strong>{b.spaceId}</strong> {hhmm(b.start)}-{hhmm(b.end)} - {b.status}
                                {b.checkedInAt ? ' - checked in' : ''}
                            </li>
                        ))}
                    </ul>
                </section>
            </div>

            <DemoControls now={live.now} />
        </>
    );
}