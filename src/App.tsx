import { useState, useEffect, useCallback } from "react";
import { createClient } from "@supabase/supabase-js";

const sb = createClient(
  "https://cmfjkkufiqdpjujzlqst.supabase.co",
  "sb_publishable_7EZa--_lMIyRpdmV1ohtnA_ImXqoK3p"
);

const DAYS    = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const HOURS   = Array.from({ length: 18 }, (_, i) => i + 6);
const SLOT_H  = 56;
const SUB     = 4;
const SUB_H   = SLOT_H / SUB;

const COLOR_PALETTES = [
  { label: "Green",  color: "#4ade80", bg: "#14532d", border: "#22c55e" },
  { label: "Blue",   color: "#60a5fa", bg: "#1e3a5f", border: "#3b82f6" },
  { label: "Purple", color: "#c084fc", bg: "#3b0764", border: "#a855f7" },
  { label: "Orange", color: "#fb923c", bg: "#431407", border: "#ea580c" },
  { label: "Pink",   color: "#f472b6", bg: "#500724", border: "#ec4899" },
  { label: "Cyan",   color: "#22d3ee", bg: "#083344", border: "#06b6d4" },
  { label: "Yellow", color: "#facc15", bg: "#422006", border: "#eab308" },
  { label: "Red",    color: "#f87171", bg: "#450a0a", border: "#ef4444" },
];

const DEFAULT_PRESETS = [
  { id: "gym",      label: "Gym",       duration: 1.5, paletteIdx: 0 },
  { id: "muay",     label: "Muay Thai", duration: 1.5, paletteIdx: 0 },
  { id: "uni",      label: "Uni",       duration: 3,   paletteIdx: 1 },
  { id: "deepwork", label: "Deep Work", duration: 2,   paletteIdx: 2 },
];

const C = {
  bg:      "#2b2d31",
  panel:   "#232528",
  header:  "#1e2022",
  border:  "#3a3c41",
  border2: "#44464c",
  text:    "#e2e8f0",
  muted:   "#6b7280",
  faint:   "#404348",
};

const snapDur = (v) => Math.round(parseFloat(v) * 4) / 4;

const fmtDur = (h) => {
  const m = Math.round(h * 60);
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  if (!hh) return `${mm}m`;
  if (!mm) return `${hh}h`;
  return `${hh}h ${mm}m`;
};

const fmtTime = (hour, q) => {
  const t = hour * 60 + q * 15;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

const blockKey = (d, h, q) => `${d}-${h}-${q}`;

const genId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2, 11);

const getPal = (p) => COLOR_PALETTES[p?.paletteIdx ?? 0];

const rowToBlock = (r) => ({
  id:         r.id,
  label:      r.label,
  duration:   r.duration,
  paletteIdx: r.palette_idx,
  color:      r.color,
  bg:         r.bg,
  border:     r.border_col,
  startHour:  r.start_hour,
  startQ:     r.start_q,
  dayIdx:     r.day_idx,
});

function DashedBtn({ children, onClick, style = {} }) {
  const [hov, setHov] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        width: "100%", background: "transparent",
        border: `1px dashed ${hov ? "#818cf8" : C.border2}`,
        borderRadius: "5px", padding: "6px 8px", cursor: "pointer",
        color: hov ? "#818cf8" : C.muted, fontSize: "10px",
        letterSpacing: ".06em", fontFamily: "inherit",
        textAlign: "center", transition: "all .15s", ...style,
      }}
    >
      {children}
    </button>
  );
}

function SyncPill({ status }) {
  const map = {
    idle:    { dot: C.faint,   label: "" },
    loading: { dot: "#fbbf24", label: "syncing…" },
    saved:   { dot: "#4ade80", label: "saved" },
    error:   { dot: "#f87171", label: "sync error" },
  };
  const s = map[status] || map.idle;
  if (!s.label) return null;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "9px", color: s.dot, letterSpacing: ".06em" }}>
      <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: s.dot, flexShrink: 0 }} />
      {s.label}
    </div>
  );
}

