import { useId } from 'react';
import './Mochi.css';

export const accessories = {
  bow: 'Berry bow', scarf: 'Mint scarf', chef: 'Chef hat',
  glasses: 'Round glasses', bag: 'Honey bag', winter: 'Snow cap'
};

function Headwear({ item }) {
  switch (item) {
    case 'bow':
      return <g transform="translate(136 62) rotate(19)" fill="#ed7986">
        <path d="M0 0Q-29-31-22 11Q-21 19 0 5Q24 22 23 7Q27-24 0 0" />
        <circle cy="2" r="7" fill="#ffc5b7" />
      </g>;
    case 'glasses':
      return <g fill="none" stroke="#714344" strokeWidth="4">
        <circle cx="72" cy="104" r="22"/><circle cx="128" cy="104" r="22"/>
        <path d="M94 103Q100 99 106 103M50 99L38 95M150 99L162 95"/>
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

function Face({ mood }) {
  const joy = ['happy','excited','celebrate'].includes(mood);
  return <>
    {[-1,1].map(side => <g key={side} transform={'translate(' + (100 + side * 28) + ' 103)'}>
      <ellipse cx={side * 12} cy="13" rx="13" ry="7" fill="#ffadab" stroke="none"/>
      <path d={side < 0 ? 'M-19 13l2-3m4 4l2-3' : 'M8 13l2-3m4 4l2-3'} stroke="#fff0d7" strokeWidth="2"/>
      {mood === 'sleep' || joy
        ? <path d={joy ? 'M-8 1Q0-12 8 1' : 'M-8 0Q0 7 8 0'} fill="none" strokeWidth="4" />
        : <g className="mochi-eyes" stroke="none">
          <ellipse rx="7.7" ry="10.5" fill="#503136"/><ellipse cy="5" rx="5.4" ry="3.8" fill="#925747"/>
          <circle cx="-2" cy="-4" r="3.1" fill="white"/><circle cx="3" cy="3" r="1.5" fill="#ffe4b8"/>
        </g>}
    </g>)}
    <ellipse cx="100" cy="115" rx="19" ry="13" stroke="none" fill="#fff9ed"/>
    {joy || mood === 'eat' ? <path className="mochi-mouth" d="M91 113Q100 136 109 113Z" fill="#ed8185"/> :
      <path d="M89 113Q94 120 100 112Q106 120 111 113" fill="none"/>}
    <path d="M96 107Q100 105 104 107Q100 114 96 107" fill="#b66360"/>
  </>;
}

export default function Mochi({ mood = 'idle', item = '' }) {
  const fur = useId();
  return <svg className="mochi" data-mood={mood} data-item={item} aria-hidden="true"
    width="200" height="200" viewBox="0 0 200 200" stroke="#673d35" strokeWidth="3.3" strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <radialGradient id={fur} cx=".42" cy=".32" r=".7">
        <stop stopColor="#fff9eb"/><stop offset=".68" stopColor="#ffdfcc"/><stop offset="1" stopColor="#efa695"/>
      </radialGradient>
    </defs>
    <ellipse cx="100" cy="184" rx="60" ry="10" fill="#694326" opacity=".23" stroke="none"/>
    <g className="mochi-hop" fill={'url(#' + fur + ')'}>
      <circle cx="143" cy="160" r="16" />
      <ellipse cx="100" cy="148" rx="44" ry="38"/>
      <ellipse cx="100" cy="160" rx="27" ry="22" fill="#fff7e9" stroke="none"/>
      <ellipse cx="72" cy="180" rx="20" ry="12"/><ellipse cx="128" cy="180" rx="20" ry="12"/>
      {item === 'bag' && <g fill="#f1b350"><path d="M69 133L128 165" strokeWidth="8"/>
        <rect x="113" y="148" width="38" height="31" rx="8"/><path d="M114 154Q130 172 150 154"/><circle cx="132" cy="163" r="4" fill="#fff4ce"/></g>}
      {[-1,1].map(side => <g key={side} className={side === 1 ? 'mochi-paw' : ''}>
        <ellipse cx={100+side*38} cy="148" rx="13" ry="19" transform={'rotate('+(-side*28)+' '+(100+side*38)+' 148)'}/>
      </g>)}
      {item === 'scarf' && <g fill="#83c8ad"><rect x="67" y="132" width="19" height="39" rx="6" transform="rotate(16 76 136)"/>
        <rect x="56" y="119" width="88" height="26" rx="13"/><path d="M72 137H110" stroke="#cff1cf"/></g>}
      <g className="mochi-head">
        {[-1,1].map(side => <g key={side} transform={'translate('+(100+side*30)+' 49) rotate('+(side*17)+')'}>
          <ellipse rx="19" ry="42" /><ellipse rx="9.8" ry="29" fill="#f59c9f" stroke="none"/>
        </g>)}
        <path d="M36 99C36 64 65 48 100 48S164 64 164 99C164 128 135 138 100 138S36 128 36 99Z"/>
        <Face mood={mood}/><Headwear item={item}/>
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
