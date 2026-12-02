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
  division_name?: string | null;
};

export default function Home() {
  const [ready, setReady] = useState(false);
  const [players, setPlayers] = useState<Player[]>([]);
  const [ranks, setRanks] = useState<Rank[]>([]);
  const [username, setUsername] = useState("");
  const [rankCode, setRankCode] = useState("CIVILIAN");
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
      setMessage(`Saved @${data.player.username} as ${data.player.rankName} (${data.player.rankCode}) — ${data.player.divisionName}.`);
      setUsername("");
      setRankCode("CIVILIAN");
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
      setMessage(`@${data.player.username} is now ${data.player.rankName} (${data.player.rankCode}) — ${data.player.divisionName}.`);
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
        <div><b>USMA</b><span>UNITED STATES OF ARMY ACADEMY</span></div>
      </div>
    </header>

    <section className="hero">
      <p className="eyebrow">PERSONNEL COMMAND</p>
      <h1>United States of Army Academy</h1>
      <p className="muted">Register trainees as CIVILIAN / USAF. After reviewing the instructor's proof, promote them to Recruit (RC) / USMA.</p>
    </section>

    <section className="stats">
      <div className="stat"><span>REGISTERED PERSONNEL</span><strong>{players.length}</strong></div>
      <div className="stat"><span>AVAILABLE RANKS / STATUS</span><strong>{ranks.length}</strong></div>
      <div className="stat"><span>AWAITING TRAINING / APPROVAL</span><strong>{players.filter(p => p.rank_code === "CIVILIAN").length}</strong></div>
    </section>

    <section className="panel">
      <div className="panel-head">
        <div><p className="eyebrow">PERSONNEL ACTION</p><h2>Add / update personnel</h2></div>
      </div>
      <form className="assign-form simple-form" onSubmit={assign}>
        <label>Player name (Roblox username)
          <input value={username} onChange={e => setUsername(e.target.value)} placeholder="Enter exact Roblox username" required minLength={3} maxLength={20} />
        </label>
        <label>Initial status
          <select value={rankCode} onChange={e => setRankCode(e.target.value)}>
            {ranks.map(r => <option key={r.code} value={r.code}>{r.sort_order === 0 ? "Pre-enlistment" : r.sort_order + "."} {r.name} ({r.code})</option>)}
          </select>
        </label>
        <button disabled={busy || !ranks.length || !username.trim()}>{busy ? "Saving…" : "Save personnel"}</button>
      </form>
      {message && <p className="notice">{message}</p>}
      <p className="muted">Default is CIVILIAN / USAF. You review the instructor's screenshot yourself, then use Promote to approve the trainee as Recruit (RC) / USMA.</p>
    </section>

    <section className="panel">
      <div className="panel-head">
        <div><p className="eyebrow">ROSTER DATABASE</p><h2>Personnel records</h2></div>
        <span className="count">{players.length} RECORDS</span>
      </div>
      <input className="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, rank, or division…" />
      <div className="table-wrap">
        <table>
          <thead><tr><th>PERSONNEL</th><th>RANK / DIVISION</th><th>ACTIONS</th></tr></thead>
          <tbody>
            {filtered.map(p => <tr key={p.roblox_user_id}>
              <td><b>{p.display_name || p.username}</b><small>@{p.username}</small></td>
              <td><span className="rank-pill">{p.rank_name} ({p.rank_code})</span><small>{p.division_name || "No division"}</small></td>
              <td><div className="rank-actions">
                <button type="button" disabled={busy || p.rank_code === "GA"} onClick={() => changeRank(p, "promote")}>{p.rank_code === "CIVILIAN" ? "Approve → Recruit" : "Promote"}</button>
                <button type="button" className="secondary" disabled={busy || p.rank_code === "CIVILIAN"} onClick={() => changeRank(p, "demote")}>Demote</button>
              </div></td>
            </tr>)}
            {!filtered.length && <tr><td colSpan={3} className="empty">No personnel records found.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>

    <footer>UNITED STATES OF ARMY ACADEMY <span>•</span> RANK MANAGEMENT SYSTEM</footer>
  </main>;
}
