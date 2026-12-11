import './CarParkMap.css';

export default function CarParkMap({bays, onSelect}){
    return(
        <figure className="carpark" aria-label="Car park map">
            <div className="carpark__kerb">Footpath</div>
            <div  className="carpark__bays">
                {bays.map((bay) => (
                    <button
                        key={bay.spaceId}
                        type="button"
                        className={`bay bay--${bay.tone} ${bay.pulse ? 'bay--pulse': ''}`}
                        onClick={() => onSelect && onSelect(bay.spaceId)}
                        disabled={bay.disabled}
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
            <div className="carpark__lane">
                <span>➜</span>
                <span className="carpark__dash" />
                <span>➜</span>
            </div>
        </figure>
    );
}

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