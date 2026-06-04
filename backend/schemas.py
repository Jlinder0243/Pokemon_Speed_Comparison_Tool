"""Pydantic schemas for API request validation and response serialization."""
from pydantic import BaseModel, Field, model_validator
from typing import Optional


class PokemonOut(BaseModel):
    id: int
    name: str
    dex_number: int
    sprite_id: int = 0
    types: list[str]
    abilities: list[str] = []
    legal_moves: list[str] = []
    base_hp: int
    base_atk: int
    base_def: int
    base_spa: int
    base_spd: int
    base_spe: int

    model_config = {"from_attributes": True}


class SpreadBase(BaseModel):
    label: str
    nature: str
    item: Optional[str] = None
    ability: Optional[str] = None
    moves: list[str] = Field(default_factory=list)
    sp_hp:  int = Field(default=0, ge=0, le=32)
    sp_atk: int = Field(default=0, ge=0, le=32)
    sp_def: int = Field(default=0, ge=0, le=32)
    sp_spa: int = Field(default=0, ge=0, le=32)
    sp_spd: int = Field(default=0, ge=0, le=32)
    sp_spe: int = Field(default=0, ge=0, le=32)
    notes: Optional[str] = None

    @model_validator(mode="after")
    def check_total_sp(self):
        total = self.sp_hp + self.sp_atk + self.sp_def + self.sp_spa + self.sp_spd + self.sp_spe
        if total > 66:
            raise ValueError(f"Total SP cannot exceed 66 (got {total})")
        return self


class SpreadCreate(SpreadBase):
    pokemon_id: int


class SpreadUpdate(BaseModel):
    label: Optional[str] = None
    nature: Optional[str] = None
    item: Optional[str] = None
    ability: Optional[str] = None
    moves: Optional[list[str]] = None
    sp_hp:  Optional[int] = Field(default=None, ge=0, le=32)
    sp_atk: Optional[int] = Field(default=None, ge=0, le=32)
    sp_def: Optional[int] = Field(default=None, ge=0, le=32)
    sp_spa: Optional[int] = Field(default=None, ge=0, le=32)
    sp_spd: Optional[int] = Field(default=None, ge=0, le=32)
    sp_spe: Optional[int] = Field(default=None, ge=0, le=32)
    notes: Optional[str] = None


class SpreadOut(SpreadBase):
    id: int
    pokemon_id: int
    is_custom: bool
    pokemon: PokemonOut

    model_config = {"from_attributes": True}


# class DamageRequest(BaseModel):
#     attacker_spread_id: int
#     defender_spread_id: int
#     move_name: str
#     is_critical: bool = False
#     weather: Optional[str] = None
#     terrain: Optional[str] = None
#
# class DamageResult(BaseModel):
#     min_damage: int
#     max_damage: int
#     min_percent: float
#     max_percent: float
#     rolls: list[int]
#     ko_chance: str


# ── Teams ──────────────────────────────────────────────────────────────────

class TeamCreate(BaseModel):
    name: str
    spread_ids: list[int] = []


class TeamUpdate(BaseModel):
    name: Optional[str] = None
    spread_ids: Optional[list[int]] = None


class TeamOut(BaseModel):
    id: int
    name: str
    spread_ids: list[int]

    model_config = {"from_attributes": True}


# ── Speed Comparison ───────────────────────────────────────────────────────

class SpeedEntry(BaseModel):
    spread_id: int
    pokemon_name: str
    label: str
    speed_stat: int
    item: Optional[str] = None
    ability: Optional[str] = None


class SpeedPokemonGroup(BaseModel):
    pokemon_id: int
    pokemon_name: str
    sprite_id: int
    entries: list[SpeedEntry]


class EnemySpeedRange(BaseModel):
    pokemon_id: int
    pokemon_name: str
    sprite_id: int
    min_speed: int   # 0 SP, -spe nature (0.9x)
    max_speed: int   # 32 SP, +spe nature (1.1x)


class SpeedByPokemonRequest(BaseModel):
    user_spread_ids: list[int]
    enemy_pokemon_ids: list[int]


class SpeedByPokemonResult(BaseModel):
    user_groups: list[SpeedPokemonGroup]
    enemy_ranges: list[EnemySpeedRange]
