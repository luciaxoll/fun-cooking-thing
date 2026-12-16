import { ownDishPhoto, validDishFile } from './photos.mjs';

export async function loadFridge(client, userId, skip, pageSize) {
  const fields = 'id,recipe_title,photo_path,note,cooked_on';
  const read = columns => client.from('check_ins').select(columns)
    .eq('user_id', userId).order('cooked_on', { ascending: false })
    .order('created_at', { ascending: false }).order('id', { ascending: false })
    .range(skip, skip + pageSize);

  const result = await read(fields + ',ingredients,steps');
  if (!['42703', 'PGRST204'].includes(result.error?.code)) return result;

  // The foundation schema can still display saved photos and notes.
  const basic = await read(fields);
  return { ...basic, missingDetails: !basic.error };
}

export async function customDishWarning(client, userId) {
  const { error } = await client.from('check_ins').select('ingredients,steps')
    .eq('user_id', userId).limit(0);
  if (!error) return null;
  return ['42703', 'PGRST204'].includes(error.code)
    ? 'Custom dishes need the fridge database update. No photo was uploaded.'
    : 'Could not check the fridge. No photo was uploaded. Please try again.';
}

// A pre-migration project still gets its previous recovery view while rolling out.
export async function pendingPhotos(client, userId, after = '') {
  const cursor = validDishFile(after) ? after : '';
  const { data, error } = await client.rpc('pending_dish_photos', { after_file: cursor });
  if (error?.code === 'PGRST202') {
    const paths = await legacyPending(client, userId);
    return paths && { items: paths.map(photo_path => ({ photo_path })), legacy: true };
  }
  if (error || !Array.isArray(data) || data.some(item => !ownDishPhoto(item.photo_path, userId))) return null;
  const items = data.slice(0, 12);
  return { items, cursor, next: data.length > 12 ? items.at(-1).photo_path.split('/').pop() : null };
}

async function legacyPending(client, userId) {
  const folder = userId + '/dishes';
  const uploads = [];
  const used = new Set();
  for (let offset = 0; ; offset += 50) {
    const { data, error } = await client.storage.from('player-photos').list(folder, {
      limit: 50, offset, sortBy: { column: 'name', order: 'asc' }
    });
    if (error || !data) return null;
    const page = data.filter(file => file.id && validDishFile(file.name))
      .map(file => ({ path: folder + '/' + file.name, tag: file.metadata?.eTag }));
    if (page.length) {
      const saved = await client.from('check_ins').select('photo_path').eq('user_id', userId)
        .in('photo_path', page.map(file => file.path));
      if (saved.error || !saved.data) return null;
      for (const row of saved.data) used.add(row.photo_path);
      uploads.push(...page);
    }
    if (data.length < 50) break;
  }
  // Retries can upload identical files under different UUIDs. Keep both in
  // storage, but offer only one copy unless one is already saved.
  const tags = new Set(uploads.filter(file => used.has(file.path) && file.tag).map(file => file.tag));
  const pending = [];
  for (const { path, tag } of uploads) {
    if (used.has(path) || (tag && tags.has(tag))) continue;
    if (tag) tags.add(tag);
    pending.push(path);
  }
  return pending.slice(0, 12);
}
