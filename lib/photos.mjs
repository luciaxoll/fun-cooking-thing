const types = new Map([['image/jpeg','jpg'], ['image/png','png'], ['image/webp','webp']]);
export const photoAccept = [...types.keys()].join(',');
export const maxBytes = 5 * 1024 * 1024;
export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function inspectPhoto(file) {
  const extension = types.get(file?.type);
  if (!file?.size) return { error: 'Choose a photo first.' };
  if (!extension) return { error: 'Choose a JPEG, PNG or WebP photo. Export HEIC photos as JPEG first.' };
  if (file.size > maxBytes) return { error: 'Choose a smaller photo (5 MB or less).' };
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const starts = (...values) => values.every((value,i) => bytes[i] === value);
  const matches = {
    jpg: starts(255,216,255),
    png: starts(137,80,78,71,13,10,26,10),
    webp: starts(82,73,70,70) && String.fromCharCode(...bytes.slice(8)) === 'WEBP'
  };
  return matches[extension] ? { extension } : { error: 'The photo does not match its file type.' };
}

export function dishPath(userId, submissionId, extension) {
  if (!uuid.test(submissionId) || ![...types.values()].includes(extension)) return null;
  return userId + '/dishes/' + submissionId + '.' + extension;
}

export function validDishFile(name) {
  const [id, extension, ...extra] = String(name).split('.');
  return uuid.test(id) && ['jpg','png','webp'].includes(extension) && !extra.length;
}

export function ownDishPhoto(path, userId) {
  const prefix = userId + '/dishes/';
  return typeof path === 'string' && path.startsWith(prefix) && validDishFile(path.slice(prefix.length));
}
