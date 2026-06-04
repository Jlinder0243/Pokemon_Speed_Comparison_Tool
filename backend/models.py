"""ORM models: Pokemon, Spread, and Team."""
from sqlalchemy import Column, Integer, String, Boolean, JSON, ForeignKey
from sqlalchemy.orm import relationship
from database import Base


class Pokemon(Base):
    __tablename__ = "pokemon"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    dex_number = Column(Integer, nullable=False)
    types = Column(JSON, nullable=False)
    base_hp = Column(Integer, nullable=False)
    base_atk = Column(Integer, nullable=False)
    base_def = Column(Integer, nullable=False)
    base_spa = Column(Integer, nullable=False)
    base_spd = Column(Integer, nullable=False)
    base_spe = Column(Integer, nullable=False)

    spreads = relationship("Spread", back_populates="pokemon")


class Spread(Base):
    __tablename__ = "spreads"

    id = Column(Integer, primary_key=True, index=True)
    pokemon_id = Column(Integer, ForeignKey("pokemon.id"), nullable=False)
    label = Column(String, nullable=False)
    nature = Column(String, nullable=False)
    item = Column(String, nullable=True)
    ability = Column(String, nullable=True)
    moves = Column(JSON, nullable=False)
    # Stat Points (Champions system): 0–32 per stat, 66 total max
    sp_hp  = Column(Integer, default=0)
    sp_atk = Column(Integer, default=0)
    sp_def = Column(Integer, default=0)
    sp_spa = Column(Integer, default=0)
    sp_spd = Column(Integer, default=0)
    sp_spe = Column(Integer, default=0)
    is_custom = Column(Boolean, default=False)
    notes = Column(String, nullable=True)

    pokemon = relationship("Pokemon", back_populates="spreads")


class Team(Base):
    __tablename__ = "teams"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    spread_ids = Column(JSON, nullable=False, default=list)
