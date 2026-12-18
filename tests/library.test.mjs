import { test } from 'node:test';
import assert from 'node:assert/strict';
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
  assert.equal((await guest.query('select illustration,prep_minutes,cook_minutes,difficulty from recipes')).rowCount,3);
  await assert.rejects(guest.query('select * from magnet_visibility'),{code:'42501'});
  await assert.rejects(guest.query(page,[false,1]),{code:'42501'});
});
