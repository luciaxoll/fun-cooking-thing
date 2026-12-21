import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { startDatabase } from './database.mjs';

test('fridge and favorites are private, reversible and independent from rewards',async t=>{
  const db=await startDatabase(55535);
  t.after(db.stop);
  const a=randomUUID(), b=randomUUID(), draft=randomUUID();
  await db.admin.query('insert into auth.users values ($1),($2)',[a,b]);
  await db.admin.query(`insert into check_ins(user_id,recipe_title,cooked_on,photo_path,cuisine_tags)
    select $1,'Lunch '||i,'2026-12-12','dish-'||i,'{thai}' from generate_series(1,14) i`,[a]);
  await db.admin.query(`insert into recipes(id,title,ingredients,steps,servings,meals,cuisines,goals)
    select $1,'Not published',ingredients,steps,servings,meals,cuisines,goals from recipes limit 1`,[draft]);
  async function player(id) {
    const client=await db.connect();
    await client.query('set role authenticated');
    await client.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
    return async (sql,...args)=>(await client.query(sql,args)).rows[0]?.value;
  }
  const one=await player(a), two=await player(b);
  const page="select fridge_page('lUnCh','2026-12-12','thai',$1,$2) as value";
  const start=await one(page,false,1), end=await one(page,false,2);
  assert.equal(start.total,14);
  assert.equal(start.items.length,12);
  assert.equal(end.items.length,2);
  assert.equal(new Set([...start.items,...end.items].map(row=>row.id)).size,14);
  assert.deepEqual(start.cuisines,['thai']);
  assert.equal((await two(page,false,1)).total,0);
  assert.equal((await one("select fridge_page('%',null,'',false,1) as value")).total,0);
  const shop='select pet_shop() as value', before=await one(shop);
  const id=start.items[0].id;
  const change='select set_magnets($1,$2) as value';
  assert.equal(await two(change,[id],'hide'),false);
  assert.equal(await one(change,[id],'import'),true);
  assert.equal(await one(change,[id],'hide'),true);
  assert.equal((await one(page,true,99)).items[0].id,id);
  assert.equal((await one(page,false,1)).total,13);
  assert.equal(await two('select count(*)::int as value from magnet_visibility'),0);
  assert.equal(await one(change,[id],'restore'),true);
  await one(change,[id],'import');
  assert.equal((await one(page,false,1)).hiddenCount,0);
  assert.equal(await one(change,[id],'delete'),false);
  assert.deepEqual(await one(shop),before);
  const recipe=await one('select id as value from recipes where published limit 1');
  const like='select favorite_recipe($1,$2) as value';
  assert.equal(await one(like,draft,true),false);
  for (let i=0;i<2;i++) assert.equal(await one(like,recipe,true),true);
  const count='select count(*)::int as value from recipe_favorites';
  assert.equal(await one(count),1);
  assert.equal(await two(count),0);
  await two(like,recipe,false);
  assert.equal(await one(count),1);
  assert.equal(await one(like,recipe,false),true);
  assert.equal(await one(count),0);
  await assert.rejects(two("insert into magnet_visibility values ($1,$2,true)",b,id),{code:'42501'});
  await assert.rejects(one("insert into recipe_favorites values ($1,$2)",b,recipe),{code:'42501'});
  assert.equal(await one("select has_function_privilege('anon','favorite_recipe(uuid,boolean)','execute') as value"),false);
  const guest=await db.connect();
  await guest.query('set role anon');
  assert.equal((await guest.query('select illustration,prep_minutes,cook_minutes,difficulty from recipes')).rowCount,50);
  await assert.rejects(guest.query('select * from magnet_visibility'),{code:'42501'});
  await assert.rejects(guest.query(page,[false,1]),{code:'42501'});
});

