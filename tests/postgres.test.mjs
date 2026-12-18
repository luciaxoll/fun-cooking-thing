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
  await t.test('wardrobe is private, reversible and independent of points', async () => {
    const read = async client => (await client('select pet_companion() as pet'))[0].pet;
    const style = async (client,name,item) => (await client('select style_pet($1,$2) as ok',name,item))[0].ok;
    assert.deepEqual((await read(first)).items.filter(i=>i.owned).map(i=>i.id), ['bow']);
    assert.equal((await read(first)).latest,'Soup');
    assert.equal((await read(other)).latest,null);
    assert.deepEqual(await other('select * from pet_accessories'),[]);
    await assert.rejects(first("insert into pet_accessories values ($1,'scarf',true)",a), {code:'42501'});
    assert.equal(await style(other,'Another','bow'),false);
    assert.equal(await style(first,'  ','bow'),false);
    assert.equal(await style(first,'x'.repeat(33),'bow'),false);
    assert.equal(await style(first,'Peach','bow'),true);
    assert.equal(await style(second,'Oops','chef'),false);
    assert.equal((await read(second)).equipped,'bow');
    assert.deepEqual(await second('select name from pets'), [{name:'Peach'}]);
    assert.deepEqual(await other('select name from pets'), [{name:'Mochi'}]);
    assert.equal(await style(first,'Peach',''),true);
    assert.equal((await read(second)).equipped,'');
    assert.equal(await style(second,'Peach','bow'),true);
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
    assert.deepEqual(await first('select item from pet_accessories order by item'),[{item:'bow'},{item:'scarf'}]);
    await Promise.all([first("select style_pet('Peach','scarf')"),second("select style_pet('Peach','bow')")]);
    assert.equal((await first('select * from pet_accessories where equipped')).length,1);
  });
  await t.test('styled purchases serialize, reject invalid finishes and isolate players',async ()=>{
    const read=async c=>(await c('select pet_shop() as shop'))[0].shop;
    const before=await read(first);
    const piece=before.owned.rug?'lamp':'rug';
    const change=async (c,op,id)=>(await c('select style_furniture($1,$2,$3) as result',piece,op,id))[0].result;
    for (const id of [null,'retired',piece==='rug'?'cream':'rose']) {
      assert.equal(await change(first,'buy',id),'invalid');
    }
    assert.equal(await change(first,'style','blue'),'unowned');
    assert.deepEqual(await read(first),before);
    const buys=await Promise.all([change(first,'buy','blue'),change(second,'buy','blue')]);
    assert.deepEqual(buys.sort(),['bought','owned']);
    assert.equal((await read(first)).variants[piece],'blue');
    assert.equal(await change(other,'style','sage'),'unowned');
    assert.deepEqual((await read(other)).variants,{});
    assert.equal(await change(first,'buy','sage'),'owned');
    assert.equal(await change(first,'style','bad'),'invalid');
    assert.equal((await read(first)).variants[piece],'blue');
    await Promise.all([change(first,'style','sage'),second("select furnish_pet($1,'store')",piece)]);
    const after=await read(first);
    assert.equal(after.variants[piece],'sage');
    assert.equal(after.owned[piece],false);
    assert.equal(after.points,0);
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

test('existing meals unlock the wardrobe without changing the player or journal',async t=>{
  const player=randomUUID(), asset=randomUUID();
  const db=await startDatabase(55532,async (admin,name)=>{
    if (!name.endsWith('_pet_companion.sql')) return;
    await admin.query('insert into auth.users values ($1)',[player]);
    await admin.query("insert into pet_assets(id,name) values ($1,'Old friend')",[asset]);
    await admin.query("update pets set name='Bun', asset_id=$1, room_level=2, portrait_path='original' where user_id=$2",[asset,player]);
    await admin.query(`insert into check_ins(user_id,recipe_title,photo_path,cooked_on)
      select $1,'Soup','photo-'||i,current_date from generate_series(1,7) i`,[player]);
  });
  t.after(db.stop);
  const {admin}=db;
  await admin.query("select set_config('request.jwt.claim.sub',$1,false)",[player]);
  await admin.query('set role authenticated');
  const rows=async sql=>(await admin.query(sql)).rows;
  assert.deepEqual(await rows('select name,asset_id,room_level,portrait_path from pets'),
    [{name:'Bun',asset_id:asset,room_level:2,portrait_path:'original'}]);
  assert.deepEqual(await rows('select item from pet_accessories order by item'),
    ['bag','bow','chef','glasses','scarf','winter'].map(item=>({item})));
  assert.deepEqual(await rows("select style_pet('Bun','winter') as ok"),[{ok:true}]);
  assert.equal((await rows('select pet_shop() as shop'))[0].shop.points,35);
  assert.deepEqual(await rows("select count(*)::int n from check_ins where recipe_title='Soup'"),[{n:7}]);
  assert.deepEqual(await rows("select has_function_privilege('anon','style_pet(text,text)','execute') as allowed"),[{allowed:false}]);
});

test('Phase 4 upgrade preserves inventory, receipts and awards through styling',async t=>{
  const { furniture } = await import('../lib/furniture.mjs');
  const player=randomUUID(), asset=randomUUID();
  const shop=async c=>(await c.query('select pet_shop() as shop')).rows[0].shop;
  const awards=async c=>(await c.query('select * from cooking_awards order by period,goal')).rows;
  let before,earned;
  const db=await startDatabase(55532,async (admin,name)=>{
    if (!name.endsWith('_furniture_appearances.sql')) return;
    await admin.query('insert into auth.users values ($1)',[player]);
    await admin.query("insert into pet_assets(id,name) values ($1,'Friend')",[asset]);
    await admin.query(`insert into check_ins(user_id,recipe_title,photo_path,cooked_on)
      select $1,'Soup','photo-'||i,current_date from generate_series(1,20) i`,[player]);
    await admin.query("select set_config('request.jwt.claim.sub',$1,false)",[player]);
    for(const piece of furniture) await admin.query("select furnish_pet($1,'buy')",[piece.id]);
    await admin.query("select furnish_pet('chair','store')");
    before=await shop(admin);
    earned=await awards(admin);
    assert.ok(earned.some(a=>a.goal==='collection'));
  });
  t.after(db.stop);
  const c=db.admin;
  await c.query('set role authenticated');
  const {variants,...after}=await shop(c);
  assert.deepEqual(after,before);
  assert.deepEqual(variants,Object.fromEntries(furniture.map(p=>[p.id,'original'])));
  for(const piece of furniture) {
    for(const v of piece.variants) {
      const {rows}=await c.query("select style_furniture($1,'style',$2) as result",[piece.id,v.id]);
      assert.equal(rows[0].result,'styled');
      assert.equal((await shop(c)).variants[piece.id],v.id);
    }
  }
  await c.query("select save_pet('appearance',$1,null)",[asset]);
  const {variants:saved,...rest}=await shop(c);
  assert.equal(saved.chair,'blue');
  assert.deepEqual(rest,before);
  assert.deepEqual(await awards(c),earned);
  await assert.rejects(c.query('select base_pet_shop()'),{code:'42501'});
  await assert.rejects(c.query("update pet_furniture set variant='rose'"),{code:'42501'});
});
