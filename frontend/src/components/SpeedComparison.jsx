import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { Sprite } from "../Sprite";

const SPEED_ABILITY_MULT = {
  "Sand Rush":    { mult: 2.0, label: "Sand" },
  "Swift Swim":   { mult: 2.0, label: "Rain" },
  "Chlorophyll":  { mult: 2.0, label: "Sun" },
  "Slush Rush":   { mult: 2.0, label: "Snow" },
  "Surge Surfer": { mult: 2.0, label: "E.Terrain" },
  "Unburden":     { mult: 2.0, label: "Unburden" },
  "Quick Feet":   { mult: 1.5, label: "Statused" },
};

// ── Sprite dominant-color extraction ─────────────────────────────────────────

const _colorCache = {};
const _colorInFlight = {};

function extractDominantColor(spriteId) {
  if (_colorCache[spriteId] !== undefined) return Promise.resolve(_colorCache[spriteId]);
  if (_colorInFlight[spriteId]) return _colorInFlight[spriteId];

  _colorInFlight[spriteId] = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const SIZE = 64;
      const canvas = document.createElement("canvas");
      canvas.width = SIZE;
      canvas.height = SIZE;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, SIZE, SIZE);

      const { data } = ctx.getImageData(0, 0, SIZE, SIZE);
      const buckets = {};

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
        if (a < 128) continue;                              // transparent

        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        if (mx < 40) continue;                             // near-black outline
        if (mn > 210 && mx - mn < 25) continue;           // near-white / grey highlight
        const sat = mx === 0 ? 0 : (mx - mn) / mx;
        if (sat < 0.15) continue;                          // desaturated / grey body

        const br = Math.floor(r / 32) * 32 + 16;
        const bg = Math.floor(g / 32) * 32 + 16;
        const bb = Math.floor(b / 32) * 32 + 16;
        const key = `${br},${bg},${bb}`;
        buckets[key] = (buckets[key] || 0) + 1;
      }

      let bestKey = null, bestCount = 0;
      for (const [key, count] of Object.entries(buckets)) {
        if (count > bestCount) { bestCount = count; bestKey = key; }
      }

      let color = "#6B7280";
      if (bestKey) {
        const [cr, cg, cb] = bestKey.split(",").map(Number);
        color = `#${cr.toString(16).padStart(2, "0")}${cg.toString(16).padStart(2, "0")}${cb.toString(16).padStart(2, "0")}`;
      }
      _colorCache[spriteId] = color;
      resolve(color);
    };
    img.onerror = () => { _colorCache[spriteId] = "#6B7280"; resolve("#6B7280"); };
    img.src = `/sprites/${spriteId}.png`;
  });

  return _colorInFlight[spriteId];
}

