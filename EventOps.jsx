import { useState, useEffect, useCallback } from "react";

// ── Time helpers ──────────────────────────────────────────────────────────────
const toMin = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
const fmtEnd = (start, dur) => {
  const m = toMin(start) + dur;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

// ── Schedule ──────────────────────────────────────────────────────────────────
const TOUR_TIMES = (() => {
  const t = [];
  for (let h = 10; h <= 17; h++) {
    t.push(`${String(h).padStart(2, "0")}:00`);
    if (h < 17) t.push(`${String(h).padStart(2, "0")}:30`);
  }
  return t;
})();
const LUXURY_TIMES = Array.from({ length: 8 }, (_, i) => `${String(10 + i).padStart(2, "0")}:00`);

// Type-3 tour guests transfer to the first luxury slot at or after tour end
const linkedLux = (tourTime) => LUXURY_TIMES.find((lt) => toMin(lt) >= toMin(tourTime) + 90) ?? null;

// ── Defaults ──────────────────────────────────────────────────────────────────
const DEF_SETTINGS = {
  regularRooms: ["A", "B", "C", "D"],
  premiumRooms: ["Y", "Z"],
  luxuryRooms: ["PO", "BH", "NB"],
  staff: ["Alex", "Jordan", "Taylor", "Morgan", "Casey", "Riley", "Drew", "Quinn", "Avery", "Sage"],
};
const mkTour = () => ({ t1: 0, t2: 0, t3: 0, regularRoom: "", premiumRoom: "", tourStaff: [], regularStaff: [], premiumStaff: [] });
const mkLux  = () => ({ direct: 0, room: "", staff: [] });
const DEF_DATA = {
  tourSlots: Object.fromEntries(TOUR_TIMES.map((t) => [t, mkTour()])),
  luxurySlots: Object.fromEntries(LUXURY_TIMES.map((t) => [t, mkLux()])),
  settings: DEF_SETTINGS,
};
const mergeData = (stored) => ({
  ...DEF_DATA, ...stored,
  tourSlots:   Object.fromEntries(TOUR_TIMES.map((t) => [t, { ...mkTour(), ...stored?.tourSlots?.[t] }])),
  luxurySlots: Object.fromEntries(LUXURY_TIMES.map((t) => [t, { ...mkLux(), ...stored?.luxurySlots?.[t] }])),
  settings: { ...DEF_SETTINGS, ...stored?.settings },
});

// ── Primitive UI components ───────────────────────────────────────────────────
function Counter({ val, onChange }) {
  const base = { background: "#1c1a15", border: "1px solid #2e2a24", color: "#e8d8b8", width: 34, height: 34, cursor: "pointer", fontSize: 20, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 };
  return (
    <div style={{ display: "flex" }}>
      <button style={{ ...base, borderRadius: "4px 0 0 4px" }} onClick={() => onChange(Math.max(0, val - 1))}>−</button>
      <div style={{ ...base, cursor: "default", width: 42, fontSize: 15, fontWeight: 700, color: "#c8943a", borderLeft: "none", borderRight: "none" }}>{val}</div>
      <button style={{ ...base, borderRadius: "0 4px 4px 0" }} onClick={() => onChange(val + 1)}>+</button>
    </div>
  );
}

function RoomPicker({ rooms, val, onChange, label }) {
  return (
    <div style={{ marginTop: 14 }}>
      <div style={S.subTitle}>{label}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {rooms.map((r) => (
          <button key={r} onClick={() => onChange(val === r ? "" : r)}
            style={{ background: val === r ? "rgba(200,148,58,0.13)" : "#1c1a15", border: `1px solid ${val === r ? "#c8943a" : "#2e2a24"}`, color: val === r ? "#c8943a" : "#8a7e6a", padding: "5px 15px", borderRadius: 4, cursor: "pointer", fontSize: 13, fontWeight: 700, fontFamily: "inherit" }}>
            {r}
          </button>
        ))}
      </div>
    </div>
  );
}

function StaffPicker({ allStaff, selected, onChange, label, exclude = [] }) {
  const toggle = (n) => onChange(selected.includes(n) ? selected.filter((x) => x !== n) : [...selected, n]);
  return (
    <div style={{ marginTop: 14 }}>
      <div style={S.subTitle}>{label}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
        {allStaff.map((n) => {
          const excl = exclude.includes(n), on = selected.includes(n);
          return (
            <button key={n} onClick={() => !excl && toggle(n)}
              title={excl ? "Currently on tour — unavailable" : ""}
              style={{ background: on ? "rgba(106,174,104,0.1)" : "#1c1a15", border: `1px solid ${on ? "#6aae68" : "#2e2a24"}`, color: on ? "#6aae68" : excl ? "#3a3530" : "#8a7e6a", padding: "5px 10px", borderRadius: 4, cursor: excl ? "not-allowed" : "pointer", fontSize: 10, fontFamily: "inherit", opacity: excl ? 0.45 : 1, transition: "all 0.15s" }}>
              {n}
            </button>
          );
        })}
      </div>
      {selected.length > 0 && <div style={{ marginTop: 5, fontSize: 10, color: "#6aae68", letterSpacing: 0.5 }}>{selected.join(" · ")}</div>}
    </div>
  );
}

function DrinkSummary({ rows }) {
  return (
    <div style={{ background: "#131109", border: "1px solid #2e2a24", borderRadius: 7, padding: "11px 13px", marginTop: 14 }}>
      <div style={S.subTitle}>🥂 Drink Setup Required</div>
      {rows.map((r, i) => (
        <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "3px 0", ...(r.total ? { borderTop: "1px solid #2e2a24", marginTop: 6, paddingTop: 8 } : {}) }}>
          <span style={{ fontSize: 11, color: r.total ? "#e8d8b8" : "#7a7060" }}>{r.label}</span>
          <span style={{ fontSize: r.total ? 26 : 18, fontFamily: "'Cormorant Garamond', serif", fontWeight: 700, color: r.color || (r.total ? "#6aae68" : "#c8943a") }}>{r.val}</span>
        </div>
      ))}
    </div>
  );
}

