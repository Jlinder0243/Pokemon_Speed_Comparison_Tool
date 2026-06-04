# Pokemon Champions — Spread Dex

![Demo](demo.gif)

A full-stack competitive toolkit for **Pokemon Champions**. Handles the complete workflow of building and saving team spreads, importing from Showdown paste format, and comparing speeds against opponents with real-time modifier controls.

> **Pokemon Champions** replaces EVs/IVs with a simpler **Stat Point (SP)** system: 66 SP per Pokemon, max 32 per stat, 1 SP = +1 to the final computed stat. This tool implements and enforces those mechanics throughout.

---

## Features

### Team Builder

- Create spreads for all regulation M-A format-legal Pokemon — nature, item, ability, moves, and per-stat SP allocation
- Live stat preview with nature highlighting (boosted/lowered stats shown in green/red)
- Searchable move combobox filtered to each Pokemon's full learnset (12,000+ entries sourced from Showdown data)
- **Showdown paste import** — parses Champions-format exports, validates SP bounds, move legality, and banned items, then loads into editable slots
- Atomic team save: creates each spread sequentially, then creates the team referencing their IDs

### Speed Comparison

- Select a saved team and up to 6 opponent Pokemon to compare
- **Visual range chart**: your Pokemon's exact speed plotted as a dot; each opponent shown as a colored range bar spanning their full possible speed at 0 SP −nature through 32 SP +nature
- Range bar colors are extracted at runtime from each sprite via canvas pixel sampling, then cached for the session
- **Live modifier stack** — all reflected instantly in the chart and matchup matrix:
  - Per-side Tailwind (×2)
  - Global Trick Room — inverts speed order and recalculates tie thresholds throughout
  - Per-Pokemon: Choice Scarf (auto-detected from saved item), speed abilities (Sand Rush, Swift Swim, Chlorophyll, etc.), stat stage counter (−6 to +6)
- **Matchup matrix**: Faster / Slower / Tie possible for each user-vs-opponent pair
  - Tie cells show the minimum SP the opponent needs to tie or outspeed, at +Spe and neutral natures
  - Under Trick Room: shows the maximum SP where the opponent still goes first (neutral and −Spe natures)

---

## Tech Stack

| Layer | Tech |
|---|---|
| Backend | Python 3.10 · FastAPI · SQLAlchemy · SQLite |
| Frontend | React 18 · Vite 5 · Tailwind CSS 3 |

Single-command launcher starts both servers and opens the browser. State is persisted to a local SQLite database — no accounts, no network connectivity required beyond initial setup.

---

## Setup

**Requirements:** Python 3.10+, Node.js 18+

```bash
# Backend
cd backend
pip install -r requirements.txt

# Frontend
cd frontend
npm install
```

### Sprites

Sprites are not included in this repository (Nintendo/Game Freak IP). The app runs without sprites — missing images are silently hidden.

All sprites go in `frontend/public/sprites/` named `{id}.png`.

**Step 1 — Clone the pokeAPI sprites repo**

```bash
git clone --depth=1 https://github.com/PokeAPI/sprites.git
```

**Step 2 — Copy base-form sprites** (named by dex number)

```bash
cp sprites/sprites/pokemon/versions/generation-v/black-white/*.png frontend/public/sprites/
```

**Step 3 — Copy alternate-form sprites** (Rotom forms, Hisuian forms, standard Gen 6 Megas — already named by their form ID)

```bash
cp sprites/sprites/pokemon/1*.png frontend/public/sprites/
```

This covers all the high-numbered form IDs the app uses. The exact IDs the app requests are listed in `SPRITE_IDS` in `backend/pokemon_data.py`.

**Step 4 — Champions-exclusive Mega sprites** (IDs 10272–10297)

These 26 Mega designs have no pokeAPI equivalent and must be sourced separately, named by their ID. The full `id → Pokemon` mapping is in `SPRITE_IDS` in `backend/pokemon_data.py`.

### Run

```bash
python app.py
```

Starts FastAPI on `http://localhost:8000` and Vite on `http://localhost:5173`, then opens the browser. Press `Ctrl+C` to stop both.

**API docs:** `http://localhost:8000/docs`

---

## Project Structure

```
pokemon/
├── app.py                  # Single-command launcher
├── backend/
│   ├── main.py             # FastAPI app + all route handlers
│   ├── models.py           # SQLAlchemy ORM models (Pokemon, Spread, Team)
│   ├── schemas.py          # Pydantic request/response schemas
│   ├── damage_calc.py      # Stat formulas, speed calc, move table
│   ├── pokemon_data.py     # Abilities, MOVE_POOL, and sprite ID overrides
│   ├── seed_data.py        # Startup seeder — Pokemon base stats
│   ├── gen_learnsets.py    # One-shot script: fetches Showdown data, regenerates MOVE_POOL
│   └── learnsets_out.py    # Last generated MOVE_POOL output (splice target)
└── frontend/src/
    ├── App.jsx             # Two-tab shell with dark/light mode toggle
    ├── api.js              # Typed fetch wrapper for all API calls
    ├── Sprite.jsx          # Sprite component with silent fallback
    └── components/
        ├── TeamBuilder.jsx     # Team building + Showdown import
        └── SpeedComparison.jsx # Speed chart + matchup matrix
```

