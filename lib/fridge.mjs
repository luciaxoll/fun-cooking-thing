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

// Compare storage with the whole journal, including dishes on older pages.
export async function pendingPhotos(client, userId) {
  const folder = userId + '/dishes';
  const { data, error } = await client.storage.from('player-photos').list(folder, {
    limit: 25, sortBy: { column: 'created_at', order: 'desc' }
  });
  if (error || !data) return null;
  const uploads = data.filter(file => file.id && /^[a-f0-9-]{36}\.(jpg|png|webp)$/i.test(file.name))
    .map(file => ({ path: folder + '/' + file.name, tag: file.metadata?.eTag }));
  const paths = uploads.map(file => file.path);
  if (!paths.length) return [];
  const saved = await client.from('check_ins').select('photo_path').eq('user_id', userId).in('photo_path', paths);
  if (saved.error || !saved.data) return null;
  const used = new Set(saved.data.map(row => row.photo_path));
  // Retries can upload identical files under different UUIDs. Keep both in
  // storage, but offer only the newest copy unless one is already saved.
  const tags = new Set(uploads.filter(file => used.has(file.path) && file.tag).map(file => file.tag));
  const pending = [];
  for (const { path, tag } of uploads) {
    if (used.has(path) || (tag && tags.has(tag))) continue;
    if (tag) tags.add(tag);
    pending.push(path);
  }
  return pending;
}
