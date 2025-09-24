// Returns player info and last 10 matches (team-based fallbacks). Enriches K/D when available.
export default async function handler(req, res) {
  const { id } = req.query;
  const token = process.env.PANDASCORE_API_KEY;
  if (!token) return res.status(500).json({ error: 'PANDASCORE_API_KEY not set' });
  if (!id)   return res.status(400).json({ error: 'Player id is required' });

  const BASE = 'https://api.pandascore.co';
  const qs = (obj = {}) => new URLSearchParams({ token, ...obj }).toString();

  async function getJson(url) {
    const r = await fetch(url);
    const txt = await r.text();
    try { return { ok: r.ok, status: r.status, data: JSON.parse(txt) }; }
    catch { return { ok: r.ok, status: r.status, data: txt }; }
  }

  async function fetchKDForMatch(matchId, playerId) {
    const candidates = [
      `${BASE}/valorant/matches/${matchId}/players?${qs()}`,
      `${BASE}/matches/${matchId}/players?${qs({ 'filter[videogame]': 'valorant' })}`,
      `${BASE}/matches/${matchId}?${qs()}`
    ];
    for (const url of candidates) {
      const r = await getJson(url);
      if (!r.ok) continue;
      if (Array.isArray(r.data)) {
        const me = r.data.find(p => String(p.player?.id ?? p.id) === String(playerId));
        if (me && (me.kills != null || me.deaths != null)) {
          const kills = Number(me.kills ?? 0);
          const deaths = Number(me.deaths ?? 0);
          const kd = deaths === 0 ? kills : (kills / deaths);
          return { kills, deaths, kd: Number(kd.toFixed(2)) };
        }
      }
      if (r.data && typeof r.data === 'object') {
        const lists = []
          .concat(r.data.players ?? [])
          .concat(r.data.players_stats ?? [])
          .concat(r.data.participants ?? []);
        const me = lists.find(p => String(p.player?.id ?? p.id) === String(playerId));
        if (me && (me.kills != null || me.deaths != null)) {
          const kills = Number(me.kills ?? 0);
          const deaths = Number(me.deaths ?? 0);
          const kd = deaths === 0 ? kills : (kills / deaths);
          return { kills, deaths, kd: Number(kd.toFixed(2)) };
        }
      }
    }
    return null;
  }

  async function tryTeamMatches(teamId) {
    const routes = [
      `${BASE}/valorant/teams/${teamId}/matches?${qs({ per_page: '10', sort: '-begin_at' })}`,
      `${BASE}/teams/${teamId}/matches?${qs({ 'filter[videogame]': 'valorant', per_page: '10', sort: '-begin_at' })}`,
      `${BASE}/matches?${qs({ 'filter[opponent_ids]': String(teamId), 'filter[videogame]': 'valorant', per_page: '10', sort: '-begin_at' })}`,
    ];
    for (const url of routes) {
      const r = await getJson(url);
      if (r.ok && Array.isArray(r.data)) return r.data;
    }
    return null;
  }

  try {
    const playerResp = await getJson(`${BASE}/players/${id}?${qs()}`);
    if (!playerResp.ok) {
      return res.status(playerResp.status).json({ error: 'Player fetch failed', detail: playerResp.data });
    }
    const player = playerResp.data;

    let teamId = player?.current_team?.id ?? null;
    if (!teamId) {
      const teamsResp = await getJson(`${BASE}/players/${id}/teams?${qs({ per_page: '5', sort: '-modified_at' })}`);
      if (teamsResp.ok && Array.isArray(teamsResp.data) && teamsResp.data.length) {
        const candidate = teamsResp.data.find(t => t?.id);
        if (candidate) teamId = candidate.id;
      }
    }

    if (!teamId) {
      return res.status(200).json({
        player,
        matches: [],
        note: 'This player has no current or recent team on record; K/D and matches unavailable with current API access.',
      });
    }

    let matches = await tryTeamMatches(teamId);
    if (!matches) {
      return res.status(200).json({
        player,
        matches: [],
        note: 'Could not fetch matches for this team with your API access.',
      });
    }

    const chunkSize = 4;
    for (let i = 0; i < matches.length; i += chunkSize) {
      const chunk = matches.slice(i, i + chunkSize);
      const stats = await Promise.all(
        chunk.map(m => fetchKDForMatch(m.id, id).catch(() => null))
      );
      stats.forEach((s, idx) => {
        if (s) {
          const target = chunk[idx];
          target.__kd = s.kd;
          target.__kills = s.kills;
          target.__deaths = s.deaths;
        }
      });
    }

    return res.status(200).json({ player, matches, teamUsed: teamId });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
