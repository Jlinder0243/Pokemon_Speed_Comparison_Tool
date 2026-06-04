import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { Sprite } from "../Sprite";

const NATURES = [
  "Hardy","Lonely","Brave","Adamant","Naughty","Bold","Docile","Relaxed",
  "Impish","Lax","Timid","Hasty","Serious","Jolly","Naive","Modest","Mild",
  "Quiet","Rash","Bashful","Calm","Gentle","Sassy","Careful","Quirky",
];

const SP_STATS = [
  { key: "hp", label: "HP" }, { key: "atk", label: "Atk" }, { key: "def", label: "Def" },
  { key: "spa", label: "SpA" }, { key: "spd", label: "SpD" }, { key: "spe", label: "Spe" },
];

// Nature multipliers: [boosted stat, lowered stat] — neutral natures have no entry
const NATURE_EFFECTS = {
  Lonely:{up:"atk",dn:"def"}, Brave:{up:"atk",dn:"spe"}, Adamant:{up:"atk",dn:"spa"}, Naughty:{up:"atk",dn:"spd"},
  Bold:{up:"def",dn:"atk"},   Relaxed:{up:"def",dn:"spe"}, Impish:{up:"def",dn:"spa"}, Lax:{up:"def",dn:"spd"},
  Modest:{up:"spa",dn:"atk"}, Mild:{up:"spa",dn:"def"},    Quiet:{up:"spa",dn:"spe"},  Rash:{up:"spa",dn:"spd"},
  Calm:{up:"spd",dn:"atk"},   Gentle:{up:"spd",dn:"def"},  Sassy:{up:"spd",dn:"spe"}, Careful:{up:"spd",dn:"spa"},
  Timid:{up:"spe",dn:"atk"},  Hasty:{up:"spe",dn:"def"},   Jolly:{up:"spe",dn:"spa"},  Naive:{up:"spe",dn:"spd"},
};

function natureMult(nature, stat) {
  const e = NATURE_EFFECTS[nature];
  if (!e) return 1;
  if (e.up === stat) return 1.1;
  if (e.dn === stat) return 0.9;
  return 1;
}

function calcStat(base, sp, nature, statKey) {
  const baseVal = Math.floor((2 * base + 31) * 50 / 100);
  if (statKey === "hp") return baseVal + 60 + Number(sp);
  return Math.floor((baseVal + 5) * natureMult(nature, statKey)) + Number(sp);
}

const inputCls = "bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:border-red-400";

const EMPTY_FORM = {
  nature: "Hardy", item: "", ability: "",
  sps: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
  moves: ["", "", "", ""], label: "",
};
const EMPTY_SLOT = { pokemon: null, form: null };
const EMPTY_SLOTS = () => Array.from({ length: 6 }, () => ({ ...EMPTY_SLOT }));

function autoLabel(nature, spSpe) { return `${nature} ${Number(spSpe) > 0 ? `+${spSpe} Spe` : "Spread"}`; }
function totalSP(sps) { return Object.values(sps).reduce((a, b) => a + Number(b), 0); }

// ── Showdown parser ─────────────────────────────────────────────────────────

function parseShowdownTeam(text) {
  return text.trim().split(/\n\s*\n/).filter(Boolean).slice(0, 6).map((block) => {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return null;
    const itemMatch = lines[0].match(/@\s*(.+)$/);
    const item = itemMatch ? itemMatch[1].trim() : "";
    const name = lines[0].split("@")[0].replace(/\(.*?\)/g, "").replace(/-\*$/, "").trim();
    const abilityLine = lines.find((l) => l.startsWith("Ability:"));
    const ability = abilityLine ? abilityLine.replace("Ability:", "").trim() : "";
    const natureLine = lines.find((l) => l.endsWith("Nature"));
    const nature = natureLine ? natureLine.replace("Nature", "").trim() : "Hardy";
    const evLine = lines.find((l) => l.startsWith("EVs:"));
    const evs = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    if (evLine) {
      for (const [showKey, key] of [["HP","hp"],["Atk","atk"],["Def","def"],["SpA","spa"],["SpD","spd"],["Spe","spe"]]) {
        const m = evLine.match(new RegExp(`(\\d+)\\s+${showKey}`));
        if (m) evs[key] = Number(m[1]);
      }
    }
    const moves = lines.filter((l) => l.startsWith("- ")).map((l) => l.slice(2).trim()).slice(0, 4);
    return { name, nature, item, ability, evs, moves };
  }).filter(Boolean);
}