// ── Tour Slot Card ────────────────────────────────────────────────────────────
function TourCard({ time, slot, settings, expanded, onToggle, onUpdate, isActive, lxTime }) {
  const total = (slot.t1 || 0) + (slot.t2 || 0) + (slot.t3 || 0);
  const regDrinks = (slot.t1 || 0) + (slot.t3 || 0);
  const premDrinks = slot.t2 || 0;
  const hasPrem = premDrinks > 0 || !!slot.premiumRoom;
  const conflict = (slot.premiumStaff || []).some((n) => (slot.tourStaff || []).includes(n));
  const noLuxLink = lxTime === null;

  return (
    <div style={{ background: "#131109", border: `1px solid ${expanded ? "#c8943a" : "#252118"}`, borderLeft: "3px solid #a0722a", borderRadius: 8, marginBottom: 8, overflow: "hidden" }}>
      <div style={S.cardHead} onClick={onToggle}>
        <span style={{ ...S.timeLabel, color: "#c8943a" }}>{time}</span>
        <div>
          <span style={{ ...S.badge, background: "rgba(200,148,58,0.1)", color: "#c8943a", border: "1px solid rgba(200,148,58,0.22)" }}>TOUR</span>
          <div style={S.endTime}>→ {fmtEnd(time, 90)}</div>
        </div>
        <div style={S.cardRight}>
          {isActive && <span style={S.liveDot} />}
          <span style={{ fontSize: 12, color: total > 0 ? "#e8d8b8" : "#554e42" }}><b style={{ color: "#c8943a" }}>{total}</b> pax</span>
          {slot.regularRoom && <span style={{ ...S.tag, background: "rgba(90,138,174,0.12)", color: "#5a8aae" }}>{slot.regularRoom}</span>}
          {slot.premiumRoom && <span style={{ ...S.tag, background: "rgba(154,106,205,0.12)", color: "#9a6acd" }}>{slot.premiumRoom}</span>}
          {conflict && <span style={{ ...S.tag, background: "rgba(200,80,60,0.15)", color: "#e87a6a" }}>⚠</span>}
          <span style={{ color: "#554e42", fontSize: 10 }}>{expanded ? "▲" : "▼"}</span>
        </div>
      </div>

      {expanded && (
        <div style={S.cardBody}>
          {/* Ticket counts */}
          <div style={{ marginTop: 14 }}>
            <div style={S.subTitle}>Ticket Counts</div>
            {[
              { id: "t1", color: "#5a8aae", name: "Type 1", desc: "Tour + Regular Tasting" },
              { id: "t2", color: "#9a6acd", name: "Type 2", desc: "Tour + Premium Upgrade Tasting" },
              { id: "t3", color: "#c8943a", name: "Type 3", desc: noLuxLink ? "Tour + Regular + Luxury (no luxury slot available)" : `Tour + Regular + Luxury (→ ${lxTime})` },
            ].map(({ id, color, name, desc }) => (
              <div key={id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 11 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <div style={{ width: 8, height: 8, borderRadius: 2, background: color, flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: 12, color: "#e8d8b8" }}>{name}</div>
                    <div style={{ fontSize: 10, color: "#5a5448", lineHeight: 1.4 }}>{desc}</div>
                  </div>
                </div>
                <Counter val={slot[id] || 0} onChange={(v) => onUpdate({ [id]: v })} />
              </div>
            ))}
          </div>

          {/* Drink summary */}
          <DrinkSummary rows={[
            { label: `Regular Tasting  (${settings.regularRooms.join(" / ")})`, val: regDrinks, color: "#5a8aae" },
            ...(premDrinks > 0 ? [{ label: `Premium Tasting  (${settings.premiumRooms.join(" / ")})`, val: premDrinks, color: "#9a6acd" }] : []),
            ...(!noLuxLink && slot.t3 > 0 ? [{ label: `→ ${slot.t3} Type-3 guests transfer to Luxury ${lxTime}`, val: slot.t3, color: "#c8943a" }] : []),
            { label: "Total drinks to set up this tasting", val: regDrinks + premDrinks, total: true },
          ]} />

          {/* Room pickers */}
          <RoomPicker rooms={settings.regularRooms} val={slot.regularRoom} onChange={(v) => onUpdate({ regularRoom: v })} label="Regular Tasting Room" />
          {hasPrem && <RoomPicker rooms={settings.premiumRooms} val={slot.premiumRoom} onChange={(v) => onUpdate({ premiumRoom: v })} label="Premium Tasting Room" />}

          {/* Staff */}
          <StaffPicker allStaff={settings.staff} selected={slot.tourStaff || []} onChange={(v) => onUpdate({ tourStaff: v })} label="Tour Guide Staff" />
          <StaffPicker allStaff={settings.staff} selected={slot.regularStaff || []} onChange={(v) => onUpdate({ regularStaff: v })} label="Regular Tasting Staff" />
          {hasPrem && (
            <>
              <StaffPicker allStaff={settings.staff} selected={slot.premiumStaff || []} onChange={(v) => onUpdate({ premiumStaff: v })} label="Premium Tasting Staff  (must NOT be on tour)" exclude={slot.tourStaff || []} />
              {conflict && <div style={{ marginTop: 8, padding: "9px 11px", background: "rgba(200,80,60,0.08)", border: "1px solid rgba(200,80,60,0.3)", borderRadius: 5, fontSize: 11, color: "#e87a6a" }}>⚠ Premium tasting staff overlaps with tour guide staff. Please reassign.</div>}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Luxury Slot Card ──────────────────────────────────────────────────────────
function LuxCard({ time, slot, settings, expanded, onToggle, onUpdate, isActive, transfers, sourceTours }) {
  const total = (slot.direct || 0) + transfers;
  return (
    <div style={{ background: "#0f1513", border: `1px solid ${expanded ? "#c8943a" : "#1e2a28"}`, borderLeft: "3px solid #3a8e80", borderRadius: 8, marginBottom: 8, overflow: "hidden" }}>
      <div style={S.cardHead} onClick={onToggle}>
        <span style={{ ...S.timeLabel, color: "#4a9e8e" }}>{time}</span>
        <div>
          <span style={{ ...S.badge, background: "rgba(74,158,142,0.1)", color: "#4a9e8e", border: "1px solid rgba(74,158,142,0.22)" }}>LUXURY</span>
          <div style={S.endTime}>→ {fmtEnd(time, 30)}</div>
        </div>
        <div style={S.cardRight}>
          {isActive && <span style={S.liveDot} />}
          <span style={{ fontSize: 12, color: total > 0 ? "#e8d8b8" : "#354340" }}><b style={{ color: "#4a9e8e" }}>{total}</b> pax</span>
          {slot.room && <span style={{ ...S.tag, background: "rgba(74,158,142,0.12)", color: "#4a9e8e" }}>{slot.room}</span>}
          <span style={{ color: "#354340", fontSize: 10 }}>{expanded ? "▲" : "▼"}</span>
        </div>
      </div>

      {expanded && (
        <div style={S.cardBody}>
          {/* Type 4 direct */}
          <div style={{ marginTop: 14 }}>
            <div style={S.subTitle}>Direct Tickets</div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                <div style={{ width: 8, height: 8, borderRadius: 2, background: "#4a9e8e", flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: 12, color: "#e8d8b8" }}>Type 4</div>
                  <div style={{ fontSize: 10, color: "#5a5448" }}>Luxury Tasting Only — no tour</div>
                </div>
              </div>
              <Counter val={slot.direct || 0} onChange={(v) => onUpdate({ direct: v })} />
            </div>
          </div>

          {/* Transfers from tours */}
          {sourceTours.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div style={S.subTitle}>Type 3 Transfers from Tours</div>
              <div style={{ background: "rgba(200,148,58,0.05)", border: "1px solid rgba(200,148,58,0.18)", borderRadius: 6, padding: "10px 13px" }}>
                {sourceTours.map(({ time: tt, count }) => (
                  <div key={tt} style={{ display: "flex", justifyContent: "space-between", fontSize: 11, padding: "3px 0" }}>
                    <span style={{ color: "#7a7060" }}>From {tt} tour</span>
                    <span style={{ color: "#c8943a", fontWeight: 600 }}>{count} pax</span>
                  </div>
                ))}
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, borderTop: "1px solid rgba(200,148,58,0.18)", marginTop: 6, paddingTop: 6 }}>
                  <span style={{ color: "#e8d8b8" }}>Total transfers</span>
                  <span style={{ color: "#c8943a", fontWeight: 700 }}>{transfers}</span>
                </div>
              </div>
            </div>
          )}

          <DrinkSummary rows={[
            { label: "Type 4 direct", val: slot.direct || 0, color: "#4a9e8e" },
            ...(transfers > 0 ? [{ label: "Type 3 transfers", val: transfers, color: "#c8943a" }] : []),
            { label: "Total luxury drinks to set up", val: total, total: true },
          ]} />

          <RoomPicker rooms={settings.luxuryRooms} val={slot.room} onChange={(v) => onUpdate({ room: v })} label="Luxury Tasting Room" />
          <StaffPicker allStaff={settings.staff} selected={slot.staff || []} onChange={(v) => onUpdate({ staff: v })} label="Luxury Tasting Staff" />
        </div>
      )}
    </div>
  );
}

// ── Shared style constants ────────────────────────────────────────────────────
const S = {
  cardHead:  { display: "flex", alignItems: "center", gap: 10, padding: "11px 13px", cursor: "pointer", userSelect: "none" },
  cardBody:  { padding: "0 13px 15px", borderTop: "1px solid #1e1c16" },
  cardRight: { marginLeft: "auto", display: "flex", alignItems: "center", gap: 6 },
  timeLabel: { fontSize: 19, fontFamily: "'Cormorant Garamond', serif", fontWeight: 700, minWidth: 52 },
  endTime:   { fontSize: 9, color: "#4a4438", marginTop: 3 },
  badge:     { fontSize: 9, letterSpacing: 1.5, textTransform: "uppercase", padding: "3px 7px", borderRadius: 3 },
  tag:       { fontSize: 9, padding: "2px 6px", borderRadius: 3, textTransform: "uppercase", letterSpacing: 0.5 },
  liveDot:   { width: 6, height: 6, borderRadius: "50%", background: "#6aae68", boxShadow: "0 0 5px #6aae68" },
  subTitle:  { fontSize: 9, letterSpacing: 2, textTransform: "uppercase", color: "#6a6052", marginBottom: 8 },
};

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [data, setData]         = useState(DEF_DATA);
  const [page, setPage]         = useState("ops");
  const [expanded, setExpanded] = useState(null);
  const [saving, setSaving]     = useState(false);
  const [editSets, setEditSets] = useState(DEF_SETTINGS);
  const [nowMin, setNowMin]     = useState(() => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); });

  useEffect(() => { const i = setInterval(() => { const n = new Date(); setNowMin(n.getHours() * 60 + n.getMinutes()); }, 30000); return () => clearInterval(i); }, []);

  const load = useCallback(async () => {
    try { const r = await window.storage.get("evops_v4", true); if (r?.value) setData(mergeData(JSON.parse(r.value))); } catch {}
  }, []);
  const persist = useCallback(async (d) => {
    setSaving(true);
    try { await window.storage.set("evops_v4", JSON.stringify(d), true); } catch {}
    setSaving(false);
  }, []);

  useEffect(() => { load(); const i = setInterval(load, 3000); return () => clearInterval(i); }, [load]);
  useEffect(() => { setEditSets({ ...data.settings }); }, [data.settings]);

  const upTour = (time, patch) => { const nd = { ...data, tourSlots: { ...data.tourSlots, [time]: { ...data.tourSlots[time], ...patch } } }; setData(nd); persist(nd); };
  const upLux  = (time, patch) => { const nd = { ...data, luxurySlots: { ...data.luxurySlots, [time]: { ...data.luxurySlots[time], ...patch } } }; setData(nd); persist(nd); };

  const luxTransfers = (lt) => TOUR_TIMES.reduce((s, tt) => linkedLux(tt) === lt ? s + (data.tourSlots[tt]?.t3 || 0) : s, 0);
  const luxSources   = (lt) => TOUR_TIMES.filter((tt) => linkedLux(tt) === lt && (data.tourSlots[tt]?.t3 || 0) > 0).map((tt) => ({ time: tt, count: data.tourSlots[tt].t3 }));
  const isActive     = (time, dur) => nowMin >= toMin(time) && nowMin < toMin(time) + dur;

  const toggle = (key) => setExpanded((e) => (e === key ? null : key));

  // Interleaved timeline: luxury first when concurrent with a tour
  const timeline = TOUR_TIMES.flatMap((tt) => {
    const items = [];
    if (LUXURY_TIMES.includes(tt)) items.push({ kind: "lux", time: tt });
    items.push({ kind: "tour", time: tt });
    return items;
  });

  const st   = data.settings;
  const tots = TOUR_TIMES.reduce((acc, t) => { const sl = data.tourSlots[t]; return { t1: acc.t1 + (sl.t1 || 0), t2: acc.t2 + (sl.t2 || 0), t3: acc.t3 + (sl.t3 || 0) }; }, { t1: 0, t2: 0, t3: 0 });
  const tot4 = LUXURY_TIMES.reduce((s, t) => s + (data.luxurySlots[t]?.direct || 0), 0);
  const totalDrinks = tots.t1 + tots.t2 + tots.t3 * 2 + tot4;

  const css = `
    @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #0c0b09; font-family: 'JetBrains Mono', monospace; color: #e8d8b8; }
    input, button { font-family: 'JetBrains Mono', monospace !important; }
    ::-webkit-scrollbar { width: 3px; } ::-webkit-scrollbar-thumb { background: #2a2620; }
    @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.25} }
    @keyframes fadeIn { from{opacity:0;transform:translateY(-6px)} to{opacity:1;transform:none} }
  `;

  return (
    <div style={{ minHeight: "100vh", background: "#0c0b09" }}>
      <style>{css}</style>

      {/* ── Header ── */}
      <div style={{ background: "#0f0e0b", borderBottom: "1px solid #222018", padding: "12px 14px", position: "sticky", top: 0, zIndex: 99, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 23, fontWeight: 700, color: "#c8943a", letterSpacing: 0.5, lineHeight: 1 }}>EventOps</div>
          <div style={{ fontSize: 8, color: "#554e42", letterSpacing: 2, textTransform: "uppercase", marginTop: 2 }}>Tour & Tasting Management</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {["ops", "settings"].map((p) => (
            <button key={p} onClick={() => setPage(p)}
              style={{ background: page === p ? "rgba(200,148,58,0.1)" : "none", border: `1px solid ${page === p ? "#c8943a" : "#2a2620"}`, color: page === p ? "#c8943a" : "#5a5448", padding: "6px 11px", borderRadius: 4, cursor: "pointer", fontSize: 10, letterSpacing: 1, textTransform: "uppercase" }}>
              {p === "ops" ? "Operations" : "Settings"}
            </button>
          ))}
          <div title={saving ? "Syncing…" : "Live — syncs every 3s"}
            style={{ width: 8, height: 8, borderRadius: "50%", background: saving ? "#c8943a" : "#6aae68", boxShadow: `0 0 6px ${saving ? "#c8943a" : "#6aae68"}`, animation: "blink 2s infinite", flexShrink: 0 }} />
        </div>
      </div>

      {/* ── Operations Page ── */}
      {page === "ops" && (
        <div style={{ padding: 12 }}>
          {/* Stats bar */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 7, marginBottom: 14 }}>
            {[
              { n: tots.t1 + tots.t2 + tots.t3, l: "Tour\nPax" },
              { n: tots.t3 + tot4,               l: "Luxury\nPax" },
              { n: tots.t1 + tots.t2 + tots.t3 + tot4, l: "Total\nPax" },
              { n: totalDrinks,                  l: "Total\nDrinks" },
            ].map(({ n, l }) => (
              <div key={l} style={{ background: "#111009", border: "1px solid #222018", borderRadius: 6, padding: "10px 5px", textAlign: "center" }}>
                <div style={{ fontSize: 26, fontFamily: "'Cormorant Garamond', serif", fontWeight: 700, color: "#c8943a", lineHeight: 1 }}>{n}</div>
                <div style={{ fontSize: 8, letterSpacing: 1, textTransform: "uppercase", color: "#554e42", marginTop: 4, whiteSpace: "pre-line", lineHeight: 1.3 }}>{l}</div>
              </div>
            ))}
          </div>

          {/* Legend */}
          <div style={{ display: "flex", gap: 14, marginBottom: 10, fontSize: 9, color: "#4a4438", letterSpacing: 0.5 }}>
            <span style={{ color: "#a0722a" }}>■</span><span style={{ color: "#4a4438" }}>Tour (90 min)</span>
            <span style={{ color: "#3a8e80" }}>■</span><span style={{ color: "#4a4438" }}>Luxury Tasting (30 min)</span>
            <span style={{ marginLeft: "auto", color: "#3a3830" }}>{String(Math.floor(nowMin / 60)).padStart(2, "0")}:{String(nowMin % 60).padStart(2, "0")}</span>
          </div>

          {/* Timeline */}
          {timeline.map(({ kind, time }) =>
            kind === "tour"
              ? <TourCard key={`t-${time}`} time={time} slot={data.tourSlots[time]} settings={st} expanded={expanded === `t-${time}`} onToggle={() => toggle(`t-${time}`)} onUpdate={(p) => upTour(time, p)} isActive={isActive(time, 90)} lxTime={linkedLux(time)} />
              : <LuxCard  key={`l-${time}`} time={time} slot={data.luxurySlots[time]} settings={st} expanded={expanded === `l-${time}`} onToggle={() => toggle(`l-${time}`)} onUpdate={(p) => upLux(time, p)}  isActive={isActive(time, 30)} transfers={luxTransfers(time)} sourceTours={luxSources(time)} />
          )}
          <div style={{ height: 40 }} />
        </div>
      )}

      {/* ── Settings Page ── */}
      {page === "settings" && (
        <div style={{ padding: 12, animation: "fadeIn 0.2s ease" }}>

          {/* Staff */}
          <div style={S2.sectionLabel}>Staff (10)</div>
          <div style={S2.card}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {editSets.staff.map((n, i) => (
                <div key={i}>
                  <div style={S2.inputLabel}>Staff {i + 1}</div>
                  <input style={S2.textInput} value={n}
                    onChange={(e) => { const ns = [...editSets.staff]; ns[i] = e.target.value; setEditSets({ ...editSets, staff: ns }); }} />
                </div>
              ))}
            </div>
          </div>

          {/* Rooms */}
          <div style={S2.sectionLabel}>Room Names</div>
          <div style={S2.card}>
            {[
              { key: "regularRooms", label: "Regular Tasting Rooms", color: "#5a8aae", hint: "Used for Type 1 & 3" },
              { key: "premiumRooms", label: "Premium Tasting Rooms", color: "#9a6acd", hint: "Used for Type 2" },
              { key: "luxuryRooms",  label: "Luxury Tasting Rooms",  color: "#4a9e8e", hint: "Used for Type 3 & 4" },
            ].map(({ key, label, color, hint }) => (
              <div key={key} style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 10, color, letterSpacing: 1, textTransform: "uppercase", marginBottom: 3 }}>{label}</div>
                <div style={{ fontSize: 9, color: "#4a4438", marginBottom: 7 }}>{hint}</div>
                <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                  {editSets[key].map((r, i) => (
                    <input key={i} style={{ background: "#141210", border: "1px solid #2a2620", color: "#e8d8b8", padding: "6px 8px", borderRadius: 4, fontSize: 14, width: 60, textAlign: "center", outline: "none", textTransform: "uppercase", fontWeight: 700, fontFamily: "inherit" }}
                      value={r} onChange={(e) => { const nr = [...editSets[key]]; nr[i] = e.target.value.toUpperCase(); setEditSets({ ...editSets, [key]: nr }); }} />
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Ticket type reference */}
          <div style={S2.sectionLabel}>Ticket Types &amp; Room Mapping</div>
          <div style={{ ...S2.card, background: "rgba(200,148,58,0.03)" }}>
            {[
              { label: "Type 1 — Tour + Regular Tasting",         rooms: st.regularRooms.join(", "),  color: "#5a8aae", note: "1 drink per guest  ·  regular tasting staff" },
              { label: "Type 2 — Tour + Premium Upgrade Tasting", rooms: st.premiumRooms.join(", "),  color: "#9a6acd", note: "1 drink per guest  ·  extra staff required (not the tour guide)" },
              { label: "Type 3 — Tour + Regular + Luxury",        rooms: `${st.regularRooms.join(", ")} → ${st.luxuryRooms.join(", ")}`, color: "#c8943a", note: "2 drinks total (1 regular + 1 luxury)  ·  auto-transferred to next luxury slot" },
              { label: "Type 4 — Luxury Tasting Only",            rooms: st.luxuryRooms.join(", "),   color: "#4a9e8e", note: "1 drink per guest  ·  no tour" },
            ].map(({ label, rooms, color, note }) => (
              <div key={label} style={{ marginBottom: 12, paddingBottom: 12, borderBottom: "1px solid #1e1c16" }}>
                <div style={{ fontSize: 12, color, fontWeight: 500 }}>{label}</div>
                <div style={{ fontSize: 10, color: "#5a5448", marginTop: 2 }}>Rooms: <span style={{ color: "#8a7e6a" }}>{rooms}</span></div>
                <div style={{ fontSize: 9, color: "#3a3830", marginTop: 2 }}>{note}</div>
              </div>
            ))}
          </div>

          {/* Save */}
          <button style={S2.saveBtn}
            onClick={() => { const nd = { ...data, settings: editSets }; setData(nd); persist(nd); }}>
            Save &amp; Sync Settings
          </button>

          {/* Reset day */}
          <button style={{ ...S2.saveBtn, background: "transparent", color: "#5a5448", border: "1px solid #2a2620", marginTop: 8 }}
            onClick={() => {
              if (window.confirm("Clear all ticket counts and room/staff assignments for today? Staff names and room names will be kept.")) {
                const nd = { ...data, tourSlots: DEF_DATA.tourSlots, luxurySlots: DEF_DATA.luxurySlots };
                setData(nd); persist(nd);
              }
            }}>
            Reset Day (keep staff &amp; rooms)
          </button>

          <div style={{ height: 40 }} />
        </div>
      )}
    </div>
  );
}

const S2 = {
  sectionLabel: { fontSize: 9, letterSpacing: 2, textTransform: "uppercase", color: "#554e42", margin: "14px 0 8px" },
  card:   { background: "#111009", border: "1px solid #222018", borderRadius: 8, padding: 14, marginBottom: 12 },
  inputLabel: { fontSize: 9, color: "#554e42", marginBottom: 3 },
  textInput:  { background: "#181610", border: "1px solid #2a2620", color: "#e8d8b8", padding: "7px 9px", borderRadius: 4, fontSize: 12, width: "100%", outline: "none" },
  saveBtn: { background: "#c8943a", color: "#0a0908", border: "none", padding: "13px 0", borderRadius: 6, fontSize: 11, letterSpacing: 1, textTransform: "uppercase", fontWeight: 700, cursor: "pointer", width: "100%", fontFamily: "inherit" },
};