---

## API

| Method | Path | Description |
|---|---|---|
| `GET` | `/pokemon` | All Pokemon with abilities and learnsets injected (`?lean=true` omits learnsets) |
| `GET` | `/moves` | All format-legal move names |
| `GET` | `/spreads` | Saved spreads (`?pokemon_id=`, `?custom_only=true`) |
| `POST` | `/spreads` | Create spread — validates SP total ≤ 66 |
| `PUT` | `/spreads/{id}` | Update spread |
| `DELETE` | `/spreads/{id}` | Delete spread |
| `GET` | `/teams` | All saved teams |
| `POST` | `/teams` | Create team |
| `PUT` | `/teams/{id}` | Update team |
| `DELETE` | `/teams/{id}` | Delete team |
| `POST` | `/speed/by-pokemon` | Speed comparison — returns computed user speeds + opponent ranges |

---

## Notes

- Delete `backend/pokemon_spreads.db` to reset all user data. Pokemon base stats are reseeded automatically on next startup.
- Damage calculation is implemented in `damage_calc.py` but the `/damage` endpoint is currently disabled.
- Moveset validation enforces that saved spreads reference only legal moves, keeping spreads valid for potential future tooling integration.

---

## Move Data

### How move pools are generated

`gen_learnsets.py` fetches Showdown's `learnsets.json` and builds `MOVE_POOL` — the per-Pokemon list of legal moves shown in the spread editor. It takes the union of all moves learnable across Gen 6–9, so moves accessible via HOME transfer or older-gen TMs are included.

Mega forms always inherit their base form's move pool exactly. The script enforces this: each mega uses the same Showdown learnset entry as its base, and receives the same manual additions.

The last generated output is committed to `backend/learnsets_out.py`. This file is the raw `MOVE_POOL` dict before it is spliced into `pokemon_data.py`, and serves as a diff target if you re-run the generator.

### Why moves were manually added

Showdown's `learnsets.json` has three known gaps that require manual patches via the `EXTRA` dict in `gen_learnsets.py`:

**1. Egg-move propagation gaps (Galar-native Pokemon)**

Showdown does not propagate egg moves from pre-evolutions into final-evolution entries for Pokemon with a Gen 8 debut. For example, Roost and Defog appear on Rookidee as egg moves but are absent from Corviknight's entry entirely. These moves are legal in Champions (breed the base form, evolve) and are patched manually.

| Pokemon | Added moves | Source |
|---|---|---|
| Corviknight | Defog, Roost | Rookidee egg move |
| Hatterene | After You, Nuzzle, Quash | Hatenna egg move |
| Dragapult | Disable | Dreepy egg move |
| Flapple, Appletun | Sucker Punch | Applin egg move |

**2. Missing Gen 9 source codes in Showdown**

Some moves that are clearly legal in Gen 9 competitive play lack a Gen 9 source code in Showdown's data (e.g. coded as `7S0` rather than a `9` prefix), so the generator's Gen 6–9 filter excludes them. These are patched for affected Pokemon (Incineroar, Sneasler, Weavile, Kingambit, and others).

**3. Champions-specific tutor moves**

Champions adds a tutor move pool beyond what any standard game offers. These moves were sourced from [RotomLabs](https://rotomlabs.net/dex/champions/) for each Pokemon and diffed against the Showdown-derived base. Where Champions grants moves the base games don't, they are added to `EXTRA` for the base form (and automatically inherited by the mega).

### Refreshing or modifying move data

**To pull the latest Showdown learnsets** (e.g. after a game update adds new moves):

```bash
cd backend
python gen_learnsets.py > learnsets_out.py
```

Then splice the new `MOVE_POOL` block into `pokemon_data.py`, replacing everything between the `MOVE_POOL: dict[str, list[str]] = {` line and its closing `}`.

**To add a move manually** (e.g. a newly confirmed Champions tutor move):

Add it to the relevant Pokemon's list in the `EXTRA` dict in `gen_learnsets.py`, then re-run the script and splice. Moves added to a base form are automatically propagated to all its Mega forms.

**To add a new Pokemon entirely:**

1. Add base stats to `POKEMON_DATA` in `seed_data.py`
2. Add abilities to `ABILITIES` in `pokemon_data.py`
3. Add a `POKE_MAP` entry in `gen_learnsets.py` (primary Showdown ID + base fallback for megas), re-run, and splice
4. Add a `SPRITE_IDS` entry in `pokemon_data.py` if the sprite isn't named by dex number
