'use client';

import { useEffect, useState } from 'react';
import { daylight } from '../lib/home-life.mjs';

const key='little-kitchen:light';
const modes={auto:'Automatic',day:'Daylight',sunset:'Sunset',night:'Night'};

// Render a stable first frame on the server and during hydration.
export function useLight(override) {
  const [mode,setMode]=useState('auto');
  const [time,setTime]=useState('day');
  useEffect(()=>{
    if(override) return;
    const sync=()=>{
      setTime(daylight(new Date().getHours()));
      try {
        const value=localStorage.getItem(key);
        setMode(Object.hasOwn(modes,value)?value:'auto');
      } catch { /* Private windows can still use the in-memory setting. */ }
    };
    sync();
    const tick=setInterval(()=>setTime(daylight(new Date().getHours())),60000);
    window.addEventListener('storage',sync);
    window.addEventListener('kitchen-light',sync);
    return ()=>{
      clearInterval(tick);
      window.removeEventListener('storage',sync);
      window.removeEventListener('kitchen-light',sync);
    };
  },[override]);
  function choose(value) {
    setMode(value);
    try {
      localStorage.setItem(key,value);
      window.dispatchEvent(new Event('kitchen-light'));
    } catch { /* Storage is optional. */ }
  }
  return {light:mode==='auto'?time:mode, mode, choose};
}

export function LightPicker({mode,choose}) {
  return <label className="light-picker">Room light
    <select value={mode} onChange={e=>choose(e.target.value)}>
      {Object.entries(modes).map(([value,label])=><option value={value} key={value}>{label}</option>)}
    </select>
  </label>;
}

export function ActivityArt({id}) {
  if(!id || id==='rest') return null;
  return <svg aria-hidden="true" className={'activity-art art-'+id} viewBox="0 0 200 200"
    stroke="#693d24" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" fill="#fff3ce">
    {id==='read' && <g>
      <path d="M54 138L100 149L146 138V173L100 185L54 173Z" fill="#678658"/>
      <path d="M59 132Q85 131 100 143Q115 131 141 132V166Q117 166 100 178Q83 166 59 166Z"/>
      <path d="M100 143V178M68 143L89 149M68 152L84 157M111 148L132 142M111 157L125 153" stroke="#bb8358"/>
    </g>}
    {id==='tea' && <g>
      <circle cx="127" cy="150" r="11"/><path d="M75 140H125Q122 171 100 171T75 140Z" fill="#8cccb9"/>
      <ellipse cx="100" cy="140" rx="25" ry="6" fill="#aa5f2d"/>
      <path className="steam" d="M83 130q-12-9 0-17t0-16" stroke="#fff9dc" strokeWidth="5" fill="none"/>
    </g>}
    {id==='water' && <g>
      <circle cx="72" cy="147" r="16" stroke="#527874" strokeWidth="6" fill="none"/>
      <path d="M75 132H121L119 147L150 126L158 135L124 167H74Z" fill="#77b2b1"/>
      <path className="droplets" d="M159 144l3 7m5-12 5 8m-4 10 3 7" strokeWidth="5" stroke="#65b9ec"/>
    </g>}
    {id==='cook' && <g>
      <path className="whisk" d="M94 154L130 113" strokeWidth="7"/>
      <path d="M64 144H136Q127 181 100 181T64 144Z" fill="#eb7562"/>
      <path d="M75 153H125" stroke="#ffe9ad" strokeWidth="5"/>
    </g>}
    {id==='music' && <g className="notes" fill="#8e527c">
      <path d="M164 63V26L192 18V50H187V30L169 36V63Z"/><ellipse cx="158" cy="63" rx="11" ry="7"/><ellipse cx="182" cy="51" rx="10" ry="7"/>
    </g>}
    {id==='fish' && <g className="notes" fill="#bef3f8" stroke="#5586a2">
      <circle cx="24" cy="86" r="8"/><circle cx="13" cy="63" r="5"/><circle cx="31" cy="48" r="10"/>
    </g>}
    {id==='garden' && <g>
      <path d="M97 174L115 127Q145 135 105 150" fill="#769c47"/>
      {[0,72,144,216,288].map(a=><ellipse key={a} transform={'rotate('+a+' 115 125)'} cx="115" cy="112" rx="8" ry="11" fill="#ffadac"/>)}
      <circle cx="115" cy="125" r="8" fill="#ffc445"/>
    </g>}
    {id==='window' && <g className="notes" stroke="#92654c">
      <path d="M158 54C132 53 139 31 151 33C152 12 180 13 178 34C196 31 201 55 179 54Z" fill="#fffbeb"/>
      <circle cx="145" cy="63" r="4"/>
    </g>}
  </svg>;
}