test('the 50 published recipes cover every filter and preserve owner edits on replay',async t=>{
  const db=await startDatabase(55539);
  t.after(db.stop);
  const {admin}=db;
  const {rows}=await admin.query('select * from recipes where published');
  assert.equal(rows.length,50);
  assert.equal(new Set(rows.map(r=>r.title.trim().toLowerCase())).size,50);
  const meals=['Breakfast','Lunch','Dinner'];
  const goals=['Weight loss','Muscle gain','Everyday','Comfort food'];
  const cuisines=new Set(rows.flatMap(r=>r.cuisines));
  assert.equal(cuisines.size,11);
  for (const cuisine of cuisines) {
    const dishes=rows.filter(r=>r.cuisines.includes(cuisine));
    assert.ok([4,5].includes(dishes.length),cuisine);
    assert.deepEqual(new Set(dishes.flatMap(r=>r.meals)),new Set(meals),cuisine);
    assert.deepEqual(new Set(dishes.flatMap(r=>r.goals)),new Set(goals),cuisine);
  }
  assert.deepEqual(meals.map(m=>rows.filter(r=>r.meals.includes(m)).length),[18,17,17]);
  assert.deepEqual(goals.map(g=>rows.filter(r=>r.goals.includes(g)).length),[13,13,13,13]);
  for (const r of rows) {
    assert.equal(Boolean(r.other_cuisine),r.cuisines.includes('Other'));
    assert.ok(r.ingredients.length>=3 && r.steps.length>=2 && r.summary && r.difficulty,r.title);
    assert.ok(r.prep_minutes>0 && r.cook_minutes!==null,r.title);
    assert.equal(r.recommended_week,null);
  }
  await admin.query("update recipes set title='Edited by owner',published=false where title='Ginger chicken congee'");
  await admin.query(await readFile('supabase/migrations/20261218030000_recipe_collection.sql','utf8'));
  assert.equal((await admin.query('select id from recipes')).rowCount,50);
  assert.equal((await admin.query("select id from recipes where title='Edited by owner' and not published")).rowCount,1);
});

test('recipe corrections preserve identifiers, references, and later edits',async t=>{
  const migration='20261221000000_recipe_corrections.sql';
  const user=randomUUID();
  const wrap='00000000-0000-4000-8000-000000000246';
  const snapshot=async db=>(await db.query('select * from recipes order by id')).rows;
  let before;
  const db=await startDatabase(55541,async(admin,name)=>{
    if(name!==migration) return;
    before=await snapshot(admin);
    await admin.query('insert into auth.users values ($1)',[user]);
    await admin.query('insert into recipe_favorites(user_id,recipe_id) values ($1,$2)',[user,wrap]);
    await admin.query(`insert into check_ins(user_id,recipe_id,recipe_title,cooked_on,photo_path)
      select $1,id,title,current_date,'wrap.png' from recipes where id=$2`,[user,wrap]);
  });
  t.after(db.stop);
  const after=await snapshot(db.admin);
  const fixed=after.filter((row,i)=>JSON.stringify(row)!==JSON.stringify(before[i]));
  assert.deepEqual(fixed.map(r=>Number(r.id.slice(-3))),
    [101,201,202,203,204,207,209,212,213,215,217,218,221,222,223,225,226,227,228,229,231,234,236,237,243,244,246]);
  const invariant=({title,summary,steps,ingredients,cook_minutes,prep_minutes,...rest})=>rest;
  assert.deepEqual(after.map(invariant),before.map(invariant));
  assert.ok(fixed.every(r=>r.steps.every(s=>s.trim()) && r.ingredients.every(s=>s.trim())));
  const linked=await db.admin.query(`select r.title,c.recipe_title from recipes r
    join check_ins c on r.id=c.recipe_id join recipe_favorites f using(recipe_id,user_id)`);
  assert.deepEqual(linked.rows,[{title:'Lebanese-style lemon garlic chicken wrap',recipe_title:'Lebanese chicken tawook wrap'}]);
  const sql=await readFile('supabase/migrations/'+migration,'utf8');
  await db.admin.query(sql);
  assert.deepEqual(await snapshot(db.admin),after);
  const old=before.find(r=>r.id===wrap);
  await db.admin.query("update recipes set title=$1,steps=$2,summary='Owner edit',cook_minutes=$3 where id=$4",
    [old.title,old.steps,old.cook_minutes,wrap]);
  const edited=await snapshot(db.admin);
  await db.admin.query(sql);
  assert.deepEqual(await snapshot(db.admin),edited);
});