// ── Pokemon autocomplete ────────────────────────────────────────────────────

function PokemonCombobox({ allPokemon, onSelect }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function handler(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = query.length < 1 ? [] :
    allPokemon.filter((p) => p.name.toLowerCase().startsWith(query.toLowerCase())).slice(0, 10);

  return (
    <div className="relative" ref={ref}>
      <input
        className={`${inputCls} w-full`}
        placeholder="Search Pokemon…"
        value={query}
        autoFocus
        autoComplete="off"
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => query.length >= 1 && setOpen(true)}
      />
      {open && filtered.length > 0 && (
        <ul className="absolute z-[200] left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg overflow-hidden shadow-xl max-h-52 overflow-y-auto">
          {filtered.map((p) => (
            <li
              key={p.id}
              onMouseDown={() => { onSelect(p); setQuery(""); setOpen(false); }}
              className="flex items-center gap-2 px-3 py-2 text-sm text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
            >
              <Sprite dex={p.sprite_id} size="w-6 h-6" />
              {p.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Move combobox ───────────────────────────────────────────────────────────

function MoveCombobox({ value, onChange, allMoves, placeholder }) {
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => { setQuery(value); }, [value]);
  useEffect(() => {
    function handler(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = query.length < 1 ? [] :
    allMoves.filter((m) => m.toLowerCase().includes(query.toLowerCase())).slice(0, 12);

  function select(move) { setQuery(move); onChange(move); setOpen(false); }

  function handleBlur() {
    setTimeout(() => {
      setOpen(false);
      if (query && allMoves.length > 0 && !allMoves.includes(query)) { setQuery(""); onChange(""); }
    }, 150);
  }

  return (
    <div className="relative" ref={ref}>
      <input
        className={`${inputCls} w-full`}
        placeholder={placeholder}
        value={query}
        autoComplete="off"
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => query.length >= 1 && setOpen(true)}
        onBlur={handleBlur}
      />
      {open && filtered.length > 0 && (
        <ul className="absolute z-50 left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg overflow-hidden shadow-xl max-h-40 overflow-y-auto">
          {filtered.map((m) => (
            <li key={m} onMouseDown={() => select(m)} className="px-3 py-2 text-sm text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer">{m}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Spread form ─────────────────────────────────────────────────────────────

const BASE_KEYS = { hp: "base_hp", atk: "base_atk", def: "base_def", spa: "base_spa", spd: "base_spd", spe: "base_spe" };

function SpreadForm({ pokemon, form, setForm }) {
  const spTotal = totalSP(form.sps);
  const spOver = spTotal > 66;
  const effect = NATURE_EFFECTS[form.nature];

  function setSP(key, val) {
    setForm((f) => ({ ...f, sps: { ...f.sps, [key]: Math.max(0, Math.min(32, Number(val) || 0)) } }));
  }
  function setMove(i, val) {
    setForm((f) => { const moves = [...f.moves]; moves[i] = val; return { ...f, moves }; });
  }

  const finalStats = Object.fromEntries(
    SP_STATS.map(({ key }) => [key, calcStat(pokemon[BASE_KEYS[key]], form.sps[key], form.nature, key)])
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Sprite dex={pokemon.sprite_id} size="w-16 h-16" />
        <div className="flex-1">
          <div className="font-bold text-gray-900 dark:text-white text-base mb-1">{pokemon.name}</div>
          <div className="flex items-center gap-2">
            <span className="text-gray-500 text-sm shrink-0">@</span>
            <input
              className={`${inputCls} flex-1`}
              placeholder="Item (optional)"
              value={form.item}
              onChange={(e) => setForm((f) => ({ ...f, item: e.target.value }))}
            />
          </div>
        </div>
      </div>

      {/* Ability + Nature */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-gray-600 dark:text-gray-400 uppercase tracking-wide mb-1 block">Ability</label>
          {pokemon.abilities?.length > 0 ? (
            <select className={`${inputCls} w-full`} value={form.ability} onChange={(e) => setForm((f) => ({ ...f, ability: e.target.value }))}>
              {pokemon.abilities.map((a) => <option key={a}>{a}</option>)}
            </select>
          ) : (
            <input className={`${inputCls} w-full`} value={form.ability} placeholder="Ability" onChange={(e) => setForm((f) => ({ ...f, ability: e.target.value }))} />
          )}
        </div>
        <div>
          <label className="text-xs text-gray-600 dark:text-gray-400 uppercase tracking-wide mb-1 block">Nature</label>
          <select className={`${inputCls} w-full`} value={form.nature} onChange={(e) => setForm((f) => ({ ...f, nature: e.target.value }))}>
            {NATURES.map((n) => <option key={n}>{n}</option>)}
          </select>
          {effect && (
            <div className="flex gap-2 mt-1 text-xs">
              <span className="text-green-400">+{effect.up.toUpperCase()}</span>
              <span className="text-red-400">−{effect.dn.toUpperCase()}</span>
            </div>
          )}
        </div>
      </div>

      {/* SP inputs */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-xs text-gray-400 uppercase tracking-wide">Stat Points</label>
          <span className={`text-xs font-mono ${spOver ? "text-red-400" : "text-gray-500"}`}>{spTotal} / 66</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {SP_STATS.map(({ key, label }) => {
            const isUp = effect?.up === key;
            const isDn = effect?.dn === key;
            return (
              <div key={key} className="flex flex-col gap-1">
                <div className="flex items-center justify-center gap-1">
                  <label className={`text-xs text-center ${isUp ? "text-green-400 font-semibold" : isDn ? "text-red-400 font-semibold" : "text-gray-500"}`}>
                    {label}
                  </label>
                  {isUp && <span className="text-green-400 text-xs">▲</span>}
                  {isDn && <span className="text-red-400 text-xs">▼</span>}
                </div>
                <input
                  type="number" min={0} max={32} step={1}
                  className={`${inputCls} text-center px-1`}
                  value={form.sps[key]}
                  onChange={(e) => setSP(key, e.target.value)}
                />
                <span className="text-xs text-gray-600 text-center font-mono">{finalStats[key]}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Moves */}
      <div>
        <label className="text-xs text-gray-600 dark:text-gray-400 uppercase tracking-wide mb-1 block">
          Moves
          {pokemon.legal_moves?.length > 0 && (
            <span className="text-gray-600 normal-case font-normal ml-1">({pokemon.legal_moves.length} legal)</span>
          )}
        </label>
        <div className="grid grid-cols-2 gap-2">
          {form.moves.map((m, i) => (
            <MoveCombobox key={i} value={m} onChange={(v) => setMove(i, v)} allMoves={pokemon.legal_moves ?? []} placeholder={`Move ${i + 1}`} />
          ))}
        </div>
      </div>

      {/* Label */}
      <div>
        <label className="text-xs text-gray-600 dark:text-gray-400 uppercase tracking-wide mb-1 block">
          Set Label <span className="text-gray-600 normal-case font-normal">(optional)</span>
        </label>
        <input
          className={`${inputCls} w-full`}
          value={form.label}
          onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
          placeholder={autoLabel(form.nature, form.sps.spe)}
        />
      </div>
    </div>
  );
}

// ── Slot editor modal ───────────────────────────────────────────────────────

function SlotEditor({ allPokemon, initial, onSave, onClose }) {
  const [pokemon, setPokemon] = useState(initial?.pokemon ?? null);
  const [form, setForm] = useState(initial?.form ?? { ...EMPTY_FORM, moves: ["", "", "", ""] });

  function handleSelectPokemon(p) {
    setPokemon(p);
    setForm((f) => ({ ...f, ability: p.abilities?.[0] ?? "" }));
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl w-full max-w-lg p-5 shadow-2xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between mb-4 shrink-0">
          <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200">
            {pokemon ? `${pokemon.name} — Set Details` : "Choose Pokemon"}
          </h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 text-lg leading-none">×</button>
        </div>

        <div className={`flex-1 min-h-0 ${pokemon ? "overflow-y-auto" : "overflow-visible"}`}>
          {!pokemon ? (
            <PokemonCombobox allPokemon={allPokemon} onSelect={handleSelectPokemon} />
          ) : (
            <SpreadForm pokemon={pokemon} form={form} setForm={setForm} />
          )}
        </div>

        {pokemon && (
          <div className="flex gap-3 mt-4 pt-4 border-t border-gray-200 dark:border-gray-800 shrink-0">
            <button
              onClick={() => onSave({ pokemon, form })}
              className="bg-red-500 hover:bg-red-600 text-white font-semibold px-5 py-2 rounded-lg text-sm"
            >
              Confirm
            </button>
            <button
              onClick={() => { setPokemon(null); setForm({ ...EMPTY_FORM, moves: ["", "", "", ""] }); }}
              className="bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 font-semibold px-4 py-2 rounded-lg text-sm"
            >
              Change Pokemon
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Showdown import modal ───────────────────────────────────────────────────

function ShowdownImport({ allPokemon, onImport, onClose }) {
  const [paste, setPaste] = useState("");
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");

  function parse() {
    setError("");
    if (!paste.trim()) { setError("Paste a Showdown team export above."); return; }
    const parsed = parseShowdownTeam(paste);
    if (!parsed.length) { setError("Could not parse any Pokemon from the paste."); return; }
    setPreview(parsed.map((p) => ({
      ...p,
      pokemon: allPokemon.find((ap) => ap.name.toLowerCase() === p.name.toLowerCase()) ?? null,
    })));
  }

  function rowErrors(row) {
    if (!row.pokemon) return [];
    const errs = [];
    const spTotal = Object.values(row.evs).reduce((a, b) => a + Number(b), 0);
    if (spTotal > 66) errs.push(`SP total ${spTotal} > 66`);
    for (const { key, label } of SP_STATS) {
      if (Number(row.evs[key]) > 32) errs.push(`${label} ${row.evs[key]} > 32`);
    }
    const legal = row.pokemon.legal_moves ?? [];
    if (legal.length > 0) {
      const bad = row.moves.filter((m) => m && !legal.includes(m));
      if (bad.length > 0) errs.push(`Unknown move(s): ${bad.join(", ")}`);
    }
    return errs;
  }

  function confirm() {
    const slots = preview
      .filter((row) => row.pokemon !== null)
      .map(({ pokemon, nature, item, ability, evs, moves }) => ({
        pokemon,
        form: {
          nature, item, ability,
          sps: { hp: evs.hp, atk: evs.atk, def: evs.def, spa: evs.spa, spd: evs.spd, spe: evs.spe },
          moves: [...moves, "", "", "", ""].slice(0, 4),
          label: "",
        },
      }));
    onImport(slots);
  }

  const previewErrors = preview ? preview.map(rowErrors) : [];
  const hasBlockingErrors = previewErrors.some((e) => e.length > 0);

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl w-full max-w-2xl p-5 shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between mb-4 shrink-0">
          <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200">Import from Showdown</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 text-lg leading-none">×</button>
        </div>

        {!preview ? (
          <>
            <p className="text-xs text-gray-500 mb-3">
              Paste a full Showdown team export. Each Pokemon becomes a team slot — nothing is saved until you click Save Team.
            </p>
            <textarea
              className={`${inputCls} w-full resize-none flex-1 min-h-[200px] font-mono text-xs`}
              placeholder={"Sneasler @ Focus Sash\nAbility: Poison Touch\nLevel: 50\nEVs: 252 Atk / 4 SpD / 252 Spe\nJolly Nature\n- Close Combat\n..."}
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
            />
            {error && <div className="text-red-400 text-xs mt-2">{error}</div>}
            <div className="flex gap-3 mt-4 shrink-0">
              <button onClick={parse} className="bg-red-500 hover:bg-red-600 text-white font-semibold px-5 py-2 rounded-lg text-sm">Parse</button>
              <button onClick={onClose} className="bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 font-semibold px-5 py-2 rounded-lg text-sm">Cancel</button>
            </div>
          </>
        ) : (
          <>
            <p className="text-xs text-gray-500 mb-3 shrink-0">
              {hasBlockingErrors
                ? "Fix the errors below before loading."
                : "Confirm the parsed slots. These will be added to the team — nothing saved to DB yet."}
            </p>
            <div className="flex-1 overflow-y-auto space-y-2">
              {preview.map((row, i) => {
                const errs = previewErrors[i];
                return (
                  <div
                    key={i}
                    className={`border rounded-lg px-4 py-3 flex items-start gap-3 ${
                      errs.length > 0 ? "bg-red-100 dark:bg-red-950/40 border-red-200 dark:border-red-800" : "bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700"
                    }`}
                  >
                    <Sprite dex={row.pokemon?.sprite_id} size="w-10 h-10" className="mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-gray-800 dark:text-gray-200 text-sm">{row.name}</span>
                        {row.item && <span className="text-gray-500 text-xs">@ {row.item}</span>}
                        {!row.pokemon && <span className="text-yellow-600 text-xs font-medium">not in database — will be skipped</span>}
                      </div>
                      <div className="text-gray-500 text-xs mt-0.5">
                        {row.nature} · Spe {row.evs.spe} SP · Total {Object.values(row.evs).reduce((a, b) => a + b, 0)} SP
                        {row.moves.length > 0 && ` · ${row.moves.slice(0, 2).join(", ")}${row.moves.length > 2 ? "…" : ""}`}
                      </div>
                      {errs.length > 0 && (
                        <div className="mt-1 flex flex-col gap-0.5">
                          {errs.map((e, j) => (
                            <span key={j} className="text-red-400 text-xs">✗ {e}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex gap-3 mt-4 shrink-0">
              <button
                onClick={confirm}
                disabled={hasBlockingErrors}
                className="bg-red-500 hover:bg-red-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold px-5 py-2 rounded-lg text-sm"
              >
                Load into Team
              </button>
              <button onClick={() => setPreview(null)} className="bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 font-semibold px-5 py-2 rounded-lg text-sm">Back</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Team card ───────────────────────────────────────────────────────────────

function TeamCard({ team, spreads, onEdit, onDelete, disabled }) {
  const slots = team.spread_ids.map((id) => spreads.find((s) => s.id === id)).filter(Boolean);
  const display = [...slots, ...Array(Math.max(0, 6 - slots.length)).fill(null)];
  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 flex flex-col gap-4">
      <div className="flex items-start justify-between">
        <span className="font-semibold text-gray-900 dark:text-white text-lg leading-tight">{team.name}</span>
        <div className="flex gap-3 shrink-0 ml-2">
          <button onClick={() => onEdit(team)} disabled={disabled} className="text-gray-500 hover:text-blue-400 text-base disabled:opacity-30 disabled:cursor-not-allowed">✎</button>
          <button onClick={() => window.confirm(`Delete "${team.name}"?`) && onDelete(team.id)} disabled={disabled} className="text-gray-500 hover:text-red-400 text-xl leading-none disabled:opacity-30 disabled:cursor-not-allowed">×</button>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {display.map((s, i) =>
          s ? (
            <div key={s.id} className="aspect-square bg-gray-50 dark:bg-gray-700/40 rounded-xl p-2 flex flex-col items-center justify-center gap-1">
              <div className="flex-1 min-h-0 w-full flex items-center justify-center">
                <Sprite dex={s.pokemon.sprite_id} size="h-full w-auto max-w-full" />
              </div>
              <span className="shrink-0 text-xs text-gray-700 dark:text-gray-300 text-center truncate w-full leading-tight">{s.pokemon.name}</span>
            </div>
          ) : (
            <div key={`empty-${i}`} className="aspect-square bg-gray-100/50 dark:bg-gray-700/20 rounded-xl opacity-20" />
          )
        )}
      </div>
    </div>
  );
}

// ── Validation ──────────────────────────────────────────────────────────────

function validateSlots(slots) {
  const errors = [];
  const seenDex = new Map();
  for (const { pokemon, form } of slots) {
    if (!pokemon || !form) continue;
    if (seenDex.has(pokemon.dex_number)) {
      errors.push(`Duplicate species: ${seenDex.get(pokemon.dex_number)} and ${pokemon.name} share the same dex number`);
    } else {
      seenDex.set(pokemon.dex_number, pokemon.name);
    }
    const spTotal = totalSP(form.sps);
    if (spTotal > 66) errors.push(`${pokemon.name}: SP total ${spTotal} exceeds 66`);
    for (const { key, label } of SP_STATS) {
      if (Number(form.sps[key]) > 32) errors.push(`${pokemon.name}: ${label} SP exceeds 32`);
    }
    const legalMoves = pokemon.legal_moves ?? [];
    if (legalMoves.length > 0) {
      const bad = form.moves.filter((m) => m && !legalMoves.includes(m));
      if (bad.length > 0) errors.push(`${pokemon.name}: invalid move(s): ${bad.join(", ")}`);
    }
  }
  return errors;
}

// ── Main component ──────────────────────────────────────────────────────────

export default function TeamBuilder() {
  const [teams, setTeams] = useState([]);
  const [allSpreads, setAllSpreads] = useState([]);
  const [allPokemon, setAllPokemon] = useState([]);

  // Editor state
  const [editing, setEditing] = useState(null); // null | "new" | team object
  const [teamName, setTeamName] = useState("");
  const [slots, setSlots] = useState(EMPTY_SLOTS());
  const [slotEditorIdx, setSlotEditorIdx] = useState(null);
  const [showImport, setShowImport] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    try {
      const [t, s, p] = await Promise.all([api.getTeams(), api.getSpreads(), api.getPokemon()]);
      setTeams(t);
      setAllSpreads(s);
      setAllPokemon(p);
    } catch {
      setError("Failed to load data. Is the backend running?");
    }
  }

  useEffect(() => { load(); }, []);

  function startNew() {
    setTeamName("");
    setSlots(EMPTY_SLOTS());
    setEditing("new");
    setError("");
  }

  function startEdit(team) {
    setTeamName(team.name);
    const loaded = team.spread_ids.map((id) => {
      const spread = allSpreads.find((s) => s.id === id);
      if (!spread) return { ...EMPTY_SLOT };
      return {
        pokemon: spread.pokemon,
        form: {
          nature: spread.nature,
          item: spread.item ?? "",
          ability: spread.ability ?? "",
          sps: {
            hp:  spread.sp_hp,  atk: spread.sp_atk, def: spread.sp_def,
            spa: spread.sp_spa, spd: spread.sp_spd, spe: spread.sp_spe,
          },
          moves: [...(spread.moves ?? []), "", "", "", ""].slice(0, 4),
          label: spread.label,
        },
      };
    });
    while (loaded.length < 6) loaded.push({ ...EMPTY_SLOT });
    setSlots(loaded);
    setEditing(team);
    setError("");
  }

  function cancelEdit() { setEditing(null); setError(""); }

  function handleSlotSave(idx, slotData) {
    setSlots((prev) => prev.map((s, i) => (i === idx ? slotData : s)));
    setSlotEditorIdx(null);
  }

  function clearSlot(idx) {
    setSlots((prev) => prev.map((s, i) => (i === idx ? { ...EMPTY_SLOT } : s)));
  }

  function handleImport(importedSlots) {
    setSlots((prev) => {
      const next = [...prev];
      importedSlots.forEach((slot, i) => { if (i < 6) next[i] = slot; });
      return next;
    });
    setShowImport(false);
  }

  async function saveTeam() {
    if (!teamName.trim()) { setError("Enter a team name."); return; }
    const filledSlots = slots.filter((s) => s.pokemon !== null);
    if (filledSlots.length === 0) { setError("Add at least one Pokemon."); return; }

    const validationErrors = validateSlots(filledSlots);
    if (validationErrors.length > 0) { setError(validationErrors.join("\n")); return; }

    setSaving(true);
    setError("");
    try {
      const spreadIds = [];
      for (const { pokemon, form } of filledSlots) {
        const label = form.label.trim() || autoLabel(form.nature, form.sps.spe);
        const spread = await api.createSpread({
          pokemon_id: pokemon.id,
          label,
          nature: form.nature,
          item: form.item,
          ability: form.ability,
          moves: form.moves.filter(Boolean),
          sp_hp:  Number(form.sps.hp),  sp_atk: Number(form.sps.atk),
          sp_def: Number(form.sps.def), sp_spa: Number(form.sps.spa),
          sp_spd: Number(form.sps.spd), sp_spe: Number(form.sps.spe),
        });
        spreadIds.push(spread.id);
      }

      if (editing === "new") {
        await api.createTeam({ name: teamName, spread_ids: spreadIds });
      } else {
        await api.updateTeam(editing.id, { name: teamName, spread_ids: spreadIds });
      }

      await load();
      setEditing(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) { await api.deleteTeam(id); await load(); }

  const filledCount = slots.filter((s) => s.pokemon !== null).length;

  return (
    <div>
      {error && editing === null && (
        <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-700 text-red-700 dark:text-red-300 rounded-lg px-4 py-3 mb-4 text-sm">
          {error}
        </div>
      )}
      {slotEditorIdx !== null && (
        <SlotEditor
          allPokemon={allPokemon}
          initial={slots[slotEditorIdx]}
          onSave={(slotData) => handleSlotSave(slotEditorIdx, slotData)}
          onClose={() => setSlotEditorIdx(null)}
        />
      )}
      {showImport && (
        <ShowdownImport allPokemon={allPokemon} onImport={handleImport} onClose={() => setShowImport(false)} />
      )}

      {editing !== null ? (
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-5">
            {editing === "new" ? "New Team" : `Editing: ${editing.name}`}
          </h2>

          {error && (
            <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-700 text-red-700 dark:text-red-300 rounded-lg px-4 py-3 mb-4 text-sm whitespace-pre-line">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-5">
            <div className="flex items-end gap-4">
              <div>
                <label className="text-xs text-gray-600 dark:text-gray-400 uppercase tracking-wide mb-1 block">Team Name</label>
                <input
                  className={`${inputCls} w-64`}
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. Rain Team"
                />
              </div>
              <button
                onClick={() => setShowImport(true)}
                className="bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 text-sm font-medium px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 transition-colors"
              >
                Import Showdown Paste
              </button>
            </div>

            <div>
              <label className="text-xs text-gray-600 dark:text-gray-400 uppercase tracking-wide mb-2 block">
                Pokemon Slots{" "}
                <span className="text-gray-600 normal-case font-normal">({filledCount}/6 filled)</span>
              </label>
              <div className="flex flex-col gap-2">
                {slots.map((slot, idx) => (
                  <div key={idx} className="flex items-center gap-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-4 py-2.5">
                    <span className="text-xs text-gray-600 w-4">{idx + 1}</span>
                    {slot.pokemon ? (
                      <>
                        <Sprite dex={slot.pokemon.sprite_id} size="w-8 h-8" />
                        <div className="flex-1 min-w-0">
                          <span className="font-medium text-gray-800 dark:text-gray-200 text-sm">{slot.pokemon.name}</span>
                          <span className="text-gray-500 text-sm ml-2">
                            {slot.form?.label?.trim() || autoLabel(slot.form?.nature, slot.form?.sps?.spe)}
                          </span>
                        </div>
                        <button onClick={() => setSlotEditorIdx(idx)} className="text-xs text-blue-400 hover:text-blue-300">edit</button>
                        <button onClick={() => clearSlot(idx)} className="text-gray-600 hover:text-red-400 text-base leading-none ml-1">×</button>
                      </>
                    ) : (
                      <button onClick={() => setSlotEditorIdx(idx)} className="text-sm text-gray-500 hover:text-red-400 flex-1 text-left">
                        + Add Pokemon
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={saveTeam}
                disabled={saving || filledCount === 0}
                className="bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-lg transition-colors"
              >
                {saving ? "Saving…" : "Save Team"}
              </button>
              <button onClick={cancelEdit} className="bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 font-semibold px-6 py-2.5 rounded-lg transition-colors">
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">My Teams</h2>
            <button onClick={startNew} disabled={!!error} className="bg-red-500 hover:bg-red-600 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
              + New Team
            </button>
          </div>
          {teams.length === 0 ? (
            <div className="text-center text-gray-500 py-12">
              No teams yet.{" "}
              <button onClick={startNew} disabled={!!error} className="text-red-400 hover:text-red-300 disabled:opacity-40 disabled:cursor-not-allowed">Create one</button>{" "}
              to use the Speed Comparison.
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-6">
              {teams.map((t) => (
                <TeamCard key={t.id} team={t} spreads={allSpreads} onEdit={startEdit} onDelete={handleDelete} disabled={!!error} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