function EventModal({ initial, mode, onSave, onDelete, onClose }) {
  const [label,    setLabel]    = useState(initial?.label    ?? "");
  const [duration, setDuration] = useState(initial?.duration ?? 1);
  const [palIdx,   setPalIdx]   = useState(initial?.paletteIdx ?? 0);
  const pal = COLOR_PALETTES[palIdx];
  const title =
    mode === "preset-edit" ? "EDIT PRESET" :
    mode === "preset-new"  ? "NEW PRESET"  : "SINGLE EVENT";
  const handleSave = () => {
    if (!label.trim()) return;
    onSave({ ...initial, id: initial?.id || genId(), label: label.trim(), duration: snapDur(duration), paletteIdx: palIdx });
  };
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(0,0,0,.75)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: C.header, border: `1px solid ${C.border2}`, borderRadius: "10px", padding: "22px", width: "295px", fontFamily: "'DM Mono', monospace" }}>
        <div style={{ fontSize: "9px", letterSpacing: ".15em", color: C.muted, marginBottom: "12px" }}>{title}</div>
        <div style={{ background: pal.bg, borderLeft: `3px solid ${pal.border}`, borderRadius: "5px", padding: "8px 10px", marginBottom: "14px" }}>
          <div style={{ color: pal.color, fontWeight: 700, fontSize: "12px" }}>{label || "—"}</div>
          <div style={{ color: pal.color, opacity: 0.55, fontSize: "10px", marginTop: 2 }}>{fmtDur(duration)}</div>
        </div>
        <div style={{ fontSize: "9px", color: C.muted, letterSpacing: ".1em", marginBottom: 4 }}>LABEL</div>
        <input
          value={label} onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSave()} autoFocus
          style={{ display: "block", width: "100%", background: C.bg, border: `1px solid ${C.border}`, borderRadius: "4px", padding: "6px 8px", color: C.text, fontSize: "11px", outline: "none", fontFamily: "inherit", boxSizing: "border-box", marginBottom: "12px" }}
        />
        <div style={{ fontSize: "9px", color: C.muted, letterSpacing: ".1em", marginBottom: 5 }}>
          DURATION — <span style={{ color: "#94a3b8" }}>{fmtDur(duration)}</span>
        </div>
        <input type="range" min=".25" max="8" step=".25" value={duration}
          onChange={(e) => setDuration(parseFloat(e.target.value))}
          style={{ width: "100%", accentColor: pal.border, marginBottom: "14px" }}
        />
        <div style={{ fontSize: "9px", color: C.muted, letterSpacing: ".1em", marginBottom: 7 }}>COLOR</div>
        <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", marginBottom: "20px" }}>
          {COLOR_PALETTES.map((p, i) => (
            <button key={i} onClick={() => setPalIdx(i)} style={{ width: "22px", height: "22px", borderRadius: "50%", background: p.color, border: palIdx === i ? "2px solid #fff" : "2px solid transparent", cursor: "pointer", outline: "none" }} />
          ))}
        </div>
        <div style={{ display: "flex", gap: "7px" }}>
          <button onClick={handleSave} style={{ flex: 1, background: pal.bg, border: `1px solid ${pal.border}`, borderRadius: "5px", padding: "7px", color: pal.color, fontSize: "11px", cursor: "pointer", fontFamily: "inherit", fontWeight: 700 }}>
            {mode === "preset-edit" ? "✓ SAVE" : mode === "preset-new" ? "+ CREATE" : "+ STAMP"}
          </button>
          {mode === "preset-edit" && (
            <button onClick={() => onDelete(initial.id)} style={{ background: "#450a0a", border: "1px solid #ef4444", borderRadius: "5px", padding: "7px 11px", color: "#f87171", fontSize: "11px", cursor: "pointer", fontFamily: "inherit" }}>✕</button>
          )}
          <button onClick={onClose} style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: "5px", padding: "7px 10px", color: C.muted, fontSize: "11px", cursor: "pointer", fontFamily: "inherit" }}>cancel</button>
        </div>
      </div>
    </div>
  );
}

