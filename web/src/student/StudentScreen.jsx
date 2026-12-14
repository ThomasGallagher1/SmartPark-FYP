import { useState } from "react";
import CarParkMap from "../components/CarParkMap.jsx";
import { api, ME } from "../api.js";
import { SPACE_IDS, BOOKING_STATUS } from "../../../shared/rules/constants.js";
import { atHour, slotStartHours, windowsOverlap, isHoldActive, isLiveBooking } from "../../../shared/rules/booking.js";
import './Student.css';
 
// Turns a time in milliseconds into "09:05" (Irish format, 24-hour).
const hhmm = (timeMs) => new Date(timeMs).toLocaleTimeString('en-IE', {hour: '2-digit', minute: '2-digit'});
// Adds a leading zero: 9 → "09".
const pad = (number) => String(number).padStart(2, '0');
 
// StudentScreen.jsx – Sam's view: bookings to check in to, a hold to confirm, and a map to
// book a space for a chosen hour today.
export default function StudentScreen({live}){
    const {now, bookings} = live;
    const [hour, setHour] = useState(9);
    const [message, setMessage] = useState('');
 
    // Runs one backend call. If the backend says no (e.g. space taken), show its message.
    async function run(action){
        setMessage('');
        try {
            await action();
        }catch (error) {
            setMessage(error.message);
        }
    }
 
    // Sam's own bookings: a hold still running, and confirmed bookings that haven't ended or been
    // dropped as no-shows (isLiveBooking).
    const allMine = bookings.filter((booking) => booking.userId === ME.id);
    const myHold = allMine.find((booking) => isHoldActive(booking, now));
    // Confirmed, not a no-show, and not over yet (now is before the end).
    const myBookings = allMine.filter((booking) => booking.status === BOOKING_STATUS.CONFIRMED && isLiveBooking(booking, now) && now < booking.end);
 
    // The hour Sam picked, and what each space looks like for it. A space is taken if any
    // booking or running hold overlaps that hour. While Sam has a hold, the free spaces can't be
    // clicked, so he can only hold one at a time.
    const start = atHour(now,hour);
    const end = atHour(now, hour + 1);
    const bays =SPACE_IDS.map((spaceId) => {
        // Any booking or hold on this space that overlaps the chosen hour.
        const overlapping = bookings.filter((booking) => booking.spaceId === spaceId && windowsOverlap(start,end,booking.start,booking.end));
        const booked = overlapping.find((booking) => isLiveBooking(booking,now));
        const held = overlapping.find((booking) => isHoldActive(booking, now));
        // Booked beats held beats free. Sam's own booking is purple, anyone else's is red.
        if (booked) return {spaceId, tone: booked.userId === ME.id ? 'mine' : 'booked', label: booked.userId === ME.id ? 'Your booking': 'Booked', disabled: true};
        if (held) return {spaceId, tone: 'held', label: held.userId === ME.id ? 'Held for you': 'Being Booked', disabled: true};
        // !!myHold is true while Sam has a hold, which locks the free spaces.
        return {spaceId, tone: 'free', label: 'Free', detail: 'Click to book', disabled: !!myHold};
    });
 
    return(
        <>
            <h1>Hi {ME.name}</h1>
             
             {/* Today's bookings, each with an "I'm here" button until he checks in. */}
             {myBookings.length > 0 && (
                <seaction className="card">
                    <h2>Your Bookings today</h2>
                    <ul className="student__list">
                        {myBookings.map((booking) => (
                            <li key={booking.id}>
                                <strong>{booking.spaceId}</strong> {hhmm(booking.start)}-{hhmm(booking.end)}
                                {booking.checkedInAt ? (
                                    <span className="student__done">You&apos;re checked in</span>
                                ):(
                                    <button type="button" onClick={() => run(() => api.checkIn(booking.id))}>I&apos;m here</button>
                                )}
                            </li>
                        ))}
                    </ul>
                </seaction>
             )}
 
             {/* The 3-minute hold, with a live countdown and the confirm button. */}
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
 
             {/* Pick an hour, then click a green space to hold it. */}
             <section className="card">
                <h2>Book a space</h2>
                <label>
                    Today at {' '}
                    <select value={hour} onChange={(event) => setHour(Number(event.target.value))}>
                        {slotStartHours().map((slotHour) => (
                            <option key={slotHour} value={slotHour}>{pad(slotHour)}:00-{pad(slotHour+1)}</option>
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
 
// Time left on the hold as "2:59". Rounds up so it never shows 0:00 while time is left,
// and never goes below zero.
function countdown(msLeft){
    const seconds = Math.max(0, Math.ceil(msLeft / 1000));
    return `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`;
}