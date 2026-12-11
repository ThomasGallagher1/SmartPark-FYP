import { useEffect, useState } from "react";

export function useLiveMap(){
    const[live, setLive] = useState(null);
    const [connected, setConnected] = useState(false);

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