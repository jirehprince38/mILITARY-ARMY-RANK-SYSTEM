"use client";

import { useEffect, useMemo, useState } from "react";

type Rank = { code: string; name: string; tier: string; sort_order: number };
type DivisionRank = { code: string; name: string };
type DivisionTrack = { code: string; name: string; ranks: DivisionRank[] };
type Player = {
  roblox_user_id: number;
  username: string;
  display_name: string;
  rank_code: string;
  rank_name: string;
  tier: string;
  division_name?: string | null;
  subdivision_name?: string | null;
  division_rank?: string | null;
};

const tracks: DivisionTrack[] = [
  { code: "MAIN", name: "USME Main Division", ranks: [
    {code:"PDI",name:"Probationary Drill Instructor"},{code:"JDI",name:"Junior Drill Instructor"},
    {code:"ADI",name:"Assistant Drill Instructor"},{code:"DI",name:"Drill Instructor"},
    {code:"SDI",name:"Senior Drill Instructor"},{code:"CDI",name:"Chief Drill Instructor"},
    {code:"MDI",name:"Master Drill Instructor"},{code:"SI",name:"Senior Instructor"},
    {code:"CI",name:"Chief Instructor"},{code:"IS",name:"Instructor Supervisor"},
    {code:"CSI",name:"Chief Supervisor of Instruction"},{code:"ADE",name:"Assistant Director of Education"},
    {code:"DDE",name:"Deputy Director of Education"},{code:"DE",name:"Director of Education"},
    {code:"CDE",name:"Chief Director of Education"}
  ]},
  { code: "LM", name: "Logistics Management", ranks: [
    {code:"LT",name:"Logistics Trainee"},{code:"JLA",name:"Junior Logistics Assistant"},
    {code:"LA",name:"Logistics Assistant"},{code:"SLA",name:"Senior Logistics Assistant"},
    {code:"JLO",name:"Junior Logistics Officer"},{code:"LO",name:"Logistics Officer"},
    {code:"SLO",name:"Senior Logistics Officer"},{code:"LS",name:"Logistics Supervisor"},
    {code:"SLS",name:"Senior Logistics Supervisor"},{code:"ACOL",name:"Assistant Chief of Logistics"},
    {code:"DCOL",name:"Deputy Chief of Logistics"},{code:"COL",name:"Chief of Logistics"},
    {code:"DOL",name:"Director of Logistics"}
  ]},
  { code: "RS", name: "Recruitment Sector", ranks: [
    {code:"RT",name:"Recruitment Trainee"},{code:"JR",name:"Junior Recruiter"},
    {code:"R",name:"Recruiter"},{code:"SR",name:"Senior Recruiter"},
    {code:"RO",name:"Recruitment Officer"},{code:"SRO",name:"Senior Recruitment Officer"},
    {code:"RE",name:"Recruitment Evaluator"},{code:"RS",name:"Recruitment Supervisor"},
    {code:"SRS",name:"Senior Recruitment Supervisor"},{code:"ACR",name:"Assistant Chief Recruiter"},
    {code:"DCR",name:"Deputy Chief Recruiter"},{code:"CR",name:"Chief Recruiter"},
    {code:"DOR",name:"Director of Recruitment"}
  ]},
  { code: "SD", name: "Security Department", ranks: [
    {code:"ST",name:"Security Trainee"},{code:"JSO",name:"Junior Security Officer"},
    {code:"SO",name:"Security Officer"},{code:"SSO",name:"Senior Security Officer"},
    {code:"SS",name:"Security Specialist"},{code:"SSV",name:"Security Supervisor"},
    {code:"SSSV",name:"Senior Security Supervisor"},{code:"SI",name:"Security Inspector"},
    {code:"SSI",name:"Senior Security Inspector"},{code:"ACOS",name:"Assistant Chief of Security"},
    {code:"DCOS",name:"Deputy Chief of Security"},{code:"COS",name:"Chief of Security"},
    {code:"DOS",name:"Director of Security"}
  ]}
];

