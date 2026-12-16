import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { dishPath, inspectPhoto, maxBytes } from '../lib/photos.mjs';
import { furniture, itemState } from '../lib/furniture.mjs';
import { loadFridge, pendingPhotos } from '../lib/fridge.mjs';

test('one path per submission, scoped to the player, even after a retry', () => {
  const id = randomUUID(), user = randomUUID();
  const path = dishPath(user,id,'jpg');
  assert.equal(path, user+'/dishes/'+id+'.jpg');
  assert.equal(dishPath(user,id,'jpg'), path);
  assert.notEqual(dishPath(user,randomUUID(),'jpg'),path);
  assert.equal(dishPath(user,'../another','jpg'),null);
  assert.equal(dishPath(user,id,'svg'),null);
});

test('photo type, signature and size are checked independently', async () => {
  const png = new File([Uint8Array.of(137,80,78,71,13,10,26,10)],'a.png',{type:'image/png'});
  assert.equal((await inspectPhoto(png)).extension,'png');
  for (const file of [null, new File(['fake'],'a.png',{type:'image/png'}),
    new File(['image'],'a.heic',{type:'image/heic'}), new File([new Uint8Array(maxBytes+1)],'a.jpg',{type:'image/jpeg'})]) {
    assert.ok((await inspectPhoto(file)).error);
  }
});

test('each furniture piece can be locked, bought, stored and placed', () => {
  for (const {id} of furniture) {
    const shop = { prices:{[id]:5}, owned:{}, points:0 };
    assert.equal(itemState(shop,id),'locked');
    assert.equal(itemState({...shop,points:5},id),'buy');
    assert.equal(itemState({...shop,owned:{[id]:true}},id),'store');
    assert.equal(itemState({...shop,owned:{[id]:false}},id),'place');
  }
});

test('journal keeps one lookahead row and sorts same-day uploads consistently', async () => {
  const order = [];
  const client = { from(){return this}, select(){return this}, eq(){return this},
    order(key){order.push(key);return this}, range(start,end){return {data:[start,end]}} };
  assert.deepEqual((await loadFridge(client,'user',12,12)).data,[12,24]);
  assert.deepEqual(order,['cooked_on','created_at','id']);
});

test('recovery skips completed paths and exact retry copies', async () => {
  const files = ['a','a','b'].map(eTag => ({id:randomUUID(), name:randomUUID()+'.png',metadata:{eTag}}));
  const path = file => 'u/dishes/'+file.name;
  const client = {rpc:()=>({error:{code:'PGRST202'}}),storage:{from:()=>({list:()=>({data:files})})},
    from(){return this},select(){return this},eq(){return this},in:()=>({data:[{photo_path:path(files[0])}]})};
  assert.deepEqual((await pendingPhotos(client,'u')).items,[{photo_path:path(files[2])}]);
});

test('pending page uses a bounded cursor and fails closed for foreign paths', async () => {
  const items = Array.from({length:13},()=>({photo_path:'u/dishes/'+randomUUID()+'.jpg'}));
  const client = {rpc:(_name,params)=> {
    assert.equal(params.after_file,'');
    return {data:items};
  }};
  const page = await pendingPhotos(client,'u','../../other');
  assert.equal(page.items.length,12);
  assert.equal(page.next,items[11].photo_path.split('/').at(-1));
  assert.equal(await pendingPhotos(client,'other'),null);
});
