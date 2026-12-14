import './CarParkMap.css';
 
// CarParkMap.jsx – draws the four spaces between the footpath and the driving lane. Both screens use it.
// It only draws: each screen decides what every bay says and its colour (tone), then passes them in.
// onSelect is called with the space ID when a bay is clicked (the student screen uses it to book).
export default function CarParkMap({bays, onSelect}){
    return(
        <figure className="carpark" aria-label="Car park map">
            <div className="carpark__kerb">Footpath</div>
            <div  className="carpark__bays">
                {/* One button per space. bay--<tone> picks the colour; bay--pulse makes it flash. */}
                {bays.map((bay) => (
                    <button
                        key={bay.spaceId}
                        type="button"
                        className={`bay bay--${bay.tone} ${bay.pulse ? 'bay--pulse': ''}`}
                        // The admin screen passes no onSelect, so clicking there does nothing.
                        onClick={() => onSelect && onSelect(bay.spaceId)}
                        disabled={bay.disabled}
                        // What a screen reader says, as one sentence.
                        aria-label={`Space ${bay.spaceId}, ${bay.label}. ${bay.countdown || ''} ${bay.detail || ''}`}
                    >
                        <span className="bay__status">{bay.label}</span>
                        {bay.fault && <FaultX />}
                        {bay.countdown && <span className="bay__countdown">{bay.countdown}</span>}
                        <span className="bay__number">{bay.spaceId}</span>
                        {bay.detail && <span className="bay__detail">{bay.detail}</span>}
                    </button>
                ))}
            </div>
            {/* The driving lane: arrows with a dashed line between them. */}
            <div className="carpark__lane">
                <span>➜</span>
                <span className="carpark__dash" />
                <span>➜</span>
            </div>
        </figure>
    );
}
 
// The big red X drawn on a space with a camera fault: a dark-red X with a thinner red X on top,
// so it shows up on the grey. The numbers are positions on a 100 × 100 grid.
function FaultX() {
    return (
        <svg className="bay__fault" viewBox=" 0 0 100 100" aria-hidden="true">
            <line x1="18" y1="18" x2="82" y2="82" stroke="var(--state-unauthorized-dark)" strokeWidth="22" />
            <line x1="82" y1="18" x2="18" y2="82" stroke="var(--state-unauthorized-dark)" strokeWidth="22" />
            <line x1="18" y1="18" x2="82" y2="82" stroke="var(--state-unauthorized)" strokeWidth="14" />
            <line x1="82" y1="18" x2="18" y2="82" stroke="var(--state-unauthorized)" strokeWidth="14" />
        </svg>
    );
}