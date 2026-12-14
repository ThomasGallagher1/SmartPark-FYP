import CarParkMap from "../components/CarParkMap.jsx";
import DemoControls from "./DemoControls.jsx";
import { MAP_STATE } from "../../../shared/rules/constants.js";
import { STATE_META } from "./stateMeta.js";
import { nextBooked } from "./nextBooked.js";
import './Admin.css';
 
// Turns a time in milliseconds into "09:05" (Irish format, 24-hour).
const hhmm = (timeMs) => new Date(timeMs).toLocaleTimeString('en-IE', {hour: '2-digit', minute: '2-digit'});
 
// AdminScreen.jsx – the car park manager's view: the live map, a colour key, why each space is
// its colour, today's bookings, and the demo controls.
export default function AdminScreen({live}){
    // Turn each space's state into what its bay on the map shows. A free space shows its next
    // booking time instead of "Available". Only a wrong car flashes. Admin bays can't be clicked.
    const bays = live.spaces.map((space) => {
        const nextLabel = space.state === MAP_STATE.AVAILABLE ? nextBooked(space.spaceId, live.bookings, live.now) : null;
        return {
            spaceId: space.spaceId,
            tone: space.state, 
            label: nextLabel || STATE_META[space.state].label,
            pulse: space.state === MAP_STATE.UNAUTHORIZED,
            fault: space.state === MAP_STATE.FAULT,
            // != null so a countdown of 0 still shows ("0 min to leave"); only no countdown at all is hidden.
            countdown: space.minutesToLeave != null ? `${space.minutesToLeave} min to leave` : null,
            // The booked hours under the space number, if a booking is involved.
            detail: space.booking ? `${hhmm(space.booking.start)}-${hhmm(space.booking.end)}` : '',
            disabled: true,
        };  
    });
 
    return(
        <>
            <h1>Live Map</h1>
            <CarParkMap bays={bays} />
 
            {/* Colour key: each swatch borrows the bay--<state> class, so it's the exact map colour. */}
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
                    {/* The reason the rules gave for each colour, straight from the backend. */}
                    <h2>Why each space is the colour</h2>
                    <ul className="admin__list">
                        {live.spaces.map((space) => (
                            <li key={space.spaceId}>
                                <strong>{space.spaceId}</strong> {STATE_META[space.state].label}: {space.reason}
                            </li>
                        ))}
                    </ul>
                </section>
                
                <section>
                    <h2>Today&apos;s bookings</h2>
                    <ul className="admin__list">
                        {live.bookings.map((booking) => (
                            <li key ={booking.id}>
                                <strong>{booking.spaceId}</strong> {hhmm(booking.start)}-{hhmm(booking.end)} - {booking.status}
                                {booking.checkedInAt ? ' - checked in' : ''}
                            </li>
                        ))}
                    </ul>
                </section>
            </div>
 
            {/* Demo-only buttons, to be removed after the demo. */}
            <DemoControls now={live.now} />
        </>
    );
}