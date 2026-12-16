import { useId } from 'react';
import './Mochi.css';

export const accessories = {
  bow: 'Berry bow', scarf: 'Mint scarf', chef: 'Chef hat',
  glasses: 'Round glasses', bag: 'Honey bag', winter: 'Snow cap'
};

function Headwear({ item }) {
  switch (item) {
    case 'bow':
      return <g transform="translate(139 58) rotate(19)" fill="#ed7986">
        <path d="M0 0Q-29-31-22 11Q-21 19 0 5Q24 22 23 7Q27-24 0 0" />
        <circle cy="2" r="7" fill="#ffc5b7" />
      </g>;
    case 'glasses':
      return <g fill="none" stroke="#58343a" strokeWidth="4">
        <circle cx="62" cy="86" r="19"/><circle cx="138" cy="86" r="19"/>
        <path d="M81 85Q100 78 119 85M43 84L33 80M157 84L167 80"/>
      </g>;
    case 'chef':
      return <g fill="#fffdf4">
        <path d="M73 61V41C42 30 63 3 82 17C89-2 115 1 119 17C143 4 155 37 127 41V61Q100 56 73 61Z"/>
        <path d="M74 48Q100 43 126 48M91 45L88 36M109 45L112 36" fill="none" stroke="#e6c5ab"/>
      </g>;
    case 'winter':
      return <g fill="#a99bd7">
        <path d="M54 66C55 0 145 0 146 66Z"/>
        <circle cx="100" cy="16" r="12" fill="#fff9df"/>
        <path d="M57 54Q100 39 143 54Q159 61 147 74Q100 60 53 74Q41 61 57 54Z" fill="#d8c6f4"/>
        <path d="M97 26V43M75 34L72 48M124 34L127 48" stroke="#7861a3"/>
      </g>;
    default: return null;
  }
}

// A little mandarin rests between the ears when the crown is free.
export function showMandarin(item) {
  return !['chef','winter','bow'].includes(item);
}

function Mandarin() {
  return <g strokeWidth="3">
    <ellipse cx="100" cy="32" rx="21" ry="17" fill="#ff9a26"/>
    <path d="M82 32Q84 45 103 46Q116 44 119 34Q112 40 103 39Q89 40 82 32" fill="#f87922" stroke="none"/>
    <path d="M87 28Q89 23 94 23" stroke="#ffda7b" fill="none" strokeWidth="4"/>
    <path d="M100 17L97 10M100 16Q103 0 123 7Q117 21 100 16Z" fill="#87b859" stroke="#4e6131"/>
  </g>;
}

function Face({ mood }) {
  const joy = ['happy','excited','celebrate'].includes(mood);
  return <>
    {[-1,1].map(side => <g key={side} transform={'translate(' + (100 + side * 38) + ' 86)'}>
      <ellipse cx={side * 7} cy="15" rx="12" ry="6.5" fill="#ef8c72" stroke="none"/>
      <path d={side < 0 ? 'M-13 16l2-3m4 4l2-3' : 'M3 16l2-3m4 4l2-3'} stroke="#ffd6a9" strokeWidth="2"/>
      {mood === 'sleep' || joy
        ? <path d={joy ? 'M-8 1Q0-11 8 1' : 'M-8 0Q0 7 8 0'} fill="none" strokeWidth="4" />
        : <g className="mochi-eyes" stroke="none">
          <ellipse rx="6.6" ry="7.2" fill="#412622"/>
          <circle cx="-1.8" cy="-2.6" r="2.1" fill="#fff5d6"/>
        </g>}
    </g>)}
    <path d="M68 108Q68 86 86 86H114Q132 86 132 108Q132 126 100 126T68 108Z" fill="#a56342" stroke="none"/>
    <path d="M76 96Q82 88 95 90H109Q118 90 123 96" fill="none" stroke="#bd7651" strokeWidth="4"/>
    <g stroke="#49291f" fill="none">
      <path d="M88 98l4 4m20-4l-4 4" strokeWidth="5"/>
      <path d="M100 106v6"/>
      {joy || mood === 'eat'
        ? <path className="mochi-mouth" d="M90 112Q100 132 110 112Z" fill="#ff9d8f"/>
        : <path d="M88 114Q94 116 100 112Q106 116 112 114"/>}
    </g>
  </>;
}

