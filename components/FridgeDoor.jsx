import './FridgeDoor.css';

export default function FridgeDoor({ children, hidden }) {
  return <section className="icebox" id="journal" aria-labelledby="journal-heading">
    <div className="freezer">
      <span className="chrome-handle" aria-hidden="true" />
      <h2 id="journal-heading"><span aria-hidden="true">✦</span> {hidden ? 'Hidden magnets' : 'Fridge'}</h2>
    </div>
    <div className="fridge-door">
      <span className="chrome-handle" aria-hidden="true" />
      <svg aria-hidden="true" className="cherry-magnet" width="63" height="60" viewBox="0 0 90 85">
        <path fill="none" stroke="#375f47" strokeWidth="5" strokeLinecap="round" d="M21 60Q50 39 48 12Q51 32 68 49"/>
        <path fill="#52825a" d="M49 14Q22 -6 9 23Q34 32 49 14"/>
        <path fill="none" stroke="#95ba78" strokeWidth="2" d="M18 21L44 14"/>
        {[ [22,61], [67,52] ].map(([x,y]) => <g key={x} transform={`translate(${x} ${y})`}>
          <circle r="18" fill="#a83232" cy="2"/><circle r="18" fill="#de5145"/>
          <ellipse rx="4" ry="6" fill="#ffcdaf" cx="-8" cy="-4" transform="rotate(30)"/>
        </g>)}
      </svg>
      {children}
    </div>
  </section>;
}
