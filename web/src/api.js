async function request(method, path, body) {
    const res = await fetch(path, {
        method,
        headers: body ? {'Content-Type': 'application/json'} : undefined,
        body: body ? JSON.stringify(body) : undefined,  
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
}

export const ME = {id: 'u1', name: 'Sam', plate: 'DEMO456'};

export const api = {
    hold: (spaceId, start, end, userId = ME.id) => request('POST', '/api/bookings/hold', {userId, spaceId, start, end}),
    confirm: (bookingId) => request('POST', `/api/bookings/${bookingId}/confirm`),
    checkIn: (bookingId) => request('POST', `/api/bookings/${bookingId}/checkin`),
    setClock: (at) => request('POST', '/api/demo/clock', {at}),
    setFault: (spaceId, faulty) => request('POST', '/api/demo/fault', {spaceId, faulty}),
};