export default function Mochi({ mood = 'idle', item = '' }) {
  const fur = useId();
  return <svg className="mochi" data-mood={mood} data-item={item} aria-hidden="true"
    width="200" height="200" viewBox="0 0 200 200" stroke="#593220" strokeWidth="3.3" strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <radialGradient id={fur} cx=".42" cy=".32" r=".7">
        <stop stopColor="#ffdb98"/><stop offset=".68" stopColor="#e4a157"/><stop offset="1" stopColor="#bc703e"/>
      </radialGradient>
    </defs>
    <ellipse cx="100" cy="184" rx="60" ry="10" fill="#694326" opacity=".23" stroke="none"/>
    <g className="mochi-hop" fill={'url(#' + fur + ')'}>
      <path d="M46 141Q52 105 100 109Q148 105 154 141Q171 188 100 188T46 141Z"/>
      <ellipse cx="100" cy="157" rx="35" ry="27" fill="#f5c886" stroke="none"/>
      {[-1,1].map(side => <g key={side} transform={'translate('+(100+side*35)+' 181)'}>
        <ellipse rx="18" ry="10" fill="#98603e"/>
        <path d="M-5 5v4M5 5v4" strokeWidth="2.6"/>
      </g>)}
      {item === 'bag' && <g fill="#f1b350"><path d="M69 133L128 165" strokeWidth="8"/>
        <rect x="113" y="148" width="38" height="31" rx="8"/><path d="M114 154Q130 172 150 154"/><circle cx="132" cy="163" r="4" fill="#fff4ce"/></g>}
      {[-1,1].map(side => <g key={side} className={side === 1 ? 'mochi-paw' : ''}>
        <g transform={'translate('+(100+side*40)+' 148) rotate('+(-side*19)+')'}>
          <ellipse rx="13" ry="20" fill="#d28b4d"/>
          <path d="M-10 13Q0 9 10 13Q0 25-10 13" fill="#98603e" stroke="none"/>
          <path d="M-4 15v4M4 15v4" strokeWidth="2.3"/>
        </g>
      </g>)}
      {item === 'scarf' && <g fill="#83c8ad"><rect x="67" y="132" width="19" height="39" rx="6" transform="rotate(16 76 136)"/>
        <rect x="47" y="115" width="106" height="30" rx="15"/><path d="M72 137H110" stroke="#cff1cf"/></g>}
      <g className="mochi-head">
        {[-1,1].map(side => <g key={side} transform={'translate('+(100+side*45)+' 53) rotate('+(-side*27)+')'}>
          <ellipse rx="14" ry="17" fill="#ac653b"/><ellipse rx="8" ry="10" fill="#663722" stroke="none"/>
        </g>)}
        <path d="M31 98C31 58 61 43 100 43S169 58 169 98C169 124 144 133 100 133S31 124 31 98Z"/>
        <path d="M74 60l4-4m4 5l3-4" stroke="#ffe1a4" strokeWidth="4"/>
        <Face mood={mood}/><Headwear item={item}/>
        {showMandarin(item) && <Mandarin/>}
      </g>
      {mood === 'eat' && <g className="mochi-bowl">
        <ellipse cx="100" cy="138" rx="22" ry="12" fill="#fffdf3"/>
        <path d="M73 138H127Q122 162 100 162T73 138" fill="#89cdb5"/>
        <path d="M85 144H115" stroke="#ffedc7"/>
      </g>}
    </g>
    {mood === 'sleep' && <path d="M163 75h10l-10 11h10m1-34h15l-15 15h15" fill="none" stroke="#614773" strokeWidth="4"/>}
    {['happy','excited','celebrate'].includes(mood) &&
      <path className="mochi-heart" d="M175 52C154 39 163 24 175 34C188 24 196 39 175 52Z" fill="#ff7b85" stroke="#a74646"/>}
  </svg>;
}
