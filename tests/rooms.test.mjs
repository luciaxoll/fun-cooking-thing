import assert from 'node:assert/strict';
import {test} from 'node:test';
import {rooms} from '../lib/rooms.mjs';
import {furniture} from '../lib/furniture.mjs';

test('room floor grows and every piece has an unobstructed footprint',()=>{
  let previous=0;
  for(const [stage,{height,wall,pet,pieces}] of Object.entries(rooms)){
    const floor=(height-wall)/height;
    assert.ok(floor>previous);
    previous=floor;
    const slots=[['pet',pet],...Object.entries(pieces)];
    for(const {slot} of furniture) assert.ok(pieces[slot]);
    const boxes=[];
    for(const [name,[x,y,size]] of slots){
      const w=size/2, h=name==='rug'?w*.46:w;
      assert.ok(x>=w&&x+w<=100&&y>=h&&y+h<=height&&y+h>wall,stage+' '+name);
      for(const other of boxes){
        if(name==='rug'&&other.name==='pet') continue;
        assert.ok(Math.abs(other.x-x)>=w+other.w || Math.abs(other.y-y)>=h+other.h,
          stage+' '+name+' overlaps '+other.name);
      }
      boxes.push({name,x,y,w,h});
    }
  }
});

test('lighting boundaries and furniture activities are local and stay inside each room',async()=>{
  const {daylight,activities,activityPosition}=await import('../lib/home-life.mjs');
  assert.deepEqual([0,5,6,16,17,19,20,23].map(daylight),['night','night','day','day','sunset','sunset','night','night']);
  assert.deepEqual(activities(1,{chair:false,bed:false}).map(a=>a.id),['window']);
  const all=new Set();
  for(const [stage,layout] of Object.entries(rooms)){
    for(const {id} of furniture){
      for(const activity of activities(Number(stage),{[id]:true})){
        const [x,y,w]=activityPosition(layout,activity);
        assert.ok(x>=w/2&&x+w/2<=100&&y>=w/2&&y+w/2<=layout.height,activity.id);
        all.add(activity.id);
      }
    }
  }
  assert.equal(all.size,9);
});