export default function WeekBlock() {
  const [blocks,     setBlocks]     = useState({});
  const [todos,      setTodos]      = useState([]);
  const [presets,    setPresets]    = useState(DEFAULT_PRESETS);
  const [selPreset,  setSelPreset]  = useState(null);
  const [selSingle,  setSelSingle]  = useState(null);
  const [hovered,    setHovered]    = useState(null);
  const [todoInput,  setTodoInput]  = useState("");
  const [modal,      setModal]      = useState(null);
  const [syncStatus, setSyncStatus] = useState("idle");
  const [loaded,     setLoaded]     = useState(false);

  useEffect(() => {
    try { const raw = localStorage.getItem("wb_presets"); if (raw) setPresets(JSON.parse(raw)); } catch {}
  }, []);
  useEffect(() => {
    try { localStorage.setItem("wb_presets", JSON.stringify(presets)); } catch {}
  }, [presets]);

  const flash = (status) => {
    setSyncStatus(status);
    setTimeout(() => setSyncStatus("idle"), status === "error" ? 3000 : 2000);
  };

  const pullAll = useCallback(async () => {
    setSyncStatus("loading");
    try {
      const [evRes, tdRes] = await Promise.all([
        sb.from("events").select("*").order("created_at"),
        sb.from("todos").select("*").order("position"),
      ]);
      if (evRes.error) throw evRes.error;
      if (tdRes.error) throw tdRes.error;
      const newBlocks = {};
      for (const row of evRes.data) {
        const key = blockKey(row.day_idx, row.start_hour, row.start_q);
        if (!newBlocks[key]) newBlocks[key] = [];
        newBlocks[key].push(rowToBlock(row));
      }
      setBlocks(newBlocks);
      setTodos(tdRes.data.map((r) => ({ id: r.id, text: r.text, done: r.done })));
      flash("saved");
    } catch (err) {
      console.error("Pull failed:", err);
      flash("error");
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => { pullAll(); }, [pullAll]);

  const activeSrc = selPreset ? presets.find((p) => p.id === selPreset) : selSingle;
  const activePal = activeSrc ? getPal(activeSrc) : null;

  const stamp = async (d, h, q) => {
    if (!activeSrc) return;
    const pal = getPal(activeSrc);
    const id  = genId();
    const block = {
      id, label: activeSrc.label, duration: activeSrc.duration,
      paletteIdx: activeSrc.paletteIdx,
      color: pal.color, bg: pal.bg, border: pal.border,
      startHour: h, startQ: q, dayIdx: d,
    };
    const key = blockKey(d, h, q);
    setBlocks((prev) => ({ ...prev, [key]: [...(prev[key] || []), block] }));
    if (selSingle) setSelSingle(null);
    setSyncStatus("loading");
    const { error } = await sb.from("events").insert({
      id, day_idx: d, start_hour: h, start_q: q,
      label: block.label, duration: block.duration,
      palette_idx: block.paletteIdx,
      color: pal.color, bg: pal.bg, border_col: pal.border,
    });
    error ? flash("error") : flash("saved");
  };

  const removeBlock = async (key, id) => {
    setBlocks((prev) => {
      const upd  = (prev[key] || []).filter((b) => b.id !== id);
      const next = { ...prev };
      if (!upd.length) delete next[key]; else next[key] = upd;
      return next;
    });
    setSyncStatus("loading");
    const { error } = await sb.from("events").delete().eq("id", id);
    error ? flash("error") : flash("saved");
  };

  const handleModalSave = (result) => {
    if      (modal.mode === "preset-edit") setPresets((prev) => prev.map((p) => p.id === result.id ? result : p));
    else if (modal.mode === "preset-new")  setPresets((prev) => [...prev, result]);
    else if (modal.mode === "single")      { setSelSingle(result); setSelPreset(null); }
    setModal(null);
  };

  const deletePreset = (id) => {
    setPresets((prev) => prev.filter((p) => p.id !== id));
    if (selPreset === id) setSelPreset(null);
    setModal(null);
  };

  const addTodo = async () => {
    const text = todoInput.trim();
    if (!text) return;
    const id = genId();
    setTodos((prev) => [...prev, { id, text, done: false }]);
    setTodoInput("");
    setSyncStatus("loading");
    const { error } = await sb.from("todos").insert({ id, text, done: false, position: todos.length });
    error ? flash("error") : flash("saved");
  };

  const toggleTodo = async (id) => {
    const todo = todos.find((t) => t.id === id);
    if (!todo) return;
    const done = !todo.done;
    setTodos((prev) => prev.map((t) => t.id === id ? { ...t, done } : t));
    setSyncStatus("loading");
    const { error } = await sb.from("todos").update({ done }).eq("id", id);
    error ? flash("error") : flash("saved");
  };

  const deleteTodo = async (id) => {
    setTodos((prev) => prev.filter((t) => t.id !== id));
    setSyncStatus("loading");
    const { error } = await sb.from("todos").delete().eq("id", id);
    error ? flash("error") : flash("saved");
  };

  const renderBlocks = (d, h, q) => {
    const key = blockKey(d, h, q);
    return (blocks[key] || []).map((block) => (
      <div
        key={block.id}
        onClick={(e) => { e.stopPropagation(); removeBlock(key, block.id); }}
        onMouseEnter={(e) => { e.currentTarget.style.opacity = ".65"; }}
        onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
        style={{
          position: "absolute", left: 2, right: 2, top: 0, zIndex: 10,
          height: `${block.duration * SLOT_H}px`,
          background: block.bg, borderLeft: `3px solid ${block.border}`,
          borderRadius: "4px", overflow: "hidden", cursor: "pointer",
          transition: "opacity .12s", boxShadow: "0 1px 6px rgba(0,0,0,.35)",
        }}
      >
        <div style={{ padding: "2px 5px", height: "100%", display: "flex", flexDirection: "column" }}>
          <div style={{ color: block.color, fontWeight: 700, fontSize: "10px", letterSpacing: ".03em", lineHeight: 1.3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {block.label}
          </div>
          <div style={{ color: block.color, opacity: 0.5, fontSize: "9px" }}>{fmtDur(block.duration)}</div>
        </div>
      </div>
    ));
  };

  const gridCols = "46px repeat(7, 1fr)";

  return (
    <div style={{ fontFamily: "'DM Mono', 'Courier New', monospace", background: C.bg, minHeight: "100vh", color: C.text, display: "flex", flexDirection: "column" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500;600;700&family=Space+Grotesk:wght@600;700&display=swap');
        *, *::before, *::after { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: ${C.bg}; }
        ::-webkit-scrollbar-thumb { background: ${C.border2}; border-radius: 2px; }
        .pw:hover .pencil { opacity: 1 !important; }
        .todo-row:hover .del-btn { opacity: 1 !important; }
        .qslot:hover { background: rgba(255,255,255,.04) !important; }
      `}</style>

      {modal && <EventModal initial={modal.initial} mode={modal.mode} onSave={handleModalSave} onDelete={deletePreset} onClose={() => setModal(null)} />}

      {!loaded && (
        <div style={{ position: "fixed", inset: 0, zIndex: 400, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ color: "#94a3b8", fontSize: "12px", letterSpacing: ".12em" }}>LOADING FROM SUPABASE…</div>
        </div>
      )}

      {/* Top Bar */}
      <div style={{ background: C.header, borderBottom: `1px solid ${C.border}`, padding: "9px 16px", display: "flex", alignItems: "center", gap: "12px", flexShrink: 0 }}>
        <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: "16px", letterSpacing: "-.02em", color: C.text }}>
          WEEK<span style={{ color: "#6366f1" }}>BLOCK</span>
        </div>
        <SyncPill status={syncStatus} />
        <div style={{ marginLeft: "auto", fontSize: "10px", letterSpacing: ".04em" }}>
          {activeSrc ? (
            <span style={{ color: "#fbbf24" }}>
              ● STAMP — {activeSrc.label.toUpperCase()} ({fmtDur(activeSrc.duration)}) —{" "}
              <span style={{ cursor: "pointer", textDecoration: "underline" }} onClick={() => { setSelPreset(null); setSelSingle(null); }}>cancel</span>
            </span>
          ) : (
            <span style={{ color: C.faint }}>select a preset or single event → click any slot</span>
          )}
        </div>
        <button onClick={pullAll} style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: "4px", padding: "4px 9px", color: C.muted, fontSize: "10px", cursor: "pointer", fontFamily: "inherit", letterSpacing: ".05em", flexShrink: 0 }}>
          ↺ SYNC
        </button>
      </div>

      {/* Body */}
      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>

        {/* Left Sidebar */}
        <div style={{ width: "132px", background: C.panel, borderRight: `1px solid ${C.border}`, padding: "10px 7px", flexShrink: 0, display: "flex", flexDirection: "column", gap: "5px", overflowY: "auto" }}>
          <DashedBtn onClick={() => setModal({ mode: "single", initial: { label: "", duration: 1, paletteIdx: 5 } })} style={{ marginBottom: "6px" }}>
            + SINGLE EVENT
          </DashedBtn>
          <div style={{ fontSize: "9px", letterSpacing: ".15em", color: C.faint, paddingLeft: 1, marginBottom: "3px" }}>QUICK-DROP</div>
          {presets.map((preset) => {
            const pal      = getPal(preset);
            const isActive = selPreset === preset.id;
            return (
              <div key={preset.id} className="pw" style={{ position: "relative" }}>
                <button
                  onClick={() => { setSelPreset((p) => p === preset.id ? null : preset.id); setSelSingle(null); }}
                  style={{ width: "100%", background: isActive ? pal.bg : C.bg, border: `1px solid ${isActive ? pal.border : C.border}`, borderRadius: "5px", padding: "6px 8px", cursor: "pointer", textAlign: "left", transition: "all .15s", outline: "none", boxShadow: isActive ? `0 0 0 1px ${pal.border}33` : "none" }}
                >
                  <div style={{ width: "100%", height: "3px", borderRadius: "2px", background: pal.border, marginBottom: "5px", opacity: 0.85 }} />
                  <div style={{ fontSize: "11px", fontWeight: 700, letterSpacing: ".02em", color: isActive ? pal.color : C.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{preset.label}</div>
                  <div style={{ fontSize: "9px", color: isActive ? pal.color : C.faint, marginTop: 2 }}>{fmtDur(preset.duration)}</div>
                </button>
                <button className="pencil" onClick={(e) => { e.stopPropagation(); setModal({ mode: "preset-edit", initial: preset }); }}
                  style={{ position: "absolute", top: 4, right: 4, background: C.panel, border: `1px solid ${C.border}`, borderRadius: "3px", padding: "1px 5px", fontSize: "9px", color: C.muted, cursor: "pointer", lineHeight: 1.5, opacity: 0, transition: "opacity .15s" }}>
                  ✎
                </button>
              </div>
            );
          })}
          <div style={{ marginTop: 6 }}>
            <DashedBtn onClick={() => setModal({ mode: "preset-new", initial: {} })}>+ NEW PRESET</DashedBtn>
          </div>
        </div>

        {/* Calendar Grid */}
        <div style={{ flex: 1, overflow: "auto", minWidth: 0 }}>
          <div style={{ display: "grid", gridTemplateColumns: gridCols, position: "sticky", top: 0, zIndex: 20, background: C.header, borderBottom: `2px solid ${C.border2}` }}>
            <div style={{ borderRight: `1px solid ${C.border}` }} />
            {DAYS.map((d, i) => (
              <div key={d} style={{ padding: "7px 4px", textAlign: "center", fontSize: "10px", fontWeight: 700, letterSpacing: ".1em", color: i >= 5 ? "#6366f1" : C.muted, borderRight: i < 6 ? `1px solid ${C.border}` : "none" }}>
                {d}
              </div>
            ))}
          </div>
          {HOURS.map((hour) => (
            <div key={hour} style={{ display: "grid", gridTemplateColumns: gridCols, borderBottom: `1px solid ${C.border}` }}>
              <div style={{ borderRight: `1px solid ${C.border}`, display: "flex", alignItems: "flex-start", justifyContent: "flex-end", padding: "3px 5px 0 0", fontSize: "9px", color: C.faint, letterSpacing: ".04em", fontWeight: 500, height: `${SLOT_H}px` }}>
                {String(hour).padStart(2, "0")}:00
              </div>
              {DAYS.map((_, dayIdx) => (
                <div key={dayIdx} style={{ borderRight: dayIdx < 6 ? `1px solid ${C.border}` : "none", position: "relative", height: `${SLOT_H}px` }}>
                  {Array.from({ length: SUB }, (_, q) => {
                    const isHov    = hovered?.d === dayIdx && hovered?.h === hour && hovered?.q === q;
                    const hasBlock = (blocks[blockKey(dayIdx, hour, q)] || []).length > 0;
                    return (
                      <div key={q} className="qslot"
                        onClick={() => stamp(dayIdx, hour, q)}
                        onMouseEnter={() => setHovered({ d: dayIdx, h: hour, q })}
                        onMouseLeave={() => setHovered(null)}
                        style={{
                          position: "absolute", left: 0, right: 0,
                          top: `${q * SUB_H}px`, height: `${SUB_H}px`,
                          cursor: activeSrc ? "crosshair" : "default",
                          background: isHov && activeSrc ? "rgba(99,102,241,.12)" : "transparent",
                          zIndex: 1,
                          borderTop: q === 2 ? `1px dashed ${C.border}` : q === 1 || q === 3 ? "1px dashed rgba(255,255,255,.025)" : "none",
                        }}
                      >
                        {isHov && activeSrc && !hasBlock && (
                          <div style={{ position: "absolute", left: 2, right: 2, top: 0, height: `${activeSrc.duration * SLOT_H}px`, background: activePal.bg, borderLeft: `3px solid ${activePal.border}`, borderRadius: "4px", opacity: 0.3, zIndex: 2, pointerEvents: "none" }} />
                        )}
                        {isHov && activeSrc && (
                          <div style={{ position: "absolute", right: 4, top: 1, fontSize: "8px", color: "rgba(255,255,255,.3)", zIndex: 3, pointerEvents: "none", letterSpacing: ".04em" }}>
                            {fmtTime(hour, q)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <div style={{ position: "absolute", inset: 0, zIndex: 5, pointerEvents: "none" }}>
                    {Array.from({ length: SUB }, (_, q) => (
                      <div key={q} style={{ position: "absolute", left: 0, right: 0, top: `${q * SUB_H}px`, pointerEvents: "auto" }}>
                        {renderBlocks(dayIdx, hour, q)}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Right Panel: Todos */}
        <div style={{ width: "175px", background: C.panel, borderLeft: `1px solid ${C.border}`, display: "flex", flexDirection: "column", flexShrink: 0 }}>
          <div style={{ position: "sticky", top: 0, background: C.header, borderBottom: `2px solid ${C.border2}`, padding: "8px 8px 9px", zIndex: 20 }}>
            <div style={{ fontSize: "9px", letterSpacing: ".15em", color: C.faint, marginBottom: "8px" }}>TASKS</div>
            <input value={todoInput} onChange={(e) => setTodoInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTodo()} placeholder="add task…"
              style={{ display: "block", width: "100%", background: C.bg, border: `1px solid ${C.border}`, borderRadius: "4px", padding: "5px 7px", color: C.text, fontSize: "10px", outline: "none", fontFamily: "inherit", marginBottom: "6px", boxSizing: "border-box" }}
            />
            <DashedBtn onClick={addTodo}>+ ADD TASK</DashedBtn>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "6px 7px", display: "flex", flexDirection: "column", gap: "4px" }}>
            {!todos.length && <div style={{ fontSize: "10px", color: C.faint, marginTop: "10px", textAlign: "center", lineHeight: 1.7 }}>no tasks yet</div>}
            {todos.map((todo) => (
              <div key={todo.id} className="todo-row" style={{ display: "flex", alignItems: "flex-start", gap: "5px", background: C.bg, border: `1px solid ${C.border}`, borderRadius: "4px", padding: "5px 6px", opacity: todo.done ? 0.65 : 1 }}>
                <input type="checkbox" checked={!!todo.done} onChange={() => toggleTodo(todo.id)} style={{ accentColor: "#6366f1", cursor: "pointer", marginTop: "1px", flexShrink: 0 }} />
                <span style={{ flex: 1, fontSize: "10px", lineHeight: 1.4, color: todo.done ? C.faint : C.muted, textDecoration: todo.done ? "line-through" : "none", wordBreak: "break-word" }}>{todo.text}</span>
                <button className="del-btn" onClick={() => deleteTodo(todo.id)} style={{ background: "none", border: "none", color: C.faint, cursor: "pointer", fontSize: "9px", padding: "0", lineHeight: 1, flexShrink: 0, opacity: 0, transition: "opacity .1s" }}>✕</button>
              </div>
            ))}
          </div>
          {todos.length > 0 && (
            <div style={{ borderTop: `1px solid ${C.border}`, padding: "5px 8px", fontSize: "9px", color: C.faint, display: "flex", justifyContent: "space-between" }}>
              <span>{todos.filter((t) => !t.done).length} left</span>
              <span>{todos.filter((t) => t.done).length} done</span>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}