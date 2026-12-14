import { useState } from 'react';
import { useLiveMap } from './useLiveMap.js';
import AdminScreen from './admin/AdminScreen.jsx';
import StudentScreen from './student/StudentScreen.jsx';
import './App.css';

// Turns a time in milliseconds into "09:05" (Irish format, 24-hour).
const clockText = (timeMs) => new Date(timeMs).toLocaleTimeString('en-IE', {hour: '2-digit', minute: '2-digit'});

// The whole website: a top bar to switch between the student and admin screens and show the
// demo time, then the chosen screen. Both screens get the same live data from the stream.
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
        {/* Only after the first snapshot, so it doesn't show while the page is still loading. */}
        {!connected && live && '(reconnecting)'}
      </span>
    </header>

    {/* Nothing to show until the first snapshot arrives. */}
    <main className='page'>
      {!live && <p>Connecting to Backend...</p>}
      {live && screen === 'admin' && <AdminScreen live={live}/>}
      {live && screen === 'student' && <StudentScreen live={live} />}
    </main>
  </>
  );
}