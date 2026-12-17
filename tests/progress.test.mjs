import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { levels, goals, milestone, weekLabel } from '../lib/progress.mjs';
import { startDatabase } from './database.mjs';

test('all level boundaries use dishes and the last rung has no next goal',()=>{
  const boundaries=[0,5,15,30,50,100];
  for (const [i,n] of boundaries.entries()) {
    assert.equal(milestone(levels,n).number,i+1);
    if (i) assert.equal(milestone(levels,n-1).number,i);
  }
  assert.equal(milestone(levels,155).next,undefined);
});

test('weekly labels use identical spacing across browsers and UTC date boundaries',()=>{
  assert.equal(weekLabel('2026-12-14'),'Dec 14 – 20');
  assert.equal(weekLabel('2026-02-23'),'Feb 23 – Mar 1');
  assert.equal(weekLabel('2026-12-28'),'Dec 28 – Jan 3');
});

async function asPlayer(db,id) {
  const c=await db.connect();
  await c.query('set role authenticated');
  await c.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
  return async (sql,...args)=>(await c.query(sql,args)).rows[0]?.value;
}

const view='select cooking_progress() as value';
const room='select room_level as value from pets';
const shop='select pet_shop() as value';
const log="select record_cooking(null,$1,$2,'',$3,'{}',$4,$5) as value";

test('migration credits past weeks, all ten achievements and stored furniture without new points',async t=>{
  const player=randomUUID(), stranger=randomUUID();
  const db=await startDatabase(55534,async (admin,name)=>{
    if (!name.endsWith('_cooking_progress.sql')) return;
    await admin.query('insert into auth.users values ($1),($2)',[player,stranger]);
    await admin.query(`insert into pet_furniture(user_id,item,paid,placed)
      select $1,item,price,false from (values ('rug',5),('lamp',5),('table',10),('tree',10),
        ('chair',15),('shelf',15),('bed',20)) as pieces(item,price)`,[player]);
    await admin.query(`update recipes set meals='{Breakfast,Dinner}',cuisines='{Thai,Japanese,French,Korean,Other}',
      other_cuisine='Turkish',recommended_week='2025-12-29' where id='00000000-0000-4000-8000-000000000101'`);
    await admin.query(`insert into check_ins(user_id,recipe_id,recipe_title,photo_path,cooked_on)
      select $1,case when i=1 then '00000000-0000-4000-8000-000000000101'::uuid end,
      'Meal '||i,'old-'||i,date '2025-12-29'+(i%3) from generate_series(1,60) i`,[player]);
  });
  t.after(db.stop);
  const owner=await asPlayer(db,player), other=await asPlayer(db,stranger);
  const before=await owner(view);
  assert.deepEqual(Object.keys(before.goals).sort(),Object.keys(goals).sort());
  assert.equal(before.total,60);
  assert.equal(before.different,60);
  assert.equal(before.stamps,5);
  assert.equal(await owner(room),5);
  assert.equal((await owner(shop)).points,220);
  assert.equal(Object.values(before.goals).filter(g=>g.earned && !g.weekly).length,10);
  assert.equal(Object.values(before.goals).filter(g=>g.earned && g.weekly).length,0);
  await db.admin.query("update recipes set meals='{Lunch}',cuisines='{Chinese}',recommended_week=null");
  assert.deepEqual(await owner(view),before);
  assert.equal(await other('select count(*)::int value from cooking_awards'),0);
  assert.equal((await other(view)).stamps,0);
  await assert.rejects(other("insert into cooking_awards values ($1,'lifetime','first')",stranger),{code:'42501'});
  await assert.rejects(other('select * from cooking_metrics($1)',player),{code:'42501'});
  await assert.rejects(other('select grant_cooking_awards($1,null)',player),{code:'42501'});
  assert.equal(await owner("select has_function_privilege('anon','cooking_progress()','execute') value"),false);
});

test('daily repeats, first-use stamps, purchases and each expansion are atomic and private',async t=>{
  const db=await startDatabase(55534);
  t.after(db.stop);
  const id=randomUUID(), prefix=id+'/dishes/';
  await db.admin.query('insert into auth.users values ($1)',[id]);
  await db.admin.query("update profiles set timezone='Pacific/Kiritimati' where user_id=$1",[id]);
  await db.admin.query(`insert into storage.objects(bucket_id,name)
    select 'player-photos',$1||i from generate_series(1,65) i`,[prefix]);
  const a=await asPlayer(db,id), b=await asPlayer(db,id);
  assert.equal((await a(view)).week,await a("select to_char(date_trunc('week',now() at time zone 'Pacific/Kiritimati'),'YYYY-MM-DD') value"));
  const save=(client,index,title='Meal '+index,meal='',cuisine='')=>client(log,title,prefix+index,[' Rice '],meal,cuisine);
  await assert.rejects(save(a,1,'Rice','invalid'),/Invalid meal/);
  const race=await Promise.all([save(a,1,'Rice','Breakfast','Thai'),save(b,1,'Rice','Breakfast','Thai')]);
  assert.deepEqual(race.map(r=>r.result).sort(),['photo_already_saved','saved']);
  assert.deepEqual(race.find(r=>r.result==='saved').earned,['breakfast','explore','first','morning','taste']);
  assert.equal((await save(b,2,' RICE ','Dinner',' thai ')).different,1);
  assert.equal((await a(view)).goals.world.count,1);
  await save(a,3,'Rice');
  assert.equal((await a(view)).goals.rhythm.count,1);
  assert.equal((await a(view)).stamps,4);
  await a("select furnish_pet('rug','buy') value");
  assert.equal((await b(view)).goals.furnish.earned,true);
  assert.equal((await b(view)).total,3);
  assert.equal((await b(shop)).points,10);
  for (let n=2;n<=60;n++) {
    const result=await save(a,n+2);
    assert.equal(result.different,n);
    assert.equal(result.expanded,[3,15,30,60].includes(n));
    assert.equal(await b(room),milestone(result.rooms,n).current.stage);
  }
  assert.equal((await a(view)).goals.fifty.earned,true);
  assert.equal(await a("select count(*)::int value from cooking_awards where goal='first'"),1);
  assert.equal((await a(shop)).points,305);
});
