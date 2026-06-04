"""FastAPI application: route handlers for Pokemon, spreads, teams, and speed comparison."""
from contextlib import asynccontextmanager

from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

import database
import models
import schemas
from damage_calc import calc_speed, MOVES as LEGAL_MOVES
from seed_data import seed_pokemon
from pokemon_data import get_abilities, get_moves, SPRITE_IDS


@asynccontextmanager
async def lifespan(app: FastAPI):
    db = database.SessionLocal()
    try:
        seed_pokemon(db)
    finally:
        db.close()
    yield


app = FastAPI(title="Pokemon Champions Spreads", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

models.Base.metadata.create_all(bind=database.engine)


# ── Pokemon ────────────────────────────────────────────────────────────────

def _enrich(p: models.Pokemon) -> dict:
    d = {c.name: getattr(p, c.name) for c in p.__table__.columns}
    d["abilities"] = get_abilities(p.name)
    d["legal_moves"] = get_moves(p.name)
    d["sprite_id"] = SPRITE_IDS.get(p.name, p.dex_number)
    return d


def _enrich_lean(p: models.Pokemon) -> dict:
    d = {c.name: getattr(p, c.name) for c in p.__table__.columns}
    d["abilities"] = get_abilities(p.name)
    d["sprite_id"] = SPRITE_IDS.get(p.name, p.dex_number)
    return d


def _enrich_spread(s: models.Spread) -> dict:
    d = {c.name: getattr(s, c.name) for c in s.__table__.columns}
    d["pokemon"] = _enrich(s.pokemon)
    return d


@app.get("/pokemon", response_model=list[schemas.PokemonOut])
def list_pokemon(search: str = "", lean: bool = False, db: Session = Depends(database.get_db)):
    q = db.query(models.Pokemon)
    if search:
        q = q.filter(models.Pokemon.name.ilike(f"%{search}%"))
    rows = q.order_by(models.Pokemon.name).all()
    enrich = _enrich_lean if lean else _enrich
    return [enrich(p) for p in rows]


@app.get("/pokemon/{pokemon_id}", response_model=schemas.PokemonOut)
def get_pokemon(pokemon_id: int, db: Session = Depends(database.get_db)):
    p = db.query(models.Pokemon).filter(models.Pokemon.id == pokemon_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Pokemon not found")
    return _enrich(p)


@app.get("/moves", response_model=list[str])
def list_moves():
    return sorted(LEGAL_MOVES.keys())


# ── Spreads ────────────────────────────────────────────────────────────────

@app.get("/spreads", response_model=list[schemas.SpreadOut])
def list_spreads(
    pokemon_id: int | None = None,
    custom_only: bool = False,
    db: Session = Depends(database.get_db),
):
    q = db.query(models.Spread)
    if pokemon_id is not None:
        q = q.filter(models.Spread.pokemon_id == pokemon_id)
    if custom_only:
        q = q.filter(models.Spread.is_custom.is_(True))
    return [_enrich_spread(s) for s in q.all()]


@app.post("/spreads", response_model=schemas.SpreadOut, status_code=201)
def create_spread(spread: schemas.SpreadCreate, db: Session = Depends(database.get_db)):
    pokemon = db.query(models.Pokemon).filter(models.Pokemon.id == spread.pokemon_id).first()
    if not pokemon:
        raise HTTPException(status_code=404, detail="Pokemon not found")
    db_spread = models.Spread(**spread.model_dump(), is_custom=True)
    db.add(db_spread)
    db.commit()
    db.refresh(db_spread)
    return _enrich_spread(db_spread)


@app.put("/spreads/{spread_id}", response_model=schemas.SpreadOut)
def update_spread(spread_id: int, data: schemas.SpreadUpdate, db: Session = Depends(database.get_db)):
    spread = db.query(models.Spread).filter(models.Spread.id == spread_id).first()
    if not spread:
        raise HTTPException(status_code=404, detail="Spread not found")
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(spread, field, value)
    sp_fields = ["sp_hp", "sp_atk", "sp_def", "sp_spa", "sp_spd", "sp_spe"]
    total = sum(getattr(spread, f) for f in sp_fields)
    if total > 66:
        raise HTTPException(status_code=422, detail=f"Total SP cannot exceed 66 (got {total})")
    db.commit()
    db.refresh(spread)
    return _enrich_spread(spread)


@app.delete("/spreads/{spread_id}", status_code=204)
def delete_spread(spread_id: int, db: Session = Depends(database.get_db)):
    spread = db.query(models.Spread).filter(models.Spread.id == spread_id).first()
    if not spread:
        raise HTTPException(status_code=404, detail="Spread not found")
    db.delete(spread)
    db.commit()


# ── Damage Calculation (disabled) ─────────────────────────────────────────

# @app.post("/damage", response_model=schemas.DamageResult)
# def calculate_damage(req: schemas.DamageRequest, db: Session = Depends(database.get_db)):
#     ...


# ── Teams ──────────────────────────────────────────────────────────────────

@app.get("/teams", response_model=list[schemas.TeamOut])
def list_teams(db: Session = Depends(database.get_db)):
    return db.query(models.Team).order_by(models.Team.name).all()


@app.post("/teams", response_model=schemas.TeamOut, status_code=201)
def create_team(team: schemas.TeamCreate, db: Session = Depends(database.get_db)):
    db_team = models.Team(**team.model_dump())
    db.add(db_team)
    db.commit()
    db.refresh(db_team)
    return db_team


@app.put("/teams/{team_id}", response_model=schemas.TeamOut)
def update_team(team_id: int, data: schemas.TeamUpdate, db: Session = Depends(database.get_db)):
    team = db.query(models.Team).filter(models.Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(team, field, value)
    db.commit()
    db.refresh(team)
    return team


@app.delete("/teams/{team_id}", status_code=204)
def delete_team(team_id: int, db: Session = Depends(database.get_db)):
    team = db.query(models.Team).filter(models.Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    db.delete(team)
    db.commit()


# ── Speed Comparison ───────────────────────────────────────────────────────

def _spread_to_speed_entry(spread: models.Spread) -> schemas.SpeedEntry:
    return schemas.SpeedEntry(
        spread_id=spread.id,
        pokemon_name=spread.pokemon.name,
        label=spread.label,
        speed_stat=calc_speed(base=spread.pokemon.base_spe, sp=spread.sp_spe, nature=spread.nature),
        item=spread.item,
        ability=spread.ability,
    )


@app.post("/speed/by-pokemon", response_model=schemas.SpeedByPokemonResult)
def speed_by_pokemon(req: schemas.SpeedByPokemonRequest, db: Session = Depends(database.get_db)):
    # Group user spreads by Pokemon so multiple spreads for the same Pokemon share one chart entry
    user_map: dict[int, schemas.SpeedPokemonGroup] = {}
    for sid in req.user_spread_ids:
        spread = db.query(models.Spread).filter(models.Spread.id == sid).first()
        if not spread:
            continue
        pid = spread.pokemon_id
        if pid not in user_map:
            user_map[pid] = schemas.SpeedPokemonGroup(
                pokemon_id=pid,
                pokemon_name=spread.pokemon.name,
                sprite_id=SPRITE_IDS.get(spread.pokemon.name, spread.pokemon.dex_number),
                entries=[],
            )
        user_map[pid].entries.append(_spread_to_speed_entry(spread))

    # Enemy ranges span all SP/nature combinations — no spread needed, just base stat
    enemy_ranges: list[schemas.EnemySpeedRange] = []
    for pokemon_id in req.enemy_pokemon_ids:
        pokemon = db.query(models.Pokemon).filter(models.Pokemon.id == pokemon_id).first()
        if not pokemon:
            continue
        enemy_ranges.append(schemas.EnemySpeedRange(
            pokemon_id=pokemon_id,
            pokemon_name=pokemon.name,
            sprite_id=SPRITE_IDS.get(pokemon.name, pokemon.dex_number),
            min_speed=calc_speed(base=pokemon.base_spe, sp=0,  nature="Brave"),
            max_speed=calc_speed(base=pokemon.base_spe, sp=32, nature="Timid"),
        ))

    return schemas.SpeedByPokemonResult(
        user_groups=list(user_map.values()),
        enemy_ranges=enemy_ranges,
    )
