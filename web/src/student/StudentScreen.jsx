import { useState } from "react";
import CarParkMap from "../components/CarParkMap.jsx";
import { api, ME } from "../api.js";
import { SPACE_IDS, BOOKING_STATUS } from "../../../shared/rules/constants.js";
import { atHour, slotStartHours, windowsOverlap, isHoldActive, isLiveBooking } from "../../../shared/rules/booking.js";
import './Student.css';

const hhmm = (ms) => new Date(ms).toLocaleTimeString('en-IE', {hour: '2-digit', minute: '2-digit'});
const pad = (n) => String(n).padStart(2, '0');

export default function StudentScreen({live}){
    const {now, bookings} = live;
    const [hour, setHour] = useState(9);
    const [message, setMessage] = useState('');

    async function run(action){
        setMessage('');
        try {
            await action();
        }catch (err) {
            setMessage(err.message);
        }
    }

    const mine = bookings.filter((b) => b.userId === ME.id);
    const myHold = mine.find((b) => isHoldActive(b, now));
    const myBookings = mine.filter((b) => b.status === BOOKING_STATUS.CONFIRMED && isLiveBooking(b, now) && now < b.end);

    const start = atHour(now,hour);
    const end = atHour(now, hour + 1);
    const bays =SPACE_IDS.map((spaceId) => {
        const overlapping = bookings.filter((b) => b.spaceId === spaceId && windowsOverlap(start,end,b.start,b.end));
        const booked = overlapping.find((b) => isLiveBooking(b,now));
        const held = overlapping.find((b) => isHoldActive(b, now));
        if (booked) return {spaceId, tone: booked.userId === ME.id ? 'mine' : 'booked', label: booked.userId === ME.id ? 'Your booking': 'Booked', disabled: true};
        if (held) return {spaceId, tone: 'held', label: held.userId === ME.id ? 'Held for you': 'Being Booked', disabled: true};
        return {spaceId, tone: 'free', label: 'Free', detail: 'Click to book', disabled: !!myHold};
    });

    return(
        <>
            <h1>Hi {ME.name}</h1>
             
             {myBookings.length > 0 && (
                <seaction className="card">
                    <h2>Your Bookings today</h2>
                    <ul className="student__list">
                        {myBookings.map((b) => (
                            <li key={b.id}>
                                <strong>{b.spaceId}</strong> {hhmm(b.start)}-{hhmm(b.end)}
                                {b.checkedInAt ? (
                                    <span className="student__done">You&apos;re checked in</span>
                                ):(
                                    <button type="button" onClick={() => run(() => api.checkIn(b.id))}>I&apos;m here</button>
                                )}
                            </li>
                        ))}
                    </ul>
                </seaction>
             )}

             {myHold && (
                <section className="card card--hold" aria-live="polite">
                    <h2>Confirm your booking</h2>
                    <p>
                        <strong>{myHold.spaceId}</strong>, {hhmm(myHold.start)}-{hhmm(myHold.end)} - We&apos;re holding it for you for{' '}
                        <strong>{countdown(myHold.heldUntil - now)}</strong>
                    </p>
                    <button type="button" className="primary" onClick={() => run(() => api.confirm(myHold.id))}>Confirm booking</button>
                </section>
             )}

             <section className="card">
                <h2>Book a space</h2>
                <label>
                    Today at {' '}
                    <select value={hour} onChange={(e) => setHour(Number(e.target.value))}>
                        {slotStartHours().map((h) => (
                            <option key={h} value={h}>{pad(h)}:00-{pad(h+1)}</option>
                        ))}
                    </select>
                </label>
                <CarParkMap bays={bays} onSelect={(spaceId) => run(() => api.hold(spaceId,start, end))}/>
                    <p className="student__key">Green = free, blue = someone is booking it, red = booked, purple = your booking</p>
             </section>

             {message && <p className="student__message" role="alert">{message}</p>}
        </>
    );
}

function countdown(ms){
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`;
}