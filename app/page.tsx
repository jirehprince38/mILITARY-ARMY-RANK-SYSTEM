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
  division_name: string | null;
  division_rank: string | null;
  division_logo: string | null;
};

export default function Home() {
  const [ready, setReady] = useState(false);
  const [players, setPlayers] = useState<Player[]>([]);
  const [ranks, setRanks] = useState<Rank[]>([]);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [rankCode, setRankCode] = useState("RCT");
  const [divisionName, setDivisionName] = useState("");
  const [divisionRank, setDivisionRank] = useState("");
  const [divisionLogo, setDivisionLogo] = useState("");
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
        body: JSON.stringify({ username, displayName, rankCode, divisionName, divisionRank, divisionLogo })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to save player.");
      setMessage(`Saved @${data.player.username}: ${data.player.rankCode}${data.player.divisionName ? " • " + data.player.divisionName : ""}.`);
      setUsername("");
      setDisplayName("");
      setDivisionName("");
      setDivisionRank("");
      setDivisionLogo("");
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
    `${p.username} ${p.display_name || ""} ${p.rank_name} ${p.division_name || ""}`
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
      <p className="muted">Manage player identity, military rank, and division assignments.</p>
    </section>

    <section className="stats">
      <div className="stat"><span>REGISTERED PERSONNEL</span><strong>{players.length}</strong></div>
      <div className="stat"><span>AVAILABLE RANKS</span><strong>{ranks.length || 28}</strong></div>
      <div className="stat"><span>CONNECTED DIVISIONS</span><strong>{new Set(players.map(p => p.division_name).filter(Boolean)).size}</strong></div>
    </section>

    <section className="panel">
      <div className="panel-head">
        <div><p className="eyebrow">PERSONNEL ACTION</p><h2>Register / update personnel</h2></div>
      </div>
      <form className="assign-form" onSubmit={assign}>
        <label>Roblox username
          <input value={username} onChange={e => setUsername(e.target.value)} placeholder="Exact Roblox username" required minLength={3} maxLength={20} />
        </label>
        <label>Display name
          <input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Optional — defaults to Roblox display name" maxLength={40} />
        </label>
        <label>Military rank
          <select value={rankCode} onChange={e => setRankCode(e.target.value)}>
            {ranks.map(r => <option key={r.code} value={r.code}>{r.sort_order}. {r.name} ({r.code})</option>)}
          </select>
        </label>
        <label>Division name
          <input value={divisionName} onChange={e => setDivisionName(e.target.value)} placeholder="e.g. TRADOC or FORSCOM" maxLength={50} />
        </label>
        <label>Division rank / role
          <input value={divisionRank} onChange={e => setDivisionRank(e.target.value)} placeholder="e.g. Director, Commander" maxLength={60} />
        </label>
        <label>Division logo
          <input value={divisionLogo} onChange={e => setDivisionLogo(e.target.value)} placeholder="rbxassetid://123456789 (optional)" maxLength={300} />
        </label>
        <button disabled={busy || !ranks.length}>{busy ? "Saving…" : "Save personnel"}</button>
      </form>
      {message && <p className="notice">{message}</p>}
      <p className="muted">Use the exact Roblox username. The website resolves the account ID automatically; you do not need to enter a UserId.</p>
    </section>

    <section className="panel">
      <div className="panel-head">
        <div><p className="eyebrow">ROSTER DATABASE</p><h2>Personnel records</h2></div>
        <span className="count">{players.length} RECORDS</span>
      </div>
      <input className="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, username, rank, or division…" />
      <div className="table-wrap">
        <table>
          <thead><tr><th>PERSONNEL</th><th>RANK</th><th>DIVISION</th><th>DIVISION ROLE</th><th>ACTIONS</th></tr></thead>
          <tbody>
            {filtered.map(p => <tr key={p.roblox_user_id}>
              <td><b>{p.display_name || p.username}</b><small>@{p.username}</small></td>
              <td><span className="rank-pill">{p.rank_code}</span> {p.rank_name}</td>
              <td>{p.division_name || "Unassigned"}</td>
              <td>{p.division_rank || "—"}</td>
              <td><div className="rank-actions">
                <button type="button" disabled={busy || p.rank_code === ranks[0]?.code} onClick={() => changeRank(p, "promote")}>Promote</button>
                <button type="button" className="secondary" disabled={busy || p.rank_code === ranks[ranks.length - 1]?.code} onClick={() => changeRank(p, "demote")}>Demote</button>
              </div></td>
            </tr>)}
            {!filtered.length && <tr><td colSpan={5} className="empty">No personnel records found.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>

    <footer>USMA RANK MANAGEMENT SYSTEM <span>•</span> Personnel and division administration</footer>
  </main>;
}
