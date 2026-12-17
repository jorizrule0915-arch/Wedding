// POST /api/rsvp  { name, attend, message, website }
const { redis, body, KEY } = require('./_store');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const b = body(req);
  if (b.website) return res.status(200).json({ ok: true }); // honeypot: bots fill hidden field

  const name = String(b.name || '').replace(/\s+/g, ' ').trim().slice(0, 100);
  const attend = b.attend === 'attending' || b.attend === 'declining' ? b.attend : '';
  const message = String(b.message || '').trim().slice(0, 500);

  if (name.length < 2) return res.status(400).json({ error: 'Please enter your full name.' });
  if (!attend) return res.status(400).json({ error: 'Please choose whether you will attend.' });

  // Same name = same guest: a second reply updates the first instead of duplicating it.
  const id = name.toLowerCase().replace(/[^a-z0-9ñ]+/g, '-').replace(/^-|-$/g, '') || 'guest';

  try {
    const prev = await redis(['HGET', KEY, id]);
    const old = prev ? JSON.parse(prev) : null;
    const now = new Date().toISOString();
    const entry = { id, name, attend, message, created: old ? old.created : now, updated: now };
    await redis(['HSET', KEY, id, JSON.stringify(entry)]);
    return res.status(200).json({ ok: true, updated: !!old });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Sorry, we could not save your reply. Please try again later.' });
  }
};
