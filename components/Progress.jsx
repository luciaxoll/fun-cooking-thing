import { levels, milestone, goals, weekLabel } from '../lib/progress.mjs';
import { useState } from 'react';
import { rooms as layouts } from '../lib/rooms.mjs';
import RoomScene from './RoomScene';
import './Progress.css';

function FutureRooms({ upcoming, different, furnishings }) {
  const [open,setOpen] = useState(false);
  const [index,setIndex] = useState(0);
  const target = upcoming[index] ?? upcoming[0];
  const remaining = Math.max(0,target.needed-different);
  return <details className="future-room" onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary>Preview future rooms</summary>
    {open && <>
      {upcoming.length > 1 && <select aria-label="Future room" value={index}
        onChange={event=>setIndex(Number(event.target.value))}>
        {upcoming.map(({stage,theme},i)=><option key={stage} value={i}>{theme}</option>)}
      </select>}
      <RoomScene stage={target.stage} {...furnishings}/>
      <div aria-live="polite">
        <b>{target.theme}</b>
        <small>{layouts[target.stage]?.feature}</small>
        <small>{remaining} more distinct {remaining===1?'dish':'dishes'} · {target.needed} total</small>
      </div>
    </>}
  </details>;
}

export function Milestones({ journey, stage, furnishings }) {
  const { total, different, rooms } = journey;
  const level = milestone(levels,total);
  const current = rooms.find(r=>r.stage===stage) ?? rooms[0];
  const upcoming = rooms.filter(r=>r.stage>current.stage);
  const next = upcoming[0];
  const left = level.next?.needed - total;
  return <div className="room-progress milestones">
    <div className="cook-rank">
      <span className="rank-medal" aria-hidden="true">{level.number}</span>
      <div><small>Cooking level {level.number}</small><strong>{level.current.title}</strong></div>
    </div>
    {level.next ? <>
      <progress aria-label="Dishes for next level" value={total} max={level.next.needed}/>
      <small>{left} more {left === 1 ? 'dish' : 'dishes'} to reach {level.next.title}</small>
    </> : <small>All cooking levels complete!</small>}
    <div className="home-rank">
      <small>{current.stage > 1 ? 'Room expanded!' : 'Room expansion'} · {current.stage}/{rooms.length}</small>
      <strong>{current.theme}</strong>
      {next ? <>
        <progress aria-label="Different dishes for room expansion" value={different} max={next.needed}/>
        <small>{different} of {next.needed} different dishes for {next.theme}</small>
        <small className="room-hint">{Math.max(0,next.needed-different)} to go · {layouts[next.stage]?.feature}</small>
        <FutureRooms key={stage} upcoming={upcoming} different={different} furnishings={furnishings}/>
      </> : <small>All rooms unlocked · {different} different dishes</small>}
    </div>
  </div>;
}

function GoalList({ entries, weekly }) {
  return <ul className="goal-list">
    {entries.map(([id, {earned, count, target}])=>{
      const [title,description,icon] = goals[id];
      return <li key={id} data-earned={earned}>
        <span className="goal-icon" aria-hidden="true">{icon}</span>
        <div><strong>{title}</strong><small>{description}</small></div>
        <span className="goal-result">{earned ? weekly ? '✓ Stamped' : '✓ Earned' : Math.min(target,count)+' / '+target}</span>
      </li>;
    })}
  </ul>;
}

export function CookingJournal({ journey }) {
  const entries = Object.keys(goals).filter(id=>journey.goals[id]).map(id=>[id,journey.goals[id]]);
  const weekly = entries.filter(([,goal])=>goal.weekly);
  const badges = entries.filter(([,goal])=>!goal.weekly);
  const earned = list => list.filter(([,goal])=>goal.earned).length;
  return <section className="cook-journal" aria-label="Cooking progress">
    <div className="week-heading">
      <div><small>{weekLabel(journey.week)} · {earned(weekly)} of {weekly.length} complete</small>
        <h2>Weekly challenges</h2></div>
      <span className="stamp-count">✦ {journey.stamps} {journey.stamps===1?'stamp':'stamps'} collected</span>
    </div>
    <p>Pick any challenge for a stamp. Each Monday brings a fresh page. Your stamps stay with you.</p>
    <GoalList entries={weekly} weekly/>
    <details>
      <summary>Achievements · {earned(badges)} of {badges.length}</summary>
      <GoalList entries={badges}/>
    </details>
    <details>
      <summary>Cooking levels and room upgrades</summary>
      <div className="journey-ladder">
        <div><h3>Every dish counts</h3>
          {levels.map(({title,needed})=><p key={title}><span>{journey.total>=needed?'✓ ':''}{title}</span><b>{needed}</b></p>)}
        </div>
        <div><h3>Different dishes</h3>
          {journey.rooms.map(({theme,needed})=><p key={theme}><span>{journey.different>=needed?'✓ ':''}{theme}</span><b>{needed}</b></p>)}
        </div>
      </div>
      <small>Custom dishes count by name and catalog recipes by recipe. Spending points never reduces progress.</small>
    </details>
  </section>;
}
