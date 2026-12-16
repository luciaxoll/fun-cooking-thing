'use server';

import { customDishWarning, pendingPhotos } from '../lib/fridge.mjs';
import { furniture } from '../lib/furniture.mjs';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { filters, lines } from '../lib/catalog';
import { database } from '../lib/supabase';

function notice(path, message) {
  redirect(path + (path.includes('?') ? '&notice=' : '?notice=') + encodeURIComponent(message));
}

function field(form, name) {
  return String(form.get(name) ?? '').trim();
}

async function session() {
  const client = await database();
  const { data: { user } } = await client.auth.getUser();
  if (!user) notice('/account', 'Sign in to continue.');
  return { client, user };
}

export async function authenticate(form) {
  const client = await database();
  const email = field(form, 'email');
  const password = String(form.get('password') ?? '');
  if (form.get('mode') === 'register') {
    const { data, error } = await client.auth.signUp({ email, password });
    if (error) notice('/account', 'Could not create your account. Check the email address and use at least eight characters for your password.');
    if (data.session) redirect('/');
    notice('/account', 'Check your email for a confirmation link. Open it in this browser.');
  }

  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) notice('/account', 'Sign-in failed. Check your credentials and confirm your email.');
  redirect('/');
}

export async function signOut() {
  const client = await database();
  const { error } = await client.auth.signOut({ scope: 'local' });
  if (error) notice('/', 'Could not sign out. Try again.');
  redirect('/');
}

const photoTypes = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

async function photoPath(client, user, form, kind, returnPath = '/') {
  const file = form.get('photo');
  const extension = photoTypes[file?.type];
  if (!extension || !file.size || file.size > 5 * 1024 * 1024) notice(returnPath, 'Choose a JPEG, PNG, or WebP photo under 5 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const matches = {
    jpg: bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255,
    png: [137,80,78,71,13,10,26,10].every((value, index) => bytes[index] === value),
    webp: Buffer.from(bytes.slice(0, 4)).toString() === 'RIFF' && Buffer.from(bytes.slice(8, 12)).toString() === 'WEBP'
  };
  if (!matches[extension]) notice(returnPath, 'The photo does not match its file type.');
  const path = user.id + '/' + kind + '/' + randomUUID() + '.' + extension;
  const { error } = await client.storage.from('player-photos').upload(path, bytes, { contentType: file.type });
  if (error) notice(returnPath, 'The photo could not be saved. Try again.');
  return path;
}

function finishDish(result, returnPath) {
  if (!['saved', 'expanded'].includes(result)) notice(returnPath, 'Could not confirm the save. Check your fridge before retrying.');
  revalidatePath('/');
  const message = result === 'expanded' ? 'Dish saved! Your pet’s room expanded.' : 'Your dish is saved to the fridge.';
  notice('/?tab=fridge', message + ' +5 points!');
}

export async function checkIn(form) {
  const { client, user } = await session();
  const returnPath = '/?tab=cook';
  const recipe = field(form, 'recipe');
  if (!/^[0-9a-f-]{36}$/i.test(recipe)) notice(returnPath, 'Choose a recipe first.');
  const photo = await photoPath(client, user, form, 'dishes', returnPath);
  const { data, error } = await client.rpc('record_check_in', {
    target_recipe: recipe, photo, note: field(form, 'note').slice(0, 500)
  });
  if (error) notice(returnPath, 'Could not confirm the check-in. Check your journal before retrying.');
  const rejected = {
    recipe_already_saved: 'You’ve already checked in this recommendation. Try another recipe or upload your own dish.',
    recipe_unavailable: 'This recipe is no longer available.',
    already_checked_in: 'The database needs the unlimited dishes update before you can save another dish.'
  };
  if (Object.hasOwn(rejected, data)) {
    await client.storage.from('player-photos').remove([photo]);
    notice(returnPath, rejected[data]);
  }
  finishDish(data, returnPath);
}

export async function saveCustomDish(form) {
  const { client, user } = await session();
  const original = field(form, 'existingPhoto');
  const returnPath = original ? '/?tab=fridge' : '/?tab=cook';
  const title = field(form, 'title');
  if (!title || title.length > 120) notice(returnPath, 'Enter a dish name up to 120 characters.');
  const warning = await customDishWarning(client, user.id);
  if (warning) notice(returnPath, warning);
  if (original && !(await pendingPhotos(client, user.id))?.includes(original)) {
    notice(returnPath, 'This photo is no longer available for recovery. Refresh the fridge.');
  }
  const photo = original || await photoPath(client, user, form, 'dishes', returnPath);
  const { data, error } = await client.rpc('record_custom_dish', {
    title,
    photo,
    note: field(form, 'note').slice(0, 500),
    dish_ingredients: lines(field(form, 'ingredients').slice(0, 5000)),
    dish_steps: lines(field(form, 'steps').slice(0, 5000))
  });
  if (error?.code === 'PGRST202') notice(returnPath, 'The custom dish function is unavailable. The photo uploaded, but the dish was not recorded.');
  if (data === 'photo_already_saved') notice('/?tab=fridge', 'This photo is already saved in your fridge.');
  if (data === 'already_checked_in') {
    notice('/?tab=fridge', 'The database needs the unlimited dishes update. Finish saving this photo after the update.');
  }
  finishDish(error ? null : data, returnPath);
}

