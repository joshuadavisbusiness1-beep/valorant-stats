import { useState } from 'react';

export default function Home() {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [player, setPlayer] = useState(null);
  const [matches, setMatches] = useState([]);
  const [candidates, setCandidates] = useState([]);

  const isNumeric = (s) => /^\d+$/.test(String(s || '').trim());

  async function onFetch() {
    setError(''); setPlayer(null); setMatches([]); setCandidates([]);
    const q = input.trim(); if (!q) return;
    setLoading(true);
    try {
      let id = q;
      if (!isNumeric(q)) {
        const r = await fetch(`/api/search?name=${encodeURIComponent(q)}`);
        const data = await r.json();
        if (!r.ok || data.error) throw new Error(data?.error || 'Search failed');
        const list = data.players || [];
        if (list.length === 0) throw new Error('No players found');
        if (list.length > 1) { setCandidates(list); return; }
        id = list[0].id;
      }
      await fetchById(id);
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setLoading(false);
    }
  }

  async function fetchById(id) {
    const r = await fetch(`/api/player?id=${encodeURIComponent(id)}`);
    const data = await r.json();
    if (!r.ok || data.error) { setError(data?.error || 'Fetch failed'); return; }
    setPlayer(data.player); setMatches(data.matches || []); setCandidates([]);
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto p-6">
        <h1 className="text-3xl font-semibold text-center mb-6">Valorant Player Stats</h1>

        <div className="flex gap-3 mb-6">
          <input
            className="flex-1 rounded border border-gray-300 px-4 py-2"
            placeholder="Enter player name or ID (e.g., tenz or 48577)"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button
            onClick={onFetch}
            disabled={loading}
            className="rounded bg-blue-600 text-white px-4 py-2 disabled:opacity-60"
          >
            {loading ? 'Fetching…' : 'Fetch'}
          </button>
        </div>

        {error && <div className="mb-6 rounded border border-red-200 bg-red-50 px-4 py-3 text-red-700">{error}</div>}

        {candidates.length > 1 && (
          <div className="mb-6 rounded border bg-white p-4">
            <p className="mb-3 font-medium">Multiple players found — choose one:</p>
            <ul className="space-y-2">
              {candidates.map(c => (
                <li key={c.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {c.image_url && <img src={c.image_url} alt={c.name} className="h-8 w-8 rounded" />}
                    <span>{c.name}</span>
                  </div>
                  <button onClick={() => fetchById(c.id)} className="text-blue-600 hover:underline">
                    Use ID {c.id}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {player && (
          <div className="mb-6 rounded border bg-white p-4">
            <div className="flex items-center gap-4">
              {player.image_url && <img src={player.image_url} alt={player.name} className="h-16 w-16 rounded" />}
              <div>
                <h2 className="text-xl font-semibold">{player.name}</h2>
                {player.current_team?.name && <p className="text-gray-600">{player.current_team.name}</p>}
              </div>
            </div>
          </div>
        )}

        {matches.length > 0 && (
          <div className="rounded border bg-white">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b bg-gray-100">
                  <tr>
                    <th className="px-4 py-2">Date</th>
                    <th className="px-4 py-2">Opponent</th>
                    <th className="px-4 py-2">Result</th>
                    <th className="px-4 py-2">Score</th>
                    <th className="px-4 py-2">K/D</th>
                  </tr>
                </thead>
                <tbody>
                  {matches.map((m) => {
                    const date = m.begin_at ? new Date(m.begin_at).toLocaleString() : '—';
                    const opponents = (m.opponents || []).map(o => o?.opponent?.name).filter(Boolean).join(' vs ') || (m.name || '—');
                    const score = (m.results && m.results.length > 0)
                      ? `${m.results[0].score} - ${m.results[1]?.score ?? ''}`.trim()
                      : '—';
                    const result = m.winner ? 'W' : 'L';
                    return (
                      <tr key={m.id} className="border-b last:border-0">
                        <td className="px-4 py-2">{date}</td>
                        <td className="px-4 py-2">{opponents}</td>
                        <td className="px-4 py-2">{result}</td>
                        <td className="px-4 py-2">{score}</td>
                        <td className="px-4 py-2">{typeof m.__kd === 'number' ? m.__kd.toFixed(2) : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
