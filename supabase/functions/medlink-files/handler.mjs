const headers = {
  'Access-Control-Allow-Origin': 'https://medlink-staging-a90e4b.web.app',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type, x-operation, x-file',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff'
};
const reply = (status, body = null) => new Response(body, { status, headers });
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const signatures = new Map([
  ['image/jpeg', [255,216,255]], ['image/png', [137,80,78,71,13,10,26,10]],
  ['application/pdf', [37,80,68,70,45]]
]);

export async function handle(req, verify, bucket) {
  if (req.method === 'OPTIONS') return reply(204);
  if (req.method !== 'POST') return reply(405);
  const bearer = req.headers.get('authorization')?.match(/^Bearer (\S+)$/);
  if (!bearer) return reply(401);
  let claims;
  try { claims = await verify(bearer[1]); } catch { return reply(401); }
  if (claims.email_verified !== true || !/^[a-zA-Z0-9_-]{1,128}$/.test(claims.sub || '')) return reply(403);
  const root = 'patients/' + claims.sub + '/';
  const op = req.headers.get('x-operation');
  try {
    if (op === 'list') {
      const items = [];
      for (let offset = 0; ; offset += 100) {
        const { data, error } = await bucket.list(root + 'reports', { limit: 100, offset, sortBy: {column:'name', order:'asc'} });
        if (error) return reply(502);
        for (const file of data) {
          const key = file.name.slice(0, 36);
          if (!uuid.test(key) || file.name[36] !== '.') continue;
          const encoded = file.name.slice(37).replaceAll('-', '+').replaceAll('_', '/');
          const name = new TextDecoder().decode(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)));
          items.push({ id: key + '-' + name, name });
        }
        if (data.length < 100) break;
      }
      return reply(200, JSON.stringify(items));
    }
    let id;
    try { id = decodeURIComponent(req.headers.get('x-file') || ''); } catch { return reply(400); }
    const photo = id.startsWith('photo-');
    const key = photo ? id.slice(6) : id.slice(0,36);
    if (!uuid.test(key) || (!photo && (id[36] !== '-' || id.length > 157 || /[/\\\x00-\x1f]/.test(id)))) return reply(400);
    // Storage listings can omit custom metadata. Keep the UTF-8 name in the private key.
    const suffix = photo ? '' : btoa(String.fromCharCode(...new TextEncoder().encode(id.slice(37))))
      .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
    const path = root + (photo ? 'profile/' + id : 'reports/' + key + '.' + suffix);
    if (op === 'read') {
      const { data, error } = await bucket.download(path);
      return error ? reply(502) : reply(200, data);
    }
    if (op === 'delete') {
      const { error } = await bucket.remove([path]);
      return reply(error ? 502 : 204);
    }
    if (op !== 'upload') return reply(400);
    const contentType = req.headers.get('content-type');
    const signature = signatures.get(contentType);
    if (!signature || (photo && contentType === 'application/pdf')) return reply(415);
    const limit = (photo ? 5 : 10) * 1024 * 1024;
    const length = Number(req.headers.get('content-length'));
    if (!Number.isSafeInteger(length) || length < 1 || length > limit) return reply(413);
    const bytes = new Uint8Array(await req.arrayBuffer());
    if (bytes.length !== length || !signature.every((v,i) => bytes[i] === v)) return reply(415);
    const { error } = await bucket.upload(path, bytes, {
      contentType, upsert: false, cacheControl: '0'
    });
    if (error && (photo || String(error.statusCode) !== '409')) return reply(502);
    return reply(204);
  } catch { return reply(502); }
}
