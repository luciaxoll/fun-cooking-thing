'use server';

import { database } from '../lib/supabase';
import { filters, lines } from '../lib/catalog';
import { customDishWarning } from '../lib/fridge.mjs';
import { dishPath, inspectPhoto, ownDishPhoto, uuid } from '../lib/photos.mjs';

const text = (form, key) => String(form.get(key) ?? '').trim();
const uncertain = 'Could not confirm the save. Retry with the same photo or check your fridge.';
const signedOut = 'Sign in again in another tab, then retry here.';

// A lost response can leave the object in Storage. Only reuse the same bytes at
// the same user-scoped path. The database also enforces unique photo_path.
async function upload(bucket, path, file) {
  const bytes = Buffer.from(await file.arrayBuffer());
  const { error } = await bucket.upload(path, bytes, { contentType: file.type, upsert: false });
  if (!error) return true;
  if (Number(error.statusCode) !== 409 && !/duplicate|already exists/i.test(error.message)) return false;
  const { data } = await bucket.download(path);
  return data && bytes.equals(Buffer.from(await data.arrayBuffer()));
}

async function removeUnused(client, path) {
  const { data } = await client.rpc('reserve_dish_discard', { photo:path });
  if (data !== true) return false;
  const removed = await client.storage.from('player-photos').remove([path]);
  return !removed.error && removed.data?.some(item => item.name === path);
}

export async function discardUpload(path) {
  const client = await database();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return { error:signedOut };
  if (!ownDishPhoto(path,user.id) || !await removeUnused(client,path)) {
    return { error:'Could not confirm removal. Refresh the fridge before retrying.' };
  }
  return { discarded:true };
}

export async function submitDish(form) {
  const client = await database();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return { error:signedOut };
  const recipe = text(form,'recipe');
  const title = text(form,'title');
  const note = text(form,'note');
  const meal = text(form,'meal');
  const cuisine = text(form,'cuisine');
  if (!recipe && ((meal && !filters.meals.includes(meal)) || cuisine.length > 60 || /[\r\n]/.test(cuisine))) {
    return { error:'Choose a meal and use up to 60 characters for the cuisine.' };
  }
  const ingredients = text(form,'ingredients');
  const steps = text(form,'steps');
  let photo = text(form,'existingPhoto');

  if (recipe && (!uuid.test(recipe) || photo)) return { error:'Choose a valid recipe.' };
  if (!recipe && (!title || title.length > 120)) return { error:'Enter a dish name up to 120 characters.' };
  if (note.length > 500 || ingredients.length > 5000 || steps.length > 5000) {
    return { error:'Use up to 500 characters for notes and 5,000 each for ingredients and steps.' };
  }
  if (!recipe) {
    const warning = await customDishWarning(client,user.id);
    if (warning) return { error:warning };
  }
  if (photo) {
    if (!ownDishPhoto(photo,user.id)) return { error:'This upload is unavailable.' };
  } else {
    const file = form.get('photo');
    const { error, extension } = await inspectPhoto(file);
    if (error) return { error };
    photo = dishPath(user.id,text(form,'submissionId'),extension);
    if (!photo || !await upload(client.storage.from('player-photos'),photo,file)) {
      return { error:'Photo upload failed. Check your connection and retry.' };
    }
  }
  const custom = { title, photo, note, dish_ingredients:lines(ingredients), dish_steps:lines(steps) };
  const receipt = await client.rpc('record_cooking',{...custom,target_recipe:recipe || null,meal,cuisine});
  let result = { data:receipt.data?.result, error:receipt.error };
  // A missing RPC never started a write. Never retry an ambiguous response.
  if (receipt.error?.code === 'PGRST202') {
    if (meal || cuisine) return { error:'Meal and cuisine tags need the progression update. Keep this photo and retry after setup.' };
    result = recipe
      ? await client.rpc('record_check_in',{target_recipe:recipe,photo,note})
      : await client.rpc('record_custom_dish',custom);
  }
  if (result.data === 'recipe_already_saved' || result.data === 'recipe_unavailable') {
    await removeUnused(client,photo);
    return { error:result.data === 'recipe_unavailable' ? 'This recipe is unavailable.' : 'You already checked in this recommendation.' };
  }
  if (result.data === 'photo_already_saved' || result.error?.code === '23505') {
    return { error:'This photo is already saved. Open your fridge to see it.' };
  }
  if (result.data === 'already_checked_in') return { error:'The database needs the unlimited dishes update.' };
  if (result.error || !['saved','expanded'].includes(result.data)) return { error:uncertain };

  // Never turn a confirmed write into a retry if the optional summary is offline.
  const [shop, progress] = await Promise.allSettled([client.rpc('pet_shop'), receipt.data ? null : client.rpc('recipe_progress')]);
  return {
    saved:true, expanded:receipt.data?.expanded ?? (result.data === 'expanded'), journey:receipt.data,
    furnishings:{ owned:shop.value?.data?.owned, variants:shop.value?.data?.variants },
    balance:shop.value?.data?.points ?? null, progress:progress.value?.data ?? null
  };
}