export async function furnishPet(form) {
  const { client } = await session();
  const item = furniture.find(entry => entry.id === field(form, 'piece'));
  const operation = field(form, 'operation');
  if (!item || !['buy', 'place', 'store'].includes(operation)) notice('/?tab=shop', 'Choose a furniture item.');
  const { data, error } = await client.rpc('furnish_pet', { piece: item.id, operation });
  if (error) notice('/?tab=shop', 'Could not confirm that change. Check your collection before trying again.');
  revalidatePath('/');
  if (data === 'insufficient') notice('/?tab=shop', 'You need more points for that item.');
  if (data === 'owned') notice('/?tab=shop', 'You already own that item.');
  if (data === 'unowned') notice('/?tab=shop', 'Buy this item before placing it.');
  if (data === 'store') notice('/', item.name + ' put away. Find it under My furniture.');
  if (data === 'place' || data === 'bought') notice('/', item.name + ' placed in your room!');
  notice('/?tab=shop', 'Could not update your room. Refresh to try again.');
}

export async function updatePreferences(form) {
  const { client, user } = await session();
  const timezone = field(form, 'timezone');
  try { new Intl.DateTimeFormat('en', { timeZone: timezone }); }
  catch { notice('/account', 'Enter a timezone such as America/Los_Angeles.'); }
  const preference = field(form, 'goal');
  const { error } = await client.rpc('save_preferences', {
    zone: timezone, preference: filters.goals.includes(preference) ? preference : null
  });
  notice('/account', error ? 'Could not save preferences.' : 'Preferences saved.');
}

export async function updatePet(form) {
  const { client, user } = await session();
  const change = field(form, 'change');
  if (!['appearance', 'portrait', 'reset'].includes(change)) notice('/', 'Choose a pet change.');
  const { data: pet } = await client.from('pets').select('portrait_path').eq('user_id', user.id).maybeSingle();
  const portrait = change === 'portrait' ? await photoPath(client, user, form, 'portraits') : null;
  const { error } = await client.rpc('save_pet', {
    change, appearance: field(form, 'appearance') || null, portrait
  });
  if (error) notice('/', 'Could not save the pet appearance.');
  if (change !== 'appearance' && pet?.portrait_path && pet.portrait_path !== portrait) {
    // Previous files are allowed to be removed once they are no longer referenced.
    await client.storage.from('player-photos').remove([pet.portrait_path]);
  }
  notice('/', 'Pet appearance saved.');
}

function httpsUrl(value) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) return parsed.href;
  } catch {}
  notice('/owner', 'Use a valid HTTPS URL.');
}

async function ownerSession() {
  const auth = await session();
  const { data, error } = await auth.client.rpc('is_owner');
  if (error || !data) notice('/', 'The owner dashboard requires owner access.');
  return auth.client;
}

export async function saveRecipe(form) {
  const client = await ownerSession();
  const id = field(form, 'id');
  const title = field(form, 'title');
  const ingredients = lines(form.get('ingredients'));
  const steps = lines(form.get('steps'));
  if (!title || !ingredients.length || !steps.length) notice('/owner', 'Add a title, ingredients and steps.');
  const tags = Object.fromEntries(Object.entries(filters).map(([key, options]) => [
    key, options.filter(option => form.getAll(key).includes(option))
  ]));
  const number = key => field(form, key) ? Number(field(form, key)) : null;
  const recipe = {
    title, ingredients, steps, ...tags,
    summary: field(form, 'summary'),
    servings: number('servings'), calories: number('calories'), protein: number('protein'),
    other_cuisine: tags.cuisines.includes('Other') ? field(form, 'other_cuisine') : '',
    source_url: httpsUrl(field(form, 'source_url')),
    source_credit: field(form, 'source_credit'), source_notes: field(form, 'source_notes'),
    recommended_week: field(form, 'recommended_week') || null,
    published: form.get('mode') === 'publish'
  };
  const query = client.from('recipes');
  const { error } = await (id ? query.update(recipe).eq('id', id) : query.insert(recipe)).select('id').single();
  notice('/owner', error ? 'Could not save the recipe. Check the required fields and numeric values.' : 'Recipe saved.');
}

export async function addAppearance(form) {
  const client = await ownerSession();
  const name = field(form, 'name');
  const model_url = httpsUrl(field(form, 'model_url'));
  if (!name || !model_url) notice('/owner', 'Add a name and a public HTTPS model URL.');
  const { error } = await client.from('pet_assets').insert({
    name, model_url, idle_clip: field(form, 'idle_clip') || null
  });
  notice('/owner', error ? 'Could not add the appearance.' : 'Appearance added to the pet room.');
}
