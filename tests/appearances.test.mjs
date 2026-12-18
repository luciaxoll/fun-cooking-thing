import { test } from 'node:test';
import assert from 'node:assert/strict';
import { furniture, appearance } from '../lib/furniture.mjs';
import { tintPixels } from '../lib/furniture-art.mjs';

test('legacy and unsupported selections keep the original sprite',()=>{
  for (const piece of furniture) {
    assert.equal(appearance(piece).id,'original');
    assert.equal(appearance(piece,'retired').id,'original');
    assert.equal(new Set(piece.variants.map(v=>v.id)).size,piece.variants.length);
  }
});

test('regional tints preserve transparency, detail and independent instances',()=>{
  const source = new Uint8ClampedArray([160,151,60,220, 240,110,40,255, 140,140,70,0]);
  const paint = materials=>{
    const data=source.slice();
    tintPixels({data,width:3,height:1},'chair',materials);
    return data;
  };
  const first=paint({fabric:'#ee9999'});
  const second=paint({fabric:'#90b4d8'});
  assert.notDeepEqual(first,second);
  assert.deepEqual(first.slice(3),source.slice(3));
  assert.deepEqual(first,paint({fabric:'#ee9999'}));
  assert.deepEqual(paint(),source);
});
