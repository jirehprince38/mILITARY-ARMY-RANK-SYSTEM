"use client";

import { useEffect, useMemo, useState } from "react";

type Rank = { code: string; name: string; tier: string; sort_order: number };
type Player = { roblox_user_id: number; username: string; display_name: string; rank_code: string; rank_name: string; tier: string };

export default function Home() {
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [players, setPlayers] = useState<Player[]>([]);
  const [ranks, setRanks] = useState<Rank[]>([]);
  const [username, setUsername] = useState("");
  const [rankCode, setRankCode] = useState("RCT");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/admin/players", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setPlayers(data.players); setRanks(data.ranks);
      if (data.ranks.length) setRankCode(data.ranks[0].code);
      setAuthenticated(true);
    } else setAuthenticated(false);
    setReady(true);
  }
  useEffect(() => { void load(); }, []);

  async function login(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMessage("");
    const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    setBusy(false);
    if (!res.ok) { setMessage("Incorrect password."); return; }
    setPassword(""); await load();
  }
  async function assign(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMessage("");
    const res = await fetch("/api/admin/players", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, rankCode }) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setMessage(data.error || "Unable to assign rank."); return; }
    setMessage(`Updated @${data.player.username} to ${rankCode}.`);
    setUsername(""); await load();
  }
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthenticated(false); setPlayers([]); setRanks([]);
  }

  const filtered = useMemo(() => players.filter(p => `${p.username} ${p.display_name} ${p.rank_name}`.toLowerCase().includes(search.toLowerCase())), [players, search]);
  if (!ready) return <main className="center"><div className="loader">USMA</div><p>Loading secure dashboard…</p></main>;

  if (!authenticated) return <main className="login-wrap">
    <section className="login-card">
      <div className="crest">U</div><p className="eyebrow">UNITED STATES MILITARY ACADEMY</p>
      <h1>Rank Management</h1><p className="muted">Authorized personnel only</p>
      <form onSubmit={login} className="stack">
        <label>Admin password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" /></label>
        <button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
      {message && <p className="notice">{message}</p>}
    </section>
  </main>;

  return <main className="shell">
    <header className="topbar"><div className="brand"><div className="mini-crest">U</div><div><b>USMA</b><span>RANK MANAGEMENT SYSTEM</span></div></div><button className="ghost" onClick={logout}>Sign out</button></header>
    <section className="hero"><p className="eyebrow">PERSONNEL COMMAND</p><h1>Command Dashboard</h1><p className="muted">Manage player records and assign official in-game ranks.</p></section>
    <section className="stats"><div className="stat"><span>REGISTERED PERSONNEL</span><strong>{players.length}</strong></div><div className="stat"><span>AVAILABLE RANKS</span><strong>{ranks.length || 28}</strong></div><div className="stat"><span>RANK SYSTEM</span><strong>USMA</strong></div></section>
    <section className="panel">
      <div className="panel-head"><div><p className="eyebrow">PERSONNEL ACTION</p><h2>Assign a rank</h2></div></div>
      <form className="assign-form" onSubmit={assign}>
        <label>Roblox username<input value={username} onChange={e => setUsername(e.target.value)} placeholder="Enter exact Roblox username" required minLength={3} maxLength={20} /></label>
        <label>New rank<select value={rankCode} onChange={e => setRankCode(e.target.value)}>{ranks.map(r => <option key={r.code} value={r.code}>{r.sort_order}. {r.name} ({r.code})</option>)}</select></label>
        <button disabled={busy}>{busy ? "Saving…" : "Save rank"}</button>
      </form>
      {message && <p className="notice">{message}</p>}
    </section>
    <section className="panel">
      <div className="panel-head"><div><p className="eyebrow">ROSTER DATABASE</p><h2>Personnel records</h2></div><span className="count">{players.length} RECORDS</span></div>
      <input className="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search username or rank…" />
      <div className="table-wrap"><table><thead><tr><th>PLAYER</th><th>ROBLOX USER ID</th><th>RANK</th><th>BRANCH</th></tr></thead><tbody>
        {filtered.map(p => <tr key={p.roblox_user_id}><td><b>{p.display_name || p.username}</b><small>@{p.username}</small></td><td>{p.roblox_user_id}</td><td><span className="rank-pill">{p.rank_code}</span> {p.rank_name}</td><td>{p.tier}</td></tr>)}
        {!filtered.length && <tr><td colSpan={4} className="empty">No personnel records found.</td></tr>}
      </tbody></table></div>
    </section>
    <footer>USMA RANK MANAGEMENT SYSTEM <span>•</span> Secure personnel administration</footer>
  </main>;
}
