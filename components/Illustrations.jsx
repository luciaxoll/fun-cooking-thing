// All icons share a walnut outline and the same pastel enamel palette.
export function KitchenIcon({kind}) {
  return <svg aria-hidden="true" width="34" height="34" viewBox="0 0 40 40" fill="#fff6dd"
    stroke="#593e30" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {kind==='pet' && <>
      <circle cx="10" cy="11" r="4" fill="#b67a51"/><circle cx="30" cy="11" r="4" fill="#b67a51"/>
      <path d="M5 25Q6 9 20 9T35 25Q37 35 20 35T5 25" fill="#dda06a"/>
      <ellipse cx="20" cy="26" rx="8" ry="6" fill="#f8d69f" stroke="none"/>
      <path d="M10 21h3m14 0h3m-12 3h4m-2 0v3m-2 1 2-1 2 1"/>
      <circle cx="20" cy="8" r="5" fill="#ffaf46"/><path fill="#79b78d" d="M20 5q0-5 8-4-2 5-8 4Z"/>
    </>}
    {kind==='fridge' && <>
      <rect x="8" y="4" width="24" height="32" rx="5" fill="#acd9c2"/>
      <path d="M8 16h24M12 11h6m-6 10v6m0 9v2m16-2v2"/>
      <path d="m20 20 8 2-2 9-8-2Z"/><circle fill="#ef9383" cx="24" cy="21" r="2.5"/>
    </>}
    {kind==='cook' && <>
      <path d="M22 24 34 10q3-3 5 1l-12 16Z" fill="#df9d66"/>
      <circle cx="16" cy="23" r="13" fill="#99a3af"/>
      <path d="M9 24q-2-7 5-8 9-5 11 5 2 6-6 8-7 4-10-5Z" fill="#fffbeb" stroke="none"/>
      <circle cx="17" cy="22" r="4" fill="#ffc448" stroke="#d68d32"/>
      <path d="M9 2v7M5.5 5.5h7"/>
    </>}
    {kind==='shop' && <>
      <path d="M6 14h28v21H6Z" fill="#ffdfaf"/><path d="M11 35V22h8v13m4-13h7v7h-7Z" fill="#b9d7c3"/>
      <path d="M8 5h24l5 9q-1 8-9 2-4 5-8 0-5 5-9 0-7 6-8-2Z" fill="#f6a19b"/>
      <path d="m14 6-3 8q3 6 8 1l1-9M26 6l2 9q4 5 8 0l-5-9" fill="#fff8de" stroke="none"/>
    </>}
  </svg>;
}

export function DishArt({kind}) {
  const salad=kind==='salad', oats=kind==='oats', pot=!['tomato','oats','salad'].includes(kind);
  return <svg className="dish-art" aria-hidden="true" width="84" height="78" viewBox="0 0 100 90">
    <rect width="100" height="90" rx="21" fill={salad?'#dcebd6':oats?'#ebe2f5':pot?'#f6e6b9':'#f9dfcb'}/>
    <ellipse cx="51" cy="72" rx="34" ry="6" fill="#845f411e"/>
    <g stroke="#745038" strokeWidth="2.4" strokeLinejoin="round">
      {pot ? <>
        <path fill="#d56d56" d="M20 39H8v8h12q0 24 15 24h30q15 0 15-24h12v-8Z"/>
        <path d="M18 39q0-15 32-15t32 15Z" fill="#f59b73"/>
        <rect x="43" y="18" width="14" height="7" rx="3" fill="#905233"/>
        <path d="M33 50q0 11 8 12M30 21q-7-5 0-11m35 9q-5-6 0-10" fill="none" stroke="#fff9ea" strokeWidth="4" strokeLinecap="round"/>
      </> : <>
        <path d="M11 41Q18 74 50 74T89 41Z" fill={oats?'#b4a8d3':'#86bdb7'}/>
        <ellipse cx="50" cy="40" rx="39" ry="22" fill="#fff9e5"/>
        <ellipse cx="50" cy="40" rx="32" ry="16" fill={salad?'#739958':oats?'#d49d66':'#ffc54d'} stroke="none"/>
        {[[30,38,-30],[51,30,20],[66,42,-35],[44,47,25]].map(([x,y,r])=>
          <g key={x} transform={'translate('+x+' '+y+') rotate('+r+')'}>
            <ellipse rx="12" ry="8" fill={salad?'#cdf19c':oats?'#ffe6a1':'#ed6753'} stroke={salad?'#3b7f59':oats?'#cc8541':'#b94d32'}/>
            <path d="M-6 0Q0 5 6 0" stroke={oats?'#cd9955':'#fff3ba'} fill="none"/>
          </g>)}
        {[[26,45],[54,40],[60,26],[70,48],[39,30]].map(([x,y])=><path key={x} d={'M'+x+' '+y+'l4 -3'} stroke={oats?'#92532a':salad?'#fff2bd':'#478351'} strokeWidth="3.4" strokeLinecap="round"/>)}
      </>}
    </g>
  </svg>;
}
