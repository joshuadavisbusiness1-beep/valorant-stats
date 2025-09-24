// Search players by name or accept a numeric id directly
export default async function handler(req, res) {
  const token = process.env.PANDASCORE_API_KEY;
  const { name, id } = req.query;
  if (!token) return res.status(500).json({ error: 'PANDASCORE_API_KEY not set' });

  try {
    if (id) {
      const r = await fetch(`https://api.pandascore.co/players/${encodeURIComponent(id)}?token=${encodeURIComponent(token)}`);
      const data = await r.json();
      if (!r.ok) return res.status(r.status).json(data);
      return res.status(200).json({ players: [{ id: data.id, name: data.name, image_url: data.image_url || null }] });
    }
    if (!name) return res.status(400).json({ error: 'name or id required' });
    const r = await fetch(`https://api.pandascore.co/players?search[name]=${encodeURIComponent(name)}&per_page=5&token=${encodeURIComponent(token)}`);
    const data = await r.json();
    if (!r.ok) return res.status(r.status).json(data);
    const slim = Array.isArray(data) ? data.map(p => ({ id: p.id, name: p.name, image_url: p.image_url || null })) : [];
    return res.status(200).json({ players: slim });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
