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
