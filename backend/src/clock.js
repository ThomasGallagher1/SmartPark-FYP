// clock.js – the demo clock. Real time keeps ticking, but the demo can jump to any time
// (00:10 to book, 09:00 to see the cars). The backend asks this clock for "now" instead of
// calling Date.now() itself.
export function createDemoClock(startMs = Date.now()){
    // How far the demo time is from real time, in milliseconds.
    let offsetMs = startMs - Date.now();
    return{
        // The demo time right now: real time plus the offset, so it keeps ticking.
        now:() => Date.now() + offsetMs,
        // Jump the demo to a new time. Time carries on ticking from there.
        set:(newTimeMs) => {offsetMs = newTimeMs - Date.now();},
    };
}