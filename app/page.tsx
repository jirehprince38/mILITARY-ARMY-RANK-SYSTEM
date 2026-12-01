"use client";

import { useEffect, useMemo, useState } from "react";

type Rank = { code: string; name: string; tier: string; sort_order: number };
type Player = {
  roblox_user_id: number;
  username: string;
  display_name: string;
  rank_code: string;
  rank_name: string;
  tier: string;
};

export default function Home() {
  const [ready, setReady] = useState(false);
  const [players, setPlayers] = useState<Player[]>([]);
  const [ranks, setRanks] = useState<Rank[]>([]);
  const [username, setUsername] = useState("");
  const [rankCode, setRankCode] = useState("RCT");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const res = await fetch("/api/admin/players", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load personnel.");
      setPlayers(data.players || []);
      setRanks(data.ranks || []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load personnel.");
    } finally {
      setReady(true);
    }
  }

  useEffect(() => { void load(); }, []);

  async function assign(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/players", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, rankCode })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to save player.");
      setMessage(`Saved @${data.player.username} as ${data.player.rankName} (${data.player.rankCode}).`);
      setUsername("");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save player.");
    } finally {
      setBusy(false);
    }
  }

  async function changeRank(player: Player, action: "promote" | "demote") {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/players", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: player.roblox_user_id, action })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to change rank.");
      setMessage(`@${data.player.username} is now ${data.player.rankName} (${data.player.rankCode}).`);
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to change rank.");
    } finally {
      setBusy(false);
    }
  }

  const filtered = useMemo(() => players.filter(p =>
    `${p.username} ${p.display_name || ""} ${p.rank_name}`
      .toLowerCase().includes(search.toLowerCase())
  ), [players, search]);

  if (!ready) return <main className="center"><div className="loader">USMA</div><p>Loading secure dashboard…</p></main>;

  return <main className="shell">
    <header className="topbar">
      <div className="brand">
        <div className="mini-crest">U</div>
        <div><b>USMA</b><span>RANK MANAGEMENT SYSTEM</span></div>
      </div>
    </header>

    <section className="hero">
      <p className="eyebrow">PERSONNEL COMMAND</p>
      <h1>Command Dashboard</h1>
      <p className="muted">Add a Roblox player and assign their military rank.</p>
    </section>

    <section className="stats">
      <div className="stat"><span>REGISTERED PERSONNEL</span><strong>{players.length}</strong></div>
      <div className="stat"><span>AVAILABLE RANKS</span><strong>{ranks.length || 28}</strong></div>
    </section>

    <section className="panel">
      <div className="panel-head">
        <div><p className="eyebrow">PERSONNEL ACTION</p><h2>Add / update personnel</h2></div>
      </div>
      <form className="assign-form simple-form" onSubmit={assign}>
        <label>Player name (Roblox username)
          <input value={username} onChange={e => setUsername(e.target.value)} placeholder="Enter exact Roblox username" required minLength={3} maxLength={20} />
        </label>
        <label>Military rank
          <select value={rankCode} onChange={e => setRankCode(e.target.value)}>
            {ranks.map(r => <option key={r.code} value={r.code}>{r.sort_order}. {r.name} ({r.code})</option>)}
          </select>
        </label>
        <button disabled={busy || !ranks.length || !username.trim()}>{busy ? "Saving…" : "Save personnel"}</button>
      </form>
      {message && <p className="notice">{message}</p>}
      <p className="muted">Only the Roblox username and rank are needed. The website finds the account automatically.</p>
    </section>

    <section className="panel">
      <div className="panel-head">
        <div><p className="eyebrow">ROSTER DATABASE</p><h2>Personnel records</h2></div>
        <span className="count">{players.length} RECORDS</span>
      </div>
      <input className="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or rank…" />
      <div className="table-wrap">
        <table>
          <thead><tr><th>PERSONNEL</th><th>RANK</th><th>ACTIONS</th></tr></thead>
          <tbody>
            {filtered.map(p => <tr key={p.roblox_user_id}>
              <td><b>{p.display_name || p.username}</b><small>@{p.username}</small></td>
              <td><span className="rank-pill">{p.rank_code}</span> {p.rank_name}</td>
              <td><div className="rank-actions">
                <button type="button" disabled={busy || p.rank_code === ranks[0]?.code} onClick={() => changeRank(p, "promote")}>Promote</button>
                <button type="button" className="secondary" disabled={busy || p.rank_code === ranks[ranks.length - 1]?.code} onClick={() => changeRank(p, "demote")}>Demote</button>
              </div></td>
            </tr>)}
            {!filtered.length && <tr><td colSpan={3} className="empty">No personnel records found.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>

    <footer>USMA RANK MANAGEMENT SYSTEM <span>•</span> Personnel rank administration</footer>
  </main>;
}
