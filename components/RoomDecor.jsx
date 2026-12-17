// Draw at room coordinates so each layer also fits the shop preview.
function Stove() {
  return <g transform="translate(554 223)" stroke="#773e25" strokeWidth="2.4" strokeLinejoin="round">
    <ellipse cx="56" cy="104" rx="60" ry="8" fill="#85411e" opacity=".25" stroke="none"/>
    <rect x="6" y="23" width="97" height="80" rx="8" fill="#c8804e"/>
    <rect x="4" y="21" width="92" height="80" rx="8" fill="#ffe3a1"/>
    <rect x="15" y="45" width="70" height="47" rx="7" fill="#a86839"/>
    <rect x="21" y="56" width="58" height="30" rx="5" fill="#68402c"/>
    <path d="M30 50H70" stroke="#ffe6a9" strokeWidth="4" strokeLinecap="round"/>
    <path d="M31 80q3-21 18-6q14-18 21 6Z" fill="#ffb14c" stroke="#f69135"/>
    <rect y="17" width="108" height="10" rx="4" fill="#ac673a"/>
    {[21,41,61,81].map(x=><circle key={x} cx={x} cy="36" r="5" fill="#b7c786"/>)}
    <path d="M18-11h72v9H18z" fill="#663926"/>
    <rect x="27" y="-15" width="54" height="31" rx="10" fill="#de6547"/>
    <path d="M20-14q33-19 67 0Z" fill="#ff9271"/>
    <circle cx="54" cy="-25" r="5" fill="#734423"/>
    <path d="M33-7v9q0 7 9 7" fill="none" stroke="#ffb88a" strokeWidth="4" strokeLinecap="round"/>
    <path d="M39-31q-12-9-3-17t-1-17M65-31q-11-9-1-17" stroke="#fff8da" strokeWidth="5" fill="none" strokeLinecap="round"/>
  </g>;
}

function FlowerBox() {
  return <g stroke="#794729" strokeWidth="2">
    {Array.from({length:9},(_,i)=><g key={i} transform={'translate('+(14+i*18)+' '+(i%2?0:13)+')'}>
      <path d="M0 40V0Q-20 4 0 24Q22 2 0 12" fill="#87ac50" stroke="#51713a"/>
      <g fill={['#fff5c4','#ff9384','#d8bdf0'][i%3]} stroke="#be714b" strokeWidth="1">
        {[0,72,144,216,288].map(angle=><ellipse key={angle} transform={'rotate('+angle+')'} cy="-7" rx="5" ry="7"/>)}
      </g>
      <circle r="5" fill="#f9b942"/>
    </g>)}
    <path d="M3 31H168L161 68H10Z" fill="#bd6936"/>
    <rect y="30" width="172" height="10" rx="3" fill="#eaa45f"/>
    <path d="M42 40V68M86 40V68M130 40V68" stroke="#99502a"/>
  </g>;
}

export default function RoomDecor({ stage }) {
  if (stage<3) return null;
  return <svg viewBox="0 0 800 560" preserveAspectRatio="none" aria-hidden="true" className="room-decor">
    <path d="M10 0Q395 142 790 0" stroke="#724425" strokeWidth="4" fill="none"/>
    {Array.from({length:13},(_,i)=>{
      const x=52+i*58, y=71*(1-((x-400)/390)**2);
      return <g key={i} transform={'translate('+x+' '+y+') rotate('+(6-i)*3+')'}>
        <path d="M-19 0H19L0 34Z" fill={['#df7760','#f3c45b','#92b276','#c6a4ce'][i%4]} stroke="#814829" strokeWidth="2"/>
        <circle cy="11" r="4" fill="#fffbe3"/>
      </g>;
    })}
    {stage>=4 && <Stove/>}
    {stage>=5 && <>
      <g transform="translate(-12 501)"><FlowerBox/></g>
      <g transform="translate(640 501)"><FlowerBox/></g>
    </>}
  </svg>;
}
