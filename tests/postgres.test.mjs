import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { startDatabase } from './database.mjs';

test('migrations, privacy and concurrent saves', {timeout: 45000}, async t => {
  const db = await startDatabase(55532);
  t.after(db.stop);
  const { admin } = db;
  await admin.query(await readFile('tests/rewards.sql', 'utf8'));
  const a = randomUUID(), b = randomUUID();
  await admin.query('insert into auth.users values ($1),($2)', [a,b]);
  async function login(id) {
    const c = await db.connect();
    await c.query('set role authenticated');
    await c.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    return async (query, ...params) => (await c.query(query,params)).rows;
  }
  const first = await login(a), second = await login(a), other = await login(b);
  const path = a + '/dishes/' + randomUUID() + '.jpg';
  const add = "insert into storage.objects(bucket_id,name) values ('player-photos',$1)";
  await first(add, path);
  await t.test('one private profile, pet and photo per player context', async () => {
    for (const table of ['profiles','pets']) {
      assert.deepEqual(await other('select user_id from public.' + table), [{user_id:b}]);
    }
    assert.deepEqual(await other('select name from storage.objects'), []);
    await assert.rejects(other(add, a + '/dishes/no.jpg'), {code:'42501'});
    await assert.rejects(other("select record_custom_dish('X',$1,'','{}','{}')",path), /Invalid photo path/);
    await assert.rejects(other("insert into public.check_ins default values"), {code:'42501'});
    await assert.rejects(other('select * from pet_furniture'), {code:'42501'});
  });
  await t.test('same upload saved concurrently earns exactly five', async () => {
    const save = "select record_custom_dish('Soup',$1,'','{}','{}') as result";
    const results = await Promise.all([first(save,path),second(save,path)]);
    assert.deepEqual(results.flat().map(r=>r.result).sort(), ['photo_already_saved','saved']);
    assert.deepEqual(await first('delete from storage.objects where name=$1 returning name',path), []);
    assert.equal((await first('select name from storage.objects')).length,1);
    assert.deepEqual(await other('select id from check_ins'), []);
    assert.equal((await first('select pet_shop() as shop'))[0].shop.points,5);
  });
  await t.test('two purchases compete for the last five points', async () => {
    const buy = "select furnish_pet($1,'buy') as result";
    const results = await Promise.all([first(buy,'rug'),second(buy,'lamp')]);
    assert.deepEqual(results.flat().map(r=>r.result).sort(), ['bought','insufficient']);
    assert.equal((await first('select pet_shop() as shop'))[0].shop.points,0);
    assert.deepEqual((await other('select pet_shop() as shop'))[0].shop.owned,{});
  });
  await t.test('two uploads of one recommendation award once', async () => {
    const recipe = (await admin.query("update recipes set recommended_week='2026-12-14' returning id")).rows[0].id;
    await first(add,path+'1');
    await first(add,path+'2');
    const save = "select record_check_in($1,$2,'') as result";
    const results = await Promise.all([first(save,recipe,path+'1'),second(save,recipe,path+'2')]);
    assert.deepEqual(results.flat().map(r=>r.result).sort(), ['recipe_already_saved','saved']);
    assert.equal((await first('select pet_shop() as shop'))[0].shop.points,5);
  });
});

test('pending uploads paginate across the entire bucket and cannot race a discard', async t => {
  const db = await startDatabase(55532);
  t.after(db.stop);
  const a=randomUUID(), b=randomUUID(), prefix=a+'/dishes/';
  await db.admin.query('insert into auth.users values ($1),($2)',[a,b]);
  const files = Array.from({length:34},()=>prefix+randomUUID()+'.png').sort();
  const foreign=b+'/dishes/'+randomUUID()+'.png';
  await db.admin.query("insert into storage.objects(bucket_id,name) select 'player-photos',unnest($1::text[])",[[...files,foreign]]);
  const left=await db.connect(), right=await db.connect();
  for (const c of [left,right]) {
    await c.query('set role authenticated');
    await c.query("select set_config('request.jwt.claim.sub',$1,false)",[a]);
  }
  const list = async after => (await left.query('select * from pending_dish_photos($1)',[after])).rows;
  const save = async photo => (await left.query("select record_custom_dish('Soup',$1,'','{}','{}') as saved",[photo])).rows[0].saved;
  const discard = async photo => (await right.query('select reserve_dish_discard($1) as ok',[photo])).rows[0].ok;
  const found=[];
  let cursor='';
  for (let i=0; i<3; i++) {
    const page=await list(cursor);
    assert.ok(page.length <= 13);
    found.push(...page.slice(0,12).map(row=>row.photo_path));
    cursor=found.at(-1).split('/').pop();
  }
  assert.deepEqual(found,files);
  assert.equal(await discard(foreign),false);
  await db.admin.query("update storage.objects set metadata=jsonb_build_object('eTag','copy') where name=any($1)",[[files[0],files[3]]]);
  assert.equal(await save(files[0]),'saved');
  assert.equal((await list('')).find(item=>item.photo_path===files[3]).possible_copy,true);
  assert.equal(await discard(files[0]),false);
  assert.equal(await discard(files[1]),true);
  await assert.rejects(save(files[1]), /marked for removal/);
  assert.deepEqual((await list(''))[0],{photo_path:files[1],discarding:true,possible_copy:false});
  const [saved,reserved] = await Promise.allSettled([save(files[2]),discard(files[2])]);
  assert.equal(reserved.status,'fulfilled');
  if (reserved.value) assert.match(saved.reason.message,/marked for removal/);
  else assert.equal(saved.value,'saved');
  assert.equal((await right.query("delete from storage.objects where name=$1",[files[0]])).rowCount,0);
  assert.equal((await right.query("delete from storage.objects where name=$1",[files[1]])).rowCount,1);
});
