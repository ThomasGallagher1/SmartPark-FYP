import { useState } from 'react';
import { useLiveMap } from './useLiveMap.js';
import CarParkMap from './components/CarParkMap.jsx';
import './App.css';

const clockText = (ms) => new Date(ms).toLocaleTimeString('en-IE', {hour: '2-digit', minute: '2-digit'});

export default function App() {
  const [screen, setScreen] = useState('admin');
  const{live, connected} = useLiveMap();

  return (
  <>
    <header className="topbar">
      <strong className="topbar__name">Smart Park</strong>
      <nav className="topbar__switch">
        <button type="button" aria-pressed={screen === 'student'} onClick={() => setScreen('student')}>Student</button>
        <button type="button" aria-pressed={screen === 'admin'} onClick={() => setScreen('admin')}>Admin</button>
      </nav>
      <span className="topbar__clock">
        {live ? `Demo time ${clockText(live.now)}` : 'Connecting...'}
        {!connected && live && '(reconnecting)'}
      </span>
    </header>

    <main className='page'>
      {live && (
        <CarParkMap
          bays={live.spaces.map((s) => ({
            spaceId: s.spaceId,
            tone: s.state,
            label: s.state,
            pulse: s.state === 'unauthorized',
            fault: s.state === 'fault',
            countdown: s.minutesToLeave != null ? `${s.minutesToLeave} min to leave` : null,
            disabled: true,
          }))}
          />
      )}
    </main>
  </>
  );
}