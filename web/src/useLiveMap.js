import { useEffect, useState } from "react";
 
// useLiveMap.js – a React hook that keeps the map live. It opens the backend's stream
// (/api/stream) and stores each new snapshot {now, spaces, bookings} as it arrives, once a second.
// connected is false when the stream drops; the browser reconnects by itself.
export function useLiveMap(){
    const[live, setLive] = useState(null);
    const [connected, setConnected] = useState(false);
 
    // Open the stream once, when the page loads ([] = don't re-run). Close it when the page goes away.
    useEffect(() => {
        const source = new EventSource('/api/stream');
        source.onmessage = (event) => {
            setLive(JSON.parse(event.data));
            setConnected(true);
        };
        source.onerror = () => setConnected(false);
        return () => source.close();
    }, []);
 
    return {live, connected};
}