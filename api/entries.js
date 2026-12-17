// POST /api/entries  { password }            -> list all replies
// POST /api/entries  { password, remove: id } -> delete one reply
const { redis, passwordOk, body, KEY } = require('./_store');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const b = body(req);
  if (!process.env.ADMIN_PASSWORD) return res.status(500).json({ error: 'ADMIN_PASSWORD is not set on Vercel.' });
  if (!passwordOk(b.password)) {
    await new Promise(r => setTimeout(r, 800)); // slow down guessing
    return res.status(401).json({ error: 'Wrong password.' });
  }

  try {
    if (b.remove) await redis(['HDEL', KEY, String(b.remove)]);
    const flat = (await redis(['HGETALL', KEY])) || [];
    const entries = [];
    for (let i = 1; i < flat.length; i += 2) {
      try { entries.push(JSON.parse(flat[i])); } catch {}
    }
    entries.sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
    return res.status(200).json({ entries });
  } catch (e) {
    console.error(e);
    const msg = e.message === 'storage-not-configured'
      ? 'Storage is not connected yet (add Upstash Redis in Vercel → Storage).'
      : 'Could not load replies.';
    return res.status(500).json({ error: msg });
  }
};