export default function Home() {
  const [ready, setReady] = useState(false);
  const [players, setPlayers] = useState<Player[]>([]);
  const [ranks, setRanks] = useState<Rank[]>([]);
  const [username, setUsername] = useState("");
  const [rankCode, setRankCode] = useState("CIVILIAN");
  const [divisionName, setDivisionName] = useState("USAF");
  const [trackCode, setTrackCode] = useState("MAIN");
  const [divisionRankCode, setDivisionRankCode] = useState("PDI");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const selectedTrack = tracks.find(track => track.code === trackCode) || tracks[0];

  useEffect(() => {
    if (!selectedTrack.ranks.some(rank => rank.code === divisionRankCode)) {
      setDivisionRankCode(selectedTrack.ranks[0].code);
    }
  }, [trackCode, divisionRankCode, selectedTrack]);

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
      const body = {
        username,
        rankCode,
        divisionName,
        subdivisionName: divisionName === "USME" ? trackCode : "",
        divisionRankCode: divisionName === "USME" ? divisionRankCode : ""
      };
      const res = await fetch("/api/admin/players", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to save player.");
      const divisionDetail = data.player.subdivisionName
        ? `USME / ${data.player.subdivisionName} — ${data.player.divisionRank}`
        : data.player.divisionName === "USME"
          ? `USME — ${data.player.divisionRank}`
          : data.player.divisionName;
      setMessage(`Saved @${data.player.username} as ${data.player.rankName} (${data.player.rankCode}) — ${divisionDetail}.`);
      setUsername("");
      setRankCode("CIVILIAN");
      setDivisionName("USAF");
      setTrackCode("MAIN");
      setDivisionRankCode("PDI");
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
    `${p.username} ${p.display_name || ""} ${p.rank_name} ${p.division_name || ""} ${p.subdivision_name || ""} ${p.division_rank || ""}`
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
      <form className="assign-form division-form" onSubmit={assign}>
        <label>Player name (Roblox username)
          <input value={username} onChange={e => setUsername(e.target.value)} placeholder="Enter exact Roblox username" required minLength={3} maxLength={20} />
        </label>
        <label>Army rank / status
          <select value={rankCode} onChange={e => setRankCode(e.target.value)}>
            {ranks.map(r => <option key={r.code} value={r.code}>{r.sort_order === 0 ? "Pre-enlistment" : r.sort_order + "."} {r.name} ({r.code})</option>)}
          </select>
        </label>
        <label>Division
          <select value={divisionName} onChange={e => setDivisionName(e.target.value)}>
            <option value="USAF">USAF — Civilian / Pre-enlistment</option>
            <option value="USMA">USMA — Army Academy</option>
            <option value="USME">USME — United States Army Education</option>
          </select>
        </label>
        {divisionName === "USME" && <>
          <label>USME section
            <select value={trackCode} onChange={e => setTrackCode(e.target.value)}>
              {tracks.map(track => <option key={track.code} value={track.code}>{track.code} — {track.name}</option>)}
            </select>
          </label>
          <label>USME division rank
            <select value={divisionRankCode} onChange={e => setDivisionRankCode(e.target.value)}>
              {selectedTrack.ranks.map(rank => <option key={rank.code} value={rank.code}>{rank.name} ({rank.code})</option>)}
            </select>
          </label>
        </>}
        <button disabled={busy || !ranks.length || !username.trim()}>{busy ? "Saving…" : "Save personnel"}</button>
      </form>
      {message && <p className="notice">{message}</p>}
      <p className="muted">Default is CIVILIAN / USAF. You review the instructor's screenshot yourself, then use Promote to approve the trainee as Recruit (RC) / USMA. USME has 15 main ranks and 13 ranks in each of its three sections.</p>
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
              <td>
                <span className="rank-pill">{p.rank_name} ({p.rank_code})</span>
                <small>{p.division_name || "No division"}{p.subdivision_name ? ` / ${p.subdivision_name}` : ""}</small>
                {p.division_rank && <small>{p.division_rank}</small>}
              </td>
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
