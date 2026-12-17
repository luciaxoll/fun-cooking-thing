'use server';

import { database } from '../lib/supabase';
import { uuid } from '../lib/photos.mjs';

async function playerSession(userId) {
  const client=await database();
  const {data:{user}}=await client.auth.getUser();
  return user && user.id===userId ? client : null;
}

export async function setMagnets(userId,entries,mode) {
  if (!Array.isArray(entries) || !entries.length || entries.length>200 ||
      !entries.every(id=>typeof id==='string' && uuid.test(id)) ||
      !['hide','restore','import'].includes(mode)) return false;
  const client=await playerSession(userId);
  if (!client) return false;
  const {data,error}=await client.rpc('set_magnets',{entries,mode});
  return !error && data===true;
}

export async function favoriteRecipe(userId,recipe,liked) {
  if (typeof recipe!=='string' || !uuid.test(recipe) || typeof liked!=='boolean') return false;
  const client=await playerSession(userId);
  if (!client) return false;
  const {data,error}=await client.rpc('favorite_recipe',{recipe,liked});
  return !error && data===true;
}