function useSpriteColors(spriteIds) {
  const [colors, setColors] = useState({});
  const key = [...spriteIds].sort().join(",");

  useEffect(() => {
    if (!spriteIds.length) return;
    let active = true;
    Promise.all(spriteIds.map((id) => extractDominantColor(id).then((c) => [id, c]))).then(
      (pairs) => {
        if (!active) return;
        setColors((prev) => {
          const next = { ...prev };
          pairs.forEach(([id, c]) => { next[id] = c; });
          return next;
        });
      }
    );
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return colors;
}

// ── Pokemon search combobox ──────────────────────────────────────────────────

function PokemonCombobox({ allPokemon, onAdd, excluded }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function handler(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered =
    query.length < 1
      ? []
      : allPokemon
          .filter(
            (p) =>
              !excluded.includes(p.id) &&
              p.name.toLowerCase().startsWith(query.toLowerCase())
          )
          .slice(0, 10);

  function select(pokemon) {
    onAdd(pokemon);
    setQuery("");
    setOpen(false);
  }

  return (
    <div className="relative" ref={ref}>
      <input
        className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:border-red-400 w-full"
        placeholder="Search opponent Pokemon…"
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => query.length >= 1 && setOpen(true)}
        autoComplete="off"
      />
      {open && filtered.length > 0 && (
        <ul className="absolute z-50 left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg overflow-hidden shadow-xl max-h-48 overflow-y-auto">
          {filtered.map((p) => (
            <li
              key={p.id}
              onMouseDown={() => select(p)}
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

// ── Selector grid ─────────────────────────────────────────────────────────────

function SelectorGrid({ label, color, items, activeIds, onToggle, tailwind, onToggleTailwind }) {
  const ringCls    = color === "blue" ? "border-2 border-blue-500 dark:border-blue-400" : "border-2 border-red-500 dark:border-red-400";
  const labelColor = color === "blue" ? "text-blue-400" : "text-red-400";
  const speedColor = color === "blue" ? "text-blue-500 dark:text-blue-400" : "text-red-500 dark:text-red-400";
  const twActive   = color === "blue"
    ? "bg-blue-50 dark:bg-blue-500/20 border-blue-400 text-blue-700 dark:text-blue-300"
    : "bg-red-50 dark:bg-red-500/20 border-red-400 text-red-700 dark:text-red-300";

  return (
    <div className="h-full flex flex-col">
      <div className="shrink-0 flex items-center justify-between mb-2">
        <span className={`text-xs uppercase tracking-wide font-medium ${labelColor}`}>{label}</span>
        <button
          onClick={onToggleTailwind}
          className={`text-xs px-2.5 py-0.5 rounded-full border transition-colors ${
            tailwind ? twActive : "bg-gray-100 dark:bg-gray-700/50 border-gray-300 dark:border-gray-600 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-400 dark:hover:border-gray-500"
          }`}
        >
          ↑↑ Tailwind
        </button>
      </div>
      <div className="flex-1 min-h-0 grid grid-cols-3 grid-rows-2 gap-2">
        {items.map((item) => {
          const isSelected = activeIds.includes(item.id);
          const canSelect  = isSelected || activeIds.length < 2;
          return (
            <button
              key={item.id}
              onClick={() => (isSelected || canSelect) && onToggle(item.id)}
              disabled={!isSelected && !canSelect}
              className={`w-full aspect-square max-h-full place-self-center bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-2 flex flex-col items-center justify-center gap-1 transition-all select-none
                ${!isSelected && !canSelect ? "opacity-40 cursor-not-allowed" : "hover:border-gray-500 cursor-pointer"}
                ${isSelected ? ringCls : ""}`}
            >
              <div className="flex-1 min-h-0 w-full flex items-center justify-center">
                <Sprite dex={item.sprite_id} size="h-full w-auto max-w-full" />
              </div>
              <span className="shrink-0 text-xs text-gray-800 dark:text-gray-200 font-medium leading-tight truncate w-full text-center">{item.name}</span>
              <span className={`shrink-0 text-xs font-mono ${isSelected ? speedColor : "text-gray-500"}`}>{item.speedLabel}</span>
            </button>
          );
        })}
        {Array.from({ length: Math.max(0, 6 - items.length) }).map((_, i) => (
          <div key={`empty-${i}`} className="w-full aspect-square max-h-full place-self-center bg-gray-100/30 dark:bg-gray-800/30 border border-gray-200/30 dark:border-gray-700/30 rounded-xl opacity-20" />
        ))}
      </div>
    </div>
  );
}

// ── Horizontal speed chart ────────────────────────────────────────────────────

function toPercent(value, min, max) {
  if (max === min) return 50;
  return 5 + ((value - min) / (max - min)) * 90;
}

function StageControl({ stage, onInc, onDec }) {
  const btnCls = "text-xs px-1 py-0.5 rounded border transition-colors disabled:opacity-25 disabled:cursor-not-allowed";
  const labelColor = stage > 0 ? "text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-900/20 border-green-300 dark:border-green-700/40"
                   : stage < 0 ? "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-700/40"
                   : "text-gray-400 dark:text-gray-600 border-gray-200/40 dark:border-gray-700/40";
  const labelText  = stage > 0 ? `+${stage}↑` : stage < 0 ? `${stage}↓` : "+0";
  return (
    <div className="flex items-center gap-px">
      <button
        onClick={onDec}
        disabled={stage <= -6}
        className={`${btnCls} border-gray-300 dark:border-gray-600 text-gray-500 hover:text-red-500 dark:hover:text-red-300 hover:border-red-400 dark:hover:border-red-700/60`}
      >
        −1
      </button>
      <span className={`text-xs font-semibold px-1 min-w-[32px] text-center leading-4 border rounded mx-px ${labelColor}`}>
        {labelText}
      </span>
      <button
        onClick={onInc}
        disabled={stage >= 6}
        className={`${btnCls} border-gray-300 dark:border-gray-600 text-gray-500 hover:text-violet-600 dark:hover:text-purple-300 hover:border-violet-400 dark:hover:border-purple-700/60`}
      >
        +1
      </button>
    </div>
  );
}

function HorizontalSpeedChart({
  activeUserData,
  activeEnemyData,
  userAbilityActive,
  enemyScarfActive,
  enemyAbilityActive,
  userStageBoosts,
  enemyStageBoosts,
  userParalysisActive,
  enemyParalysisActive,
  onToggleUserAbility,
  onToggleEnemyScarf,
  onToggleEnemyAbility,
  onToggleUserParalysis,
  onToggleEnemyParalysis,
  onUserStageChange,
  onEnemyStageChange,
  trickRoom,
}) {
  const spriteColors = useSpriteColors(activeEnemyData.map((d) => d.range.sprite_id));
  if (activeUserData.length === 0 && activeEnemyData.length === 0) {
    return (
      <p className="text-center text-gray-600 text-sm py-8">
        Select Pokemon from the grids above to compare speeds.
      </p>
    );
  }

  const allSpeeds = [
    ...activeUserData.map((d) => d.effectiveSpeed),
    ...activeEnemyData.flatMap((d) => [d.effectiveMin, d.effectiveMax]),
  ];
  const min = Math.min(...allSpeeds);
  const max = Math.max(...allSpeeds);
  const range = max - min || 1;
  const step = range <= 40 ? 5 : range <= 80 ? 10 : range <= 160 ? 20 : 30;
  const startTick = Math.ceil(min / step) * step;
  const ticks = [];
  for (let v = startTick; v <= max; v += step) ticks.push(v);

  const numRanges = activeEnemyData.length;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">

      {trickRoom && (
        <div className="shrink-0 flex items-center gap-2 mb-4 px-3 py-2 rounded-lg bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-700/40">
          <span className="text-xs font-semibold text-purple-700 dark:text-purple-300">Trick Room</span>
          <span className="text-xs text-purple-600 dark:text-purple-500">— lower speed acts first. Chart axis unchanged; verdicts below reflect TR order.</span>
        </div>
      )}

      {/* Opponent toggle row */}
      {activeEnemyData.length > 0 && (
        <div className="shrink-0 flex flex-wrap items-center gap-3 mb-4 pb-3 border-b border-gray-200 dark:border-gray-700/50">
          {activeEnemyData.map((d) => {
            const typeColor   = spriteColors[d.range.sprite_id] ?? "#6B7280";
            const abilityInfo = d.speedAbility ? SPEED_ABILITY_MULT[d.speedAbility] : null;
            return (
              <div key={d.range.pokemon_id} className="flex items-center gap-1.5">
                <div className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: typeColor }} />
                <Sprite dex={d.range.sprite_id} size="w-10 h-10" />
                <span className="text-sm text-gray-700 dark:text-gray-300">{d.range.pokemon_name}</span>
                <button
                  onClick={() => onToggleEnemyScarf(d.range.pokemon_id)}
                  className={`text-sm px-2.5 py-1 rounded border transition-colors ${
                    enemyScarfActive[d.range.pokemon_id]
                      ? "bg-yellow-50 dark:bg-yellow-500/20 border-yellow-500 dark:border-yellow-400 text-yellow-700 dark:text-yellow-300"
                      : "bg-gray-100 dark:bg-gray-700/50 border-gray-300 dark:border-gray-600 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                  }`}
                >
                  Scarf
                </button>
                <button
                  onClick={() => onToggleEnemyParalysis(d.range.pokemon_id)}
                  className={`text-sm px-2.5 py-1 rounded border transition-colors ${
                    enemyParalysisActive[d.range.pokemon_id]
                      ? "bg-amber-50 dark:bg-amber-500/20 border-amber-500 dark:border-amber-400 text-amber-700 dark:text-amber-300"
                      : "bg-gray-100 dark:bg-gray-700/50 border-gray-300 dark:border-gray-600 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                  }`}
                >
                  Para
                </button>
                {abilityInfo && (
                  <button
                    onClick={() => onToggleEnemyAbility(d.range.pokemon_id)}
                    className={`text-sm px-2.5 py-1 rounded border transition-colors ${
                      enemyAbilityActive[d.range.pokemon_id]
                        ? "bg-red-50 dark:bg-red-500/20 border-red-400 text-red-700 dark:text-red-300"
                        : "bg-gray-100 dark:bg-gray-700/50 border-gray-300 dark:border-gray-600 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                    }`}
                  >
                    {abilityInfo.label}
                  </button>
                )}
                <StageControl
                  stage={enemyStageBoosts[d.range.pokemon_id] || 0}
                  onInc={() => onEnemyStageChange(d.range.pokemon_id, 1)}
                  onDec={() => onEnemyStageChange(d.range.pokemon_id, -1)}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Scale header */}
      <div className="shrink-0 flex items-center gap-3 mb-1">
        <div className="w-56 shrink-0" />
        <div className="flex-1 relative h-6">
          {ticks.map((v) => (
            <span
              key={v}
              className="absolute text-sm text-gray-400 dark:text-gray-600 -translate-x-1/2 select-none"
              style={{ left: `${toPercent(v, min, max)}%` }}
            >
              {v}
            </span>
          ))}
        </div>
        <div className="w-20 shrink-0" />
      </div>

      {/* One axis row per your selected Pokemon */}
      <div className="flex-1 min-h-0 flex flex-col">
      {activeUserData.map((userData) => {
        const dotLeft      = toPercent(userData.effectiveSpeed, min, max);
        const hasScarfItem = userData.group.entries[0]?.item?.toLowerCase() === "choice scarf";
        const abilityInfo  = userData.abilityInfo;
        const abilityOn    = !!userAbilityActive[userData.group.pokemon_id];
        const trackH       = numRanges > 1 ? 32 : 16;

        return (
          <div key={userData.group.pokemon_id} className="flex-1 flex items-center gap-3">

            {/* Left label */}
            <div className="w-56 shrink-0 flex flex-col items-center justify-center gap-1 py-2">
              <div style={{ height: 'clamp(28px, 40%, 140px)', aspectRatio: '1' }} className="shrink-0">
                <Sprite dex={userData.group.sprite_id} size="w-full h-full" />
              </div>
              <div className="text-sm font-medium text-blue-700 dark:text-blue-200 truncate w-full text-center">{userData.group.pokemon_name}</div>
              <div className="flex items-center gap-1 flex-wrap justify-center">
                {hasScarfItem && (
                  <span className="text-xs bg-yellow-50 dark:bg-yellow-800/40 text-yellow-700 dark:text-yellow-400 border border-yellow-300 dark:border-yellow-700/40 rounded px-1.5 py-0.5">
                    Scarf
                  </span>
                )}
                {abilityInfo && (
                  <button
                    onClick={() => onToggleUserAbility(userData.group.pokemon_id)}
                    className={`text-xs px-1.5 py-0.5 rounded border transition-colors ${
                      abilityOn
                        ? "bg-blue-50 dark:bg-blue-500/20 border-blue-400 text-blue-700 dark:text-blue-300"
                        : "bg-gray-100 dark:bg-gray-700/50 border-gray-300 dark:border-gray-600 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                    }`}
                  >
                    {abilityInfo.label}
                  </button>
                )}
                <button
                  onClick={() => onToggleUserParalysis(userData.group.pokemon_id)}
                  className={`text-xs px-1.5 py-0.5 rounded border transition-colors ${
                    userParalysisActive[userData.group.pokemon_id]
                      ? "bg-amber-50 dark:bg-amber-500/20 border-amber-400 text-amber-700 dark:text-amber-300"
                      : "bg-gray-100 dark:bg-gray-700/50 border-gray-300 dark:border-gray-600 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                  }`}
                >
                  Para
                </button>
                <StageControl
                  stage={userStageBoosts[userData.group.pokemon_id] || 0}
                  onInc={() => onUserStageChange(userData.group.pokemon_id, 1)}
                  onDec={() => onUserStageChange(userData.group.pokemon_id, -1)}
                />
              </div>
            </div>

            {/* Track */}
            <div className="flex-1 relative" style={{ height: 'clamp(16px, 50%, 250px)' }}>
              <div className="absolute inset-0 bg-gray-200/60 dark:bg-gray-700/40 rounded" />

              {/* Opponent ranges (stacked top/bottom when 2) */}
              {activeEnemyData.map((d, i) => {
                const lPct    = toPercent(d.effectiveMin, min, max);
                const rPct    = toPercent(d.effectiveMax, min, max);
                const color   = spriteColors[d.range.sprite_id] ?? "#6B7280";
                const top     = numRanges > 1 ? (i === 0 ? "0%"  : "50%") : "0%";
                const height  = numRanges > 1 ? "50%"                      : "100%";

                return (
                  <div
                    key={d.range.pokemon_id}
                    className="absolute group/range cursor-default"
                    style={{ left: `${lPct}%`, right: `${100 - rPct}%`, top, height }}
                  >
                    <div className="w-full h-full rounded-sm" style={{ backgroundColor: color + "b3" }} />
                    <div className="absolute top-0 bottom-0 left-0 w-px" style={{ backgroundColor: color }} />
                    <div className="absolute top-0 bottom-0 right-0 w-px" style={{ backgroundColor: color }} />

                    {/* Tooltip */}
                    <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-2.5 py-2 whitespace-nowrap opacity-0 group-hover/range:opacity-100 pointer-events-none z-20 shadow-xl flex items-center gap-2">
                      <Sprite dex={d.range.sprite_id} size="w-7 h-7" />
                      <div>
                        <div className="text-xs text-gray-900 dark:text-gray-100 font-medium">{d.range.pokemon_name}</div>
                        <div className="text-xs font-mono" style={{ color }}>
                          {d.effectiveMin}–{d.effectiveMax}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Your Pokemon: vertical line + dot */}
              <div
                className="absolute top-0 bottom-0 w-px bg-blue-400 z-10"
                style={{ left: `${dotLeft}%`, transform: "translateX(-50%)" }}
              />
              <div
                className="absolute w-5 h-5 rounded-full bg-blue-400 ring-2 ring-white dark:ring-gray-900 z-10 -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${dotLeft}%`, top: "50%" }}
              />
            </div>

            {/* Speed value */}
            <div className="w-20 shrink-0 text-right text-sm font-mono text-blue-500 dark:text-blue-400">
              {userData.effectiveSpeed}
            </div>
          </div>
        );
      })}
      </div>
    </div>
  );
}

// ── Matchup matrix ────────────────────────────────────────────────────────────

// rawMaxSpeed = API speed at Timid + 32 SP, no item/ability/tailwind/stage mults
// effectiveMax = rawMaxSpeed × combined active multipliers (slight floor error is ok)
function spNeededToTiePlus(userSpeed, rawMaxSpeed, effectiveMax) {
  const M = effectiveMax / rawMaxSpeed;
  const effTimid0 = Math.floor((rawMaxSpeed - 32) * M);
  if (effTimid0 >= userSpeed) return 0;
  return Math.min(32, Math.ceil((userSpeed - effTimid0) / M));
}

function spNeededToTieNeutral(userSpeed, rawMaxSpeed, effectiveMax) {
  const M = effectiveMax / rawMaxSpeed;
  // Recover neutral base: floor((base_val+5)*1.0) = ceil(timid_0sp / 1.1)
  // where timid_0sp = rawMaxSpeed - 32
  const S = Math.ceil((rawMaxSpeed - 32) / 1.1);
  const effNeutral0  = Math.floor(S * M);
  const effNeutral32 = Math.floor((S + 32) * M);
  if (effNeutral0 >= userSpeed) return 0;
  if (effNeutral32 < userSpeed) return null; // unreachable at neutral nature
  return Math.min(32, Math.ceil((userSpeed - effNeutral0) / M));
}

function spNeededToTieMinus(userSpeed, rawMaxSpeed, effectiveMax) {
  const M = effectiveMax / rawMaxSpeed;
  const S = Math.ceil((rawMaxSpeed - 32) / 1.1);
  const minusBase  = Math.floor(S * 0.9);
  const effMinus0  = Math.floor(minusBase * M);
  const effMinus32 = Math.floor((minusBase + 32) * M);
  if (effMinus0  >= userSpeed) return 0;
  if (effMinus32 <  userSpeed) return null; // can't reach userSpeed even at 32 SP −Spe
  return Math.min(32, Math.ceil((userSpeed - effMinus0) / M));
}

function MatchupMatrix({ activeUserData, activeEnemyData, trickRoom }) {
  if (activeUserData.length === 0 || activeEnemyData.length === 0) return null;

  function verdict(userSpeed, d) {
    if (!trickRoom) {
      if (userSpeed > d.effectiveMax) return { text: "▲ Faster", color: "text-green-600 dark:text-green-400", sub: null };
      if (userSpeed < d.effectiveMin) return { text: "▼ Slower", color: "text-red-500 dark:text-red-400",   sub: null };

      const spPlus    = spNeededToTiePlus(userSpeed, d.range.max_speed, d.effectiveMax);
      const spNeutral = spNeededToTieNeutral(userSpeed, d.range.max_speed, d.effectiveMax);
      const cat       = spPlus <= 8 ? "minimal" : spPlus <= 20 ? "moderate" : "large";
      const catColor  = spPlus <= 8 ? "text-amber-600 dark:text-yellow-300" : spPlus <= 20 ? "text-orange-600 dark:text-orange-400" : "text-red-500 dark:text-red-400";
      return { text: "~ Tie possible", color: "text-amber-600 dark:text-yellow-400", sub: { cat, catColor, spPlus, spNeutral } };
    }

    // Trick Room: lower speed acts first
    if (userSpeed < d.effectiveMin) return { text: "▲ Faster (TR)", color: "text-green-600 dark:text-green-400", sub: null };
    if (userSpeed > d.effectiveMax) return { text: "▼ Slower (TR)", color: "text-red-500 dark:text-red-400",   sub: null };

    // TR tie-possible: show max SP where they still go first (speed < yours)
    // spNeededToTie{nature} is the min SP to TIE you, so one below that they still go first
    const spTieNeutral   = spNeededToTieNeutral(userSpeed, d.range.max_speed, d.effectiveMax);
    const spTieMinus     = spNeededToTieMinus(userSpeed, d.range.max_speed, d.effectiveMax);
    // null → can't reach userSpeed at that nature → always goes first; 0 → already ties at 0 SP
    const spFirstNeutral = spTieNeutral === null ? 32 : spTieNeutral - 1;
    const spFirstMinus   = spTieMinus   === null ? 32 : spTieMinus   - 1;
    // category describes danger under TR: high budget → they easily go first
    const ref      = Math.max(spFirstNeutral, spFirstMinus);
    const cat      = ref >= 21 ? "likely first" : ref >= 9 ? "possible first" : "unlikely first";
    const catColor = ref >= 21 ? "text-green-600 dark:text-green-400" : ref >= 9 ? "text-amber-600 dark:text-yellow-300" : "text-orange-600 dark:text-orange-400";
    return { text: "~ Tie possible", color: "text-yellow-400", sub: { cat, catColor, spFirstNeutral, spFirstMinus, isTR: true } };
  }

  return (
    <div className="shrink-0">
      <div className="text-sm text-gray-600 dark:text-gray-400 uppercase tracking-wide mb-4">Matchup Summary</div>
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className="w-12" />
            {activeUserData.map((d) => (
              <th key={d.group.pokemon_id} className="pb-3 px-2 text-center">
                <div className="flex flex-col items-center gap-1">
                  <Sprite dex={d.group.sprite_id} size="w-10 h-10" />
                  <span className="text-sm text-blue-600 dark:text-blue-300 font-normal">{d.group.pokemon_name}</span>
                  <span className="text-sm text-blue-500 dark:text-blue-400 font-mono">{d.effectiveSpeed}</span>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {activeEnemyData.map((d) => (
            <tr key={d.range.pokemon_id} className="border-t border-gray-200 dark:border-gray-700">
              <td className="py-3 pr-3">
                <div className="flex flex-col items-center gap-1">
                  <Sprite dex={d.range.sprite_id} size="w-10 h-10" />
                  <span className="text-sm text-red-600 dark:text-red-300 font-normal text-center leading-tight" style={{ maxWidth: "80px" }}>
                    {d.range.pokemon_name}
                  </span>
                  <span className="text-sm text-red-500 dark:text-red-400 font-mono">{d.effectiveMin}–{d.effectiveMax}</span>
                </div>
              </td>
              {activeUserData.map((ud) => {
                const v = verdict(ud.effectiveSpeed, d);
                return (
                  <td key={ud.group.pokemon_id} className="text-center py-3 px-2">
                    <div className={`text-base font-bold ${v.color}`}>{v.text}</div>
                    {v.sub && !v.sub.isTR && (
                      <div className="mt-1 space-y-0.5">
                        <div>
                          <span className={`text-sm font-semibold ${v.sub.catColor}`}>{v.sub.cat}</span>
                          <span className="text-sm text-gray-500 ml-1">investment needed</span>
                        </div>
                        <div className="text-sm text-gray-600 dark:text-gray-400 font-mono">
                          <span className="text-gray-700 dark:text-gray-300">{v.sub.spPlus}</span>
                          <span className="text-gray-600"> (+Spe)</span>
                          {v.sub.spNeutral !== null ? (
                            <>
                              <span className="text-gray-600 mx-1">/</span>
                              <span className="text-gray-700 dark:text-gray-300">{v.sub.spNeutral}</span>
                              <span className="text-gray-600"> (neutral)</span>
                            </>
                          ) : (
                            <span className="text-gray-600"> / N/A neutral</span>
                          )}
                        </div>
                      </div>
                    )}
                    {v.sub && v.sub.isTR && (
                      <div className="mt-1 space-y-0.5">
                        <div>
                          <span className={`text-sm font-semibold ${v.sub.catColor}`}>{v.sub.cat}</span>
                          <span className="text-sm text-gray-500 ml-1">under TR</span>
                        </div>
                        <div className="text-sm text-gray-600 dark:text-gray-400 font-mono">
                          <span className="text-gray-600">goes first with ≤</span>
                          <span className="text-gray-300 ml-1">
                            {v.sub.spFirstNeutral < 0 ? "0" : v.sub.spFirstNeutral}
                          </span>
                          <span className="text-gray-600"> SP (neutral)</span>
                          <span className="text-gray-600 mx-1">/</span>
                          <span className="text-gray-700 dark:text-gray-300">
                            {v.sub.spFirstMinus < 0 ? "0" : v.sub.spFirstMinus}
                          </span>
                          <span className="text-gray-600"> SP (−Spe)</span>
                        </div>
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function SpeedComparison() {
  const [teams, setTeams]                 = useState([]);
  const [allPokemon, setAllPokemon]       = useState([]);
  const [selectedTeamId, setSelectedTeamId] = useState("");
  const [enemies, setEnemies]             = useState([]);
  const [result, setResult]               = useState(null);
  const [activeUser, setActiveUser]       = useState([]);
  const [activeEnemy, setActiveEnemy]     = useState([]);
  const [loading, setLoading]             = useState(false);
  const [error, setError]                 = useState("");
  const [userTailwind, setUserTailwind]   = useState(false);
  const [enemyTailwind, setEnemyTailwind] = useState(false);
  const [userAbilityActive, setUserAbilityActive]   = useState({});
  const [enemyScarfActive, setEnemyScarfActive]     = useState({});
  const [enemyAbilityActive, setEnemyAbilityActive] = useState({});
  const [userStageBoosts, setUserStageBoosts]         = useState({});
  const [enemyStageBoosts, setEnemyStageBoosts]       = useState({});
  const [userParalysisActive, setUserParalysisActive] = useState({});
  const [enemyParalysisActive, setEnemyParalysisActive] = useState({});
  const [trickRoom, setTrickRoom]                     = useState(false);

  useEffect(() => {
    Promise.all([api.getTeams(), api.getPokemon("", { lean: true })]).then(([t, p]) => {
      setTeams(t);
      setAllPokemon(p);
    }).catch(() => setError("Failed to load data. Is the backend running?"));
  }, []);

  const selectedTeam = teams.find((t) => t.id === Number(selectedTeamId)) ?? null;

  // ── Effective speed helpers ────────────────────────────────────────────────

  function getEffectiveUserSpeed(group) {
    const entry = group.entries[0];
    if (!entry) return 0;
    const scarfMult     = entry.item?.toLowerCase() === "choice scarf" ? 1.5 : 1.0;
    const abilityInfo   = SPEED_ABILITY_MULT[entry.ability];
    const abilityMult   = abilityInfo && userAbilityActive[group.pokemon_id] ? abilityInfo.mult : 1.0;
    const tailwindMult  = userTailwind ? 2.0 : 1.0;
    const stages        = userStageBoosts[group.pokemon_id] || 0;
    const stageMult     = stages > 0 ? (2 + stages) / 2 : stages < 0 ? 2 / (2 - stages) : 1.0;
    const paralysisMult = userParalysisActive[group.pokemon_id] ? 0.5 : 1.0;
    return Math.floor(entry.speed_stat * scarfMult * abilityMult * stageMult * tailwindMult * paralysisMult);
  }

  function getEffectiveEnemyRange(range) {
    const enemyP       = allPokemon.find((p) => p.id === range.pokemon_id);
    const speedAbility = enemyP?.abilities.find((a) => SPEED_ABILITY_MULT[a]) ?? null;
    const scarfMult     = enemyScarfActive[range.pokemon_id] ? 1.5 : 1.0;
    const abilityMult   = speedAbility && enemyAbilityActive[range.pokemon_id]
      ? SPEED_ABILITY_MULT[speedAbility].mult : 1.0;
    const tailwindMult  = enemyTailwind ? 2.0 : 1.0;
    const stages        = enemyStageBoosts[range.pokemon_id] || 0;
    const stageMult     = stages > 0 ? (2 + stages) / 2 : stages < 0 ? 2 / (2 - stages) : 1.0;
    const paralysisMult = enemyParalysisActive[range.pokemon_id] ? 0.5 : 1.0;
    return {
      effectiveMin: Math.floor(range.min_speed * scarfMult * abilityMult * stageMult * tailwindMult * paralysisMult),
      effectiveMax: Math.floor(range.max_speed * scarfMult * abilityMult * stageMult * tailwindMult * paralysisMult),
      speedAbility,
    };
  }

  // ── Derived data for grids and chart ──────────────────────────────────────

  const userGridItems = result
    ? result.user_groups.map((g) => ({
        id: g.pokemon_id,
        name: g.pokemon_name,
        sprite_id: g.sprite_id,
        speedLabel: String(getEffectiveUserSpeed(g)),
      }))
    : [];

  const enemyGridItems = result
    ? result.enemy_ranges.map((r) => {
        const { effectiveMin, effectiveMax } = getEffectiveEnemyRange(r);
        return {
          id: r.pokemon_id,
          name: r.pokemon_name,
          sprite_id: r.sprite_id,
          speedLabel: effectiveMin === effectiveMax ? String(effectiveMin) : `${effectiveMin}–${effectiveMax}`,
        };
      })
    : [];

  const activeUserData = result
    ? result.user_groups
        .filter((g) => activeUser.includes(g.pokemon_id))
        .map((g) => ({
          group: g,
          effectiveSpeed: getEffectiveUserSpeed(g),
          abilityInfo: SPEED_ABILITY_MULT[g.entries[0]?.ability] ?? null,
        }))
    : [];

  const activeEnemyData = result
    ? result.enemy_ranges
        .filter((r) => activeEnemy.includes(r.pokemon_id))
        .map((r) => {
          const { effectiveMin, effectiveMax, speedAbility } = getEffectiveEnemyRange(r);
          return { range: r, effectiveMin, effectiveMax, speedAbility };
        })
    : [];

  // ── Interaction handlers ───────────────────────────────────────────────────

  function addEnemy(pokemon) {
    if (enemies.length >= 6 || enemies.some((e) => e.id === pokemon.id)) return;
    setEnemies((prev) => [...prev, { id: pokemon.id, name: pokemon.name, sprite_id: pokemon.sprite_id }]);
    setResult(null);
  }

  function removeEnemy(id) {
    setEnemies((prev) => prev.filter((e) => e.id !== id));
    setActiveEnemy((prev) => prev.filter((eid) => eid !== id));
    setResult(null);
  }

  async function compare() {
    setError("");
    if (!selectedTeam) { setError("Select a team."); return; }
    if (enemies.length === 0) { setError("Add at least one opponent Pokemon."); return; }
    setLoading(true);
    setResult(null);
    setActiveUser([]);
    setActiveEnemy([]);
    setUserAbilityActive({});
    setEnemyScarfActive({});
    setEnemyAbilityActive({});
    setUserStageBoosts({});
    setEnemyStageBoosts({});
    setUserParalysisActive({});
    setEnemyParalysisActive({});
    setTrickRoom(false);
    try {
      const res = await api.speedByPokemon({
        user_spread_ids: selectedTeam.spread_ids,
        enemy_pokemon_ids: enemies.map((e) => e.id),
      });
      setResult(res);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function toggleUser(pokemonId) {
    setActiveUser((prev) => {
      if (prev.includes(pokemonId)) return prev.filter((id) => id !== pokemonId);
      if (prev.length >= 2) return [...prev.slice(1), pokemonId];
      return [...prev, pokemonId];
    });
  }

  function toggleEnemy(pokemonId) {
    setActiveEnemy((prev) => {
      if (prev.includes(pokemonId)) return prev.filter((id) => id !== pokemonId);
      if (prev.length >= 2) return [...prev.slice(1), pokemonId];
      return [...prev, pokemonId];
    });
  }

  const inputCls =
    "bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:border-blue-400";

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4 min-w-[1000px]">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 shrink-0">Speed Comparison</h2>

      {error && (
        <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-700 text-red-700 dark:text-red-300 rounded-lg px-4 py-3 text-sm shrink-0">
          {error}
        </div>
      )}

      <div className="flex-1 flex gap-6 min-h-[500px]">

        {/* ── Left panel: setup + selectors ── */}
        <div className="flex-1 min-w-0 flex flex-col gap-4 overflow-hidden bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">

          <div>
            <label className="text-xs text-gray-600 dark:text-gray-400 uppercase tracking-wide mb-1 block">Your Team</label>
            {teams.length === 0 ? (
              <div className="text-sm text-gray-500 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2">
                No teams saved — create one in My Teams.
              </div>
            ) : (
              <select
                className={`${inputCls} w-full`}
                value={selectedTeamId}
                onChange={(e) => { setSelectedTeamId(e.target.value); setResult(null); }}
              >
                <option value="">Select a team…</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="text-xs text-gray-600 dark:text-gray-400 uppercase tracking-wide mb-1 block">
              Opponents <span className="text-gray-600 normal-case font-normal">({enemies.length}/6)</span>
            </label>
            {enemies.length < 6 && (
              <PokemonCombobox
                allPokemon={allPokemon}
                onAdd={addEnemy}
                excluded={enemies.map((e) => e.id)}
              />
            )}
            {enemies.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {enemies.map((e) => (
                  <span key={e.id} className="flex items-center gap-1.5 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 text-sm px-3 py-1.5 rounded-lg">
                    <Sprite dex={e.sprite_id} size="w-8 h-8" />
                    {e.name}
                    <button onClick={() => removeEnemy(e.id)} className="text-gray-500 hover:text-red-400 leading-none ml-0.5">×</button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={compare}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold px-4 py-2.5 rounded-lg transition-colors w-full"
          >
            {loading ? "Loading…" : "Compare Speeds"}
          </button>

          {result && (
            <>
              {/* Global modifiers */}
              <div className="shrink-0 flex items-center gap-3">
                <span className="text-xs text-gray-500 uppercase tracking-wide">Global</span>
                <button
                  onClick={() => setTrickRoom((v) => !v)}
                  className={`text-sm px-3 py-1.5 rounded-lg border font-medium transition-colors ${
                    trickRoom
                      ? "bg-purple-50 dark:bg-purple-500/20 border-purple-400 text-purple-700 dark:text-purple-300"
                      : "bg-gray-100 dark:bg-gray-700/50 border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 hover:border-gray-400 dark:hover:border-gray-500"
                  }`}
                >
                  Trick Room
                </button>
                {trickRoom && (
                  <span className="text-xs text-purple-400">Lower speed acts first</span>
                )}
              </div>

              {/* Selector grids — each takes equal share of remaining height */}
              <div className="flex-1 min-h-0 flex flex-col gap-4">
                <div className="flex-1 min-h-0">
                  <SelectorGrid
                    label="Your Team — select up to 2"
                    color="blue"
                    items={userGridItems}
                    activeIds={activeUser}
                    onToggle={toggleUser}
                    tailwind={userTailwind}
                    onToggleTailwind={() => setUserTailwind((v) => !v)}
                  />
                </div>
                <div className="flex-1 min-h-0">
                  <SelectorGrid
                    label="Opponents — select up to 2"
                    color="red"
                    items={enemyGridItems}
                    activeIds={activeEnemy}
                    onToggle={toggleEnemy}
                    tailwind={enemyTailwind}
                    onToggleTailwind={() => setEnemyTailwind((v) => !v)}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* ── Right panel: chart + matrix ── */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-4 overflow-hidden bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
          {result ? (
            <>
              <HorizontalSpeedChart
                activeUserData={activeUserData}
                activeEnemyData={activeEnemyData}
                userAbilityActive={userAbilityActive}
                enemyScarfActive={enemyScarfActive}
                enemyAbilityActive={enemyAbilityActive}
                userStageBoosts={userStageBoosts}
                enemyStageBoosts={enemyStageBoosts}
                userParalysisActive={userParalysisActive}
                enemyParalysisActive={enemyParalysisActive}
                onToggleUserAbility={(id) => setUserAbilityActive((p) => ({ ...p, [id]: !p[id] }))}
                onToggleEnemyScarf={(id) => setEnemyScarfActive((p) => ({ ...p, [id]: !p[id] }))}
                onToggleEnemyAbility={(id) => setEnemyAbilityActive((p) => ({ ...p, [id]: !p[id] }))}
                onToggleUserParalysis={(id) => setUserParalysisActive((p) => ({ ...p, [id]: !p[id] }))}
                onToggleEnemyParalysis={(id) => setEnemyParalysisActive((p) => ({ ...p, [id]: !p[id] }))}
                onUserStageChange={(id, delta) => setUserStageBoosts((p) => ({ ...p, [id]: Math.max(-6, Math.min(6, (p[id] || 0) + delta)) }))}
                onEnemyStageChange={(id, delta) => setEnemyStageBoosts((p) => ({ ...p, [id]: Math.max(-6, Math.min(6, (p[id] || 0) + delta)) }))}
                trickRoom={trickRoom}
              />
              <MatchupMatrix activeUserData={activeUserData} activeEnemyData={activeEnemyData} trickRoom={trickRoom} />
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-gray-400 dark:text-gray-600 text-sm">
              Select a team and opponents, then click Compare Speeds.
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
