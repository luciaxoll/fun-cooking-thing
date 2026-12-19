import { useId } from 'react';
import './Mochi.css';

import { layers } from '../lib/outfit.mjs';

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
    case 'hearts':
      return <g stroke="#773753" fill="#923952" strokeWidth="4">
        <path d="M81 85Q100 78 119 85" fill="none"/>
        {[62,138].map(x=><g key={x} transform={'translate('+x+' 86)'}>
          <path d="M0 17C-42-8-12-28 0-11C12-28 42-8 0 17Z" stroke="#fa8198"/>
          <path d="M-13-6l5-4" stroke="#ffd6dc"/>
        </g>)}
      </g>;
    case 'mask': return <g fill="#686093">
      <path d="M33 82Q34 61 70 67Q100 73 130 67Q166 61 167 82L159 100Q150 117 123 98Q100 80 77 98Q50 117 41 100Z"/>
      <path d="M63 75Q53 93 75 91Q50 108 51 84Z" fill="#ffe79a" stroke="none"/>
      <path d="M138 74l4 8 9 1-7 6 2 9-8-5-9 5 2-9-7-6 10-1Z" fill="#ffe79a" stroke="none"/>
    </g>;
    case 'strawberry': return <g fill="#ed6264">
      <path d="M51 59Q57 8 100 12Q143 8 149 59Q100 41 51 59Z"/>
      <path d="M100 14L82 6L87 17L72 24L97 22L105 31L111 20L128 22L115 12L120 4Z" fill="#7baf52"/>
      {[69,84,100,117,131].map((x,i)=><ellipse key={x} cx={x} cy={i%2?31:41} rx="2.5" ry="4" stroke="none" fill="#ffefa5"/>)}
    </g>;
    case 'mushroom': return <g fill="#d85039">
      <path d="M38 53Q99-41 162 53Q171 72 100 65Q29 72 38 53Z"/>
      <path d="M40 57Q100 38 160 57Q136 73 100 65Q64 73 40 57Z" fill="#ffd6a2"/>
      {[[67,38],[99,21],[130,36]].map(([x,y])=><circle key={x} cx={x} cy={y} r="9" stroke="none" fill="#fff1cc"/>)}
    </g>;
    case 'flowers': return <g>
      <path d="M42 60Q100 24 158 60" stroke="#598555" strokeWidth="11" fill="none"/>
      {[48,74,100,126,152].map((x,i)=><g key={x} transform={'translate('+x+' '+(37+Math.abs(2-i)*8)+')'} strokeWidth="1.3">
        {[0,72,144,216,288].map(a=><ellipse key={a} transform={'rotate('+a+')'} cy="-8" rx="6" ry="7" fill={i%2?'#ff9390':'#fff7da'}/>)}
        <circle r="6" fill="#f4ac29"/>
      </g>)}
    </g>;
    case 'beret': return <g fill="#9b4057" transform="rotate(-12 100 42)">
      <rect x="64" y="37" width="76" height="17" rx="6"/>
      <path d="M50 38Q58 10 112 13Q174 13 144 45Q105 33 58 47Z"/>
      <path d="M103 13l5-9" strokeWidth="6"/>
      <ellipse cx="75" cy="29" rx="10" ry="4" fill="#e28a87" stroke="none"/>
    </g>;
    case 'golden':
    case 'chef':
      return <g fill={item==='golden'?'#ffca43':'#fffdf4'}>
        <path d="M73 61V41C42 30 63 3 82 17C89-2 115 1 119 17C143 4 155 37 127 41V61Q100 56 73 61Z"/>
        <path d="M74 48Q100 43 126 48M91 45L88 36M109 45L112 36" fill="none" stroke={item==='golden'?'#ae6711':'#e6c5ab'}/>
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
  return !layers(item)[0];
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
  const [hat,eyes,neck,body]=layers(item);
  return <svg className="mochi" data-mood={mood} data-item={Array.isArray(item)?item.join(' '):item} aria-hidden="true"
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
      {['apron','raincoat','sweater'].includes(body) && <g fill={{apron:'#fef3cf',raincoat:'#ffd339',sweater:'#90b5d8'}[body]}>
        <path d="M69 120H131L148 175Q100 190 52 175Z"/>
        {body==='apron' && <path d="M82 149H118V162Q100 180 82 162Z" fill="#f39a88"/>}
        {body==='sweater' && <path d="M68 155l8 8 8-8 8 8 8-8 8 8 8-8 8 8 8-8" stroke="#fffce4" strokeWidth="5" fill="none"/>}
        {body==='raincoat' && <><path d="M100 135V180"/><circle cx="110" cy="151" r="3"/><circle cx="110" cy="165" r="3"/></>}
      </g>}
      {body === 'bag' && <g fill="#f1b350"><path d="M69 133L128 165" strokeWidth="8"/>
        <rect x="113" y="148" width="38" height="31" rx="8"/><path d="M114 154Q130 172 150 154"/><circle cx="132" cy="163" r="4" fill="#fff4ce"/></g>}
      {[-1,1].map(side => <g key={side} className={side === 1 ? 'mochi-paw' : ''}>
        <g transform={'translate('+(100+side*40)+' 148) rotate('+(-side*19)+')'}>
          <ellipse rx="13" ry="20" fill="#d28b4d"/>
          <path d="M-10 13Q0 9 10 13Q0 25-10 13" fill="#98603e" stroke="none"/>
          <path d="M-4 15v4M4 15v4" strokeWidth="2.3"/>
        </g>
      </g>)}
      {neck==='bandana' && <g fill="#e56552">
        <path d="M50 120H150L99 160Z"/><path d="M74 136L99 152L126 135" fill="none" stroke="#fff7d6"/>
      </g>}
      {neck==='bowtie' && <g transform="translate(100 139)" fill="#773457">
        <path d="M0 0Q-37-23-29 10Q-25 17 0 4Q25 17 29 10Q37-23 0 0Z"/><circle r="7" fill="#ce6985"/>
      </g>}
      {neck === 'scarf' && <g fill="#83c8ad"><rect x="67" y="132" width="19" height="39" rx="6" transform="rotate(16 76 136)"/>
        <rect x="47" y="115" width="106" height="30" rx="15"/><path d="M72 137H110" stroke="#cff1cf"/></g>}
      <g className="mochi-head">
        {[-1,1].map(side => <g key={side} transform={'translate('+(100+side*45)+' 53) rotate('+(-side*27)+')'}>
          <ellipse rx="14" ry="17" fill="#ac653b"/><ellipse rx="8" ry="10" fill="#663722" stroke="none"/>
        </g>)}
        <path d="M31 98C31 58 61 43 100 43S169 58 169 98C169 124 144 133 100 133S31 124 31 98Z"/>
        <path d="M74 60l4-4m4 5l3-4" stroke="#ffe1a4" strokeWidth="4"/>
        <Face mood={mood}/><Headwear item={hat}/><Headwear item={eyes}/>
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
