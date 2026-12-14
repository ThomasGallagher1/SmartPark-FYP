// api.js – every call the website makes to change something on the backend.
// (The map itself arrives through the live stream in useLiveMap.js, not from here.)

// Sends one request to the backend and gives back its JSON answer. If the backend says no
// (e.g. 409 space taken), it throws an Error with the backend's message so the screen can show it.
// The paths start with /api, which Vite passes on to the backend (see vite.config.js).
async function request(method, path, body) {
    const response = await fetch(path, {
        method,
        // Only say "this is JSON" when there is a body to send.
        headers: body ? {'Content-Type': 'application/json'} : undefined,
        body: body ? JSON.stringify(body) : undefined,  
    });
    const data = await response.json();
    // response.ok is true for 200-299. Otherwise use the backend's message, or a general one with the code.
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
    return data;
}

// The student using the demo. There's no login until Supabase in January, so it's always Sam.
export const ME = {id: 'u1', name: 'Sam', plate: 'DEMO456'};

// One function per backend route, so the screens never build URLs themselves.
export const api = {
    hold: (spaceId, start, end, userId = ME.id) => request('POST', '/api/bookings/hold', {userId, spaceId, start, end}),
    confirm: (bookingId) => request('POST', `/api/bookings/${bookingId}/confirm`),
    checkIn: (bookingId) => request('POST', `/api/bookings/${bookingId}/checkin`),
    // Demo controls only.
    setClock: (at) => request('POST', '/api/demo/clock', {at}),
    setFault: (spaceId, faulty) => request('POST', '/api/demo/fault', {spaceId, faulty}),
};