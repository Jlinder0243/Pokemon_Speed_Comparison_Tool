"""
Stat formulas, move table, type chart, and damage calculation for Pokemon Champions.

NATURES, MOVES, and TYPE_CHART are static format data.
calc_speed() is used by the /speed/by-pokemon endpoint.
calc_damage_rolls() is implemented but the /damage endpoint is currently disabled.
"""
import math
from typing import Optional

# Nature multipliers: (atk, def, spa, spd, spe)
NATURES: dict[str, tuple[float, float, float, float, float]] = {
    "Hardy":   (1.0, 1.0, 1.0, 1.0, 1.0),
    "Lonely":  (1.1, 0.9, 1.0, 1.0, 1.0),
    "Brave":   (1.1, 1.0, 1.0, 1.0, 0.9),
    "Adamant": (1.1, 1.0, 0.9, 1.0, 1.0),
    "Naughty": (1.1, 1.0, 1.0, 0.9, 1.0),
    "Bold":    (0.9, 1.1, 1.0, 1.0, 1.0),
    "Docile":  (1.0, 1.0, 1.0, 1.0, 1.0),
    "Relaxed": (1.0, 1.1, 1.0, 1.0, 0.9),
    "Impish":  (1.0, 1.1, 0.9, 1.0, 1.0),
    "Lax":     (1.0, 1.1, 1.0, 0.9, 1.0),
    "Timid":   (0.9, 1.0, 1.0, 1.0, 1.1),
    "Hasty":   (1.0, 0.9, 1.0, 1.0, 1.1),
    "Serious": (1.0, 1.0, 1.0, 1.0, 1.0),
    "Jolly":   (1.0, 1.0, 0.9, 1.0, 1.1),
    "Naive":   (1.0, 1.0, 1.0, 0.9, 1.1),
    "Modest":  (0.9, 1.0, 1.1, 1.0, 1.0),
    "Mild":    (1.0, 0.9, 1.1, 1.0, 1.0),
    "Quiet":   (1.0, 1.0, 1.1, 1.0, 0.9),
    "Rash":    (1.0, 1.0, 1.1, 0.9, 1.0),
    "Bashful": (1.0, 1.0, 1.0, 1.0, 1.0),
    "Calm":    (0.9, 1.0, 1.0, 1.1, 1.0),
    "Gentle":  (1.0, 0.9, 1.0, 1.1, 1.0),
    "Sassy":   (1.0, 1.0, 1.0, 1.1, 0.9),
    "Careful": (1.0, 1.0, 0.9, 1.1, 1.0),
    "Quirky":  (1.0, 1.0, 1.0, 1.0, 1.0),
}

MOVES: dict[str, dict] = {
    "Flamethrower":   {"power": 90,  "category": "special",  "type": "Fire"},
    "Fire Blast":     {"power": 110, "category": "special",  "type": "Fire"},
    "Flare Blitz":    {"power": 120, "category": "physical", "type": "Fire"},
    "Overheat":       {"power": 130, "category": "special",  "type": "Fire"},
    "Heat Wave":      {"power": 95,  "category": "special",  "type": "Fire"},
    "Earthquake":     {"power": 100, "category": "physical", "type": "Ground"},
    "Close Combat":   {"power": 120, "category": "physical", "type": "Fighting"},
    "Drain Punch":    {"power": 75,  "category": "physical", "type": "Fighting"},
    "Superpower":     {"power": 120, "category": "physical", "type": "Fighting"},
    "Body Press":     {"power": 80,  "category": "physical", "type": "Fighting"},
    "Thunderbolt":    {"power": 90,  "category": "special",  "type": "Electric"},
    "Thunder":        {"power": 110, "category": "special",  "type": "Electric"},
    "Wild Charge":    {"power": 90,  "category": "physical", "type": "Electric"},
    "Ice Beam":       {"power": 90,  "category": "special",  "type": "Ice"},
    "Blizzard":       {"power": 110, "category": "special",  "type": "Ice"},
    "Icicle Crash":   {"power": 85,  "category": "physical", "type": "Ice"},
    "Ice Spinner":    {"power": 80,  "category": "physical", "type": "Ice"},
    "Surf":           {"power": 90,  "category": "special",  "type": "Water"},
    "Hydro Pump":     {"power": 110, "category": "special",  "type": "Water"},
    "Scald":          {"power": 80,  "category": "special",  "type": "Water"},
    "Liquidation":    {"power": 85,  "category": "physical", "type": "Water"},
    "Psychic":        {"power": 90,  "category": "special",  "type": "Psychic"},
    "Psyshock":       {"power": 80,  "category": "special",  "type": "Psychic"},
    "Shadow Ball":    {"power": 80,  "category": "special",  "type": "Ghost"},
    "Phantom Force":  {"power": 90,  "category": "physical", "type": "Ghost"},
    "Energy Ball":    {"power": 90,  "category": "special",  "type": "Grass"},
    "Leaf Blade":     {"power": 90,  "category": "physical", "type": "Grass"},
    "Petal Blizzard": {"power": 90,  "category": "physical", "type": "Grass"},
    "Moonblast":      {"power": 95,  "category": "special",  "type": "Fairy"},
    "Dazzling Gleam": {"power": 80,  "category": "special",  "type": "Fairy"},
    "Play Rough":     {"power": 90,  "category": "physical", "type": "Fairy"},
    "Misty Explosion":{"power": 100, "category": "special",  "type": "Fairy"},
    "Iron Head":      {"power": 80,  "category": "physical", "type": "Steel"},
    "Flash Cannon":   {"power": 80,  "category": "special",  "type": "Steel"},
    "Gyro Ball":      {"power": 150, "category": "physical", "type": "Steel"},
    "Dragon Pulse":   {"power": 85,  "category": "special",  "type": "Dragon"},
    "Draco Meteor":   {"power": 130, "category": "special",  "type": "Dragon"},
    "Outrage":        {"power": 120, "category": "physical", "type": "Dragon"},
    "Dragon Claw":    {"power": 80,  "category": "physical", "type": "Dragon"},
    "Crunch":         {"power": 80,  "category": "physical", "type": "Dark"},
    "Dark Pulse":     {"power": 80,  "category": "special",  "type": "Dark"},
    "Knock Off":      {"power": 65,  "category": "physical", "type": "Dark"},
    "Sucker Punch":   {"power": 70,  "category": "physical", "type": "Dark"},
    "Foul Play":      {"power": 95,  "category": "physical", "type": "Dark"},
    "Rock Slide":     {"power": 75,  "category": "physical", "type": "Rock"},
    "Stone Edge":     {"power": 100, "category": "physical", "type": "Rock"},
    "Bug Buzz":       {"power": 90,  "category": "special",  "type": "Bug"},
    "U-turn":         {"power": 70,  "category": "physical", "type": "Bug"},
    "Gunk Shot":      {"power": 120, "category": "physical", "type": "Poison"},
    "Sludge Bomb":    {"power": 90,  "category": "special",  "type": "Poison"},
    "Poison Jab":     {"power": 80,  "category": "physical", "type": "Poison"},
    "Brave Bird":     {"power": 120, "category": "physical", "type": "Flying"},
    "Air Slash":      {"power": 75,  "category": "special",  "type": "Flying"},
    "Acrobatics":     {"power": 55,  "category": "physical", "type": "Flying"},
    "Hurricane":      {"power": 110, "category": "special",  "type": "Flying"},
    "Aura Sphere":    {"power": 80,  "category": "special",  "type": "Fighting"},
    "Focus Blast":    {"power": 120, "category": "special",  "type": "Fighting"},
    "Low Kick":       {"power": 60,  "category": "physical", "type": "Fighting"},
    "High Horsepower":{"power": 95,  "category": "physical", "type": "Ground"},
    "Hyper Voice":    {"power": 90,  "category": "special",  "type": "Normal"},
    "Return":         {"power": 102, "category": "physical", "type": "Normal"},
    "Extreme Speed":  {"power": 80,  "category": "physical", "type": "Normal"},
    "Double-Edge":    {"power": 120, "category": "physical", "type": "Normal"},
    "Fake Out":       {"power": 40,  "category": "physical", "type": "Normal"},
    "Rapid Spin":     {"power": 50,  "category": "physical", "type": "Normal"},
    "Tri Attack":     {"power": 80,  "category": "special",  "type": "Normal"},
    "Dual Wingbeat":  {"power": 40,  "category": "physical", "type": "Flying"},
    "Dire Claw":      {"power": 80,  "category": "physical", "type": "Poison"},
    "Kowtow Cleave":  {"power": 85,  "category": "physical", "type": "Dark"},
    "Scale Shot":     {"power": 25,  "category": "physical", "type": "Dragon"},
    "Stomping Tantrum":{"power": 75, "category": "physical", "type": "Ground"},
    "Gigaton Hammer": {"power": 160, "category": "physical", "type": "Steel"},
    "Wave Crash":     {"power": 120, "category": "physical", "type": "Water"},
    "Flip Turn":      {"power": 60,  "category": "physical", "type": "Water"},
    "Aqua Jet":       {"power": 40,  "category": "physical", "type": "Water"},
    "Coaching":       {"power": 0,   "category": "status",   "type": "Fighting"},
    "Wide Guard":     {"power": 0,   "category": "status",   "type": "Rock"},
    "Clangorous Soul":{"power": 0,   "category": "status",   "type": "Dragon"},
    "Clanging Scales":{"power": 110, "category": "special",  "type": "Dragon"},
    "Pollen Puff":    {"power": 90,  "category": "special",  "type": "Bug"},
    "Alluring Voice": {"power": 80,  "category": "special",  "type": "Fairy"},
    "Flower Trick":   {"power": 70,  "category": "physical", "type": "Grass"},
    "Dragon Darts":   {"power": 50,  "category": "physical", "type": "Dragon"},
    "Collision Course":{"power": 100,"category": "physical", "type": "Fighting"},
    "Electro Drift":  {"power": 100, "category": "special",  "type": "Electric"},
    "Electro Shot":   {"power": 130, "category": "special",  "type": "Electric"},
    "Last Respects":  {"power": 50,  "category": "physical", "type": "Ghost"},
    "Eruption":       {"power": 150, "category": "special",  "type": "Fire"},
    "Water Spout":    {"power": 150, "category": "special",  "type": "Water"},
    "Lava Plume":     {"power": 80,  "category": "special",  "type": "Fire"},
    "Snarl":          {"power": 55,  "category": "special",  "type": "Dark"},
    "Leech Seed":     {"power": 0,   "category": "status",   "type": "Grass"},
    "Will-O-Wisp":    {"power": 0,   "category": "status",   "type": "Fire"},
    "Thunder Wave":   {"power": 0,   "category": "status",   "type": "Electric"},
    "Spore":          {"power": 0,   "category": "status",   "type": "Grass"},
    "Protect":        {"power": 0,   "category": "status",   "type": "Normal"},
    "Follow Me":      {"power": 0,   "category": "status",   "type": "Normal"},
    "Rage Powder":    {"power": 0,   "category": "status",   "type": "Bug"},
    "Tailwind":       {"power": 0,   "category": "status",   "type": "Flying"},
    "Trick Room":     {"power": 0,   "category": "status",   "type": "Psychic"},
    "Icy Wind":       {"power": 55,  "category": "special",  "type": "Ice"},
    "Electroweb":     {"power": 55,  "category": "special",  "type": "Electric"},
    "Bulldoze":       {"power": 60,  "category": "physical", "type": "Ground"},
    "Parting Shot":   {"power": 0,   "category": "status",   "type": "Dark"},
    "Encore":         {"power": 0,   "category": "status",   "type": "Normal"},
    "Helping Hand":   {"power": 0,   "category": "status",   "type": "Normal"},
    "Spiky Shield":   {"power": 0,   "category": "status",   "type": "Grass"},
    "Baneful Bunker": {"power": 0,   "category": "status",   "type": "Poison"},
    "King's Shield":  {"power": 0,   "category": "status",   "type": "Steel"},
    "Sacred Sword":   {"power": 90,  "category": "physical", "type": "Fighting"},
    "Shadow Sneak":   {"power": 40,  "category": "physical", "type": "Ghost"},
    "Behemoth Blade": {"power": 100, "category": "physical", "type": "Steel"},
    "Population Bomb":{"power": 20,  "category": "physical", "type": "Normal"},
    "Bitter Blade":   {"power": 90,  "category": "physical", "type": "Fire"},
    "Aqua Step":      {"power": 80,  "category": "physical", "type": "Water"},
    # Punching moves (Iron Fist boost applies in-game)
    "Fire Punch":     {"power": 75,  "category": "physical", "type": "Fire"},
    "Ice Punch":      {"power": 75,  "category": "physical", "type": "Ice"},
    "Thunder Punch":  {"power": 75,  "category": "physical", "type": "Electric"},
    "Mach Punch":     {"power": 40,  "category": "physical", "type": "Fighting"},
    # Priority / multi-hit physical
    "Ice Shard":      {"power": 40,  "category": "physical", "type": "Ice"},
    "Ice Fang":       {"power": 65,  "category": "physical", "type": "Ice"},
    "Ice Hammer":     {"power": 100, "category": "physical", "type": "Ice"},
    "Jet Punch":      {"power": 60,  "category": "physical", "type": "Water"},
    # Other physical
    "Shadow Claw":    {"power": 70,  "category": "physical", "type": "Ghost"},
    "Throat Chop":    {"power": 80,  "category": "physical", "type": "Dark"},
    # Special moves
    "Solar Beam":     {"power": 120, "category": "special",  "type": "Grass"},
    "Earth Power":    {"power": 90,  "category": "special",  "type": "Ground"},
    "Power Gem":      {"power": 80,  "category": "special",  "type": "Rock"},
    "Mystical Fire":  {"power": 75,  "category": "special",  "type": "Fire"},
    "Muddy Water":    {"power": 90,  "category": "special",  "type": "Water"},
    # Status moves
    "Calm Mind":      {"power": 0,   "category": "status",   "type": "Psychic"},
    "Quiver Dance":   {"power": 0,   "category": "status",   "type": "Bug"},
    "Bulk Up":        {"power": 0,   "category": "status",   "type": "Fighting"},
    "Recover":        {"power": 0,   "category": "status",   "type": "Normal"},
    "Aurora Veil":    {"power": 0,   "category": "status",   "type": "Ice"},
    "Healing Wish":   {"power": 0,   "category": "status",   "type": "Psychic"},
    "Taunt":          {"power": 0,   "category": "status",   "type": "Dark"},
    "Synthesis":      {"power": 0,   "category": "status",   "type": "Grass"},
    "Dragon Dance":   {"power": 0,   "category": "status",   "type": "Dragon"},
    "Swords Dance":   {"power": 0,   "category": "status",   "type": "Normal"},
    "Nasty Plot":     {"power": 0,   "category": "status",   "type": "Dark"},
    "Sleep Powder":   {"power": 0,   "category": "status",   "type": "Grass"},
    "Ally Switch":    {"power": 0,   "category": "status",   "type": "Psychic"},
    "Roar":           {"power": 0,   "category": "status",   "type": "Normal"},
    "Slack Off":      {"power": 0,   "category": "status",   "type": "Normal"},
    "Belly Drum":     {"power": 0,   "category": "status",   "type": "Normal"},
    "Coil":           {"power": 0,   "category": "status",   "type": "Poison"},
    "Spikes":         {"power": 0,   "category": "status",   "type": "Ground"},
    "Quick Attack":   {"power": 40,  "category": "physical", "type": "Normal"},
    "Brick Break":    {"power": 75,  "category": "physical", "type": "Fighting"},
    "Fire Fang":      {"power": 65,  "category": "physical", "type": "Fire"},
    "Thunder Fang":   {"power": 65,  "category": "physical", "type": "Electric"},
    "Waterfall":      {"power": 80,  "category": "physical", "type": "Water"},
    "Aqua Tail":      {"power": 90,  "category": "physical", "type": "Water"},
    "Bullet Punch":   {"power": 40,  "category": "physical", "type": "Steel"},
    "Volt Switch":    {"power": 70,  "category": "special",  "type": "Electric"},
    "Body Slam":      {"power": 85,  "category": "physical", "type": "Normal"},
    "Heavy Slam":     {"power": 80,  "category": "physical", "type": "Steel"},
    "Night Slash":    {"power": 70,  "category": "physical", "type": "Dark"},
    "Lash Out":       {"power": 75,  "category": "physical", "type": "Dark"},
    "Horn Leech":     {"power": 75,  "category": "physical", "type": "Grass"},
    "Night Daze":     {"power": 85,  "category": "special",  "type": "Dark"},
    "Stone Axe":      {"power": 65,  "category": "physical", "type": "Rock"},
    "Grav Apple":     {"power": 80,  "category": "physical", "type": "Grass"},
    "Apple Acid":     {"power": 80,  "category": "special",  "type": "Grass"},
    "Torch Song":     {"power": 80,  "category": "special",  "type": "Fire"},
    "Armor Cannon":   {"power": 120, "category": "special",  "type": "Fire"},
    "Aura Wheel":     {"power": 110, "category": "physical", "type": "Electric"},
    "Psycho Cut":     {"power": 70,  "category": "physical", "type": "Psychic"},
    "Dragon Rush":    {"power": 100, "category": "physical", "type": "Dragon"},
    "Boomburst":      {"power": 140, "category": "special",  "type": "Normal"},
    "Salt Cure":      {"power": 40,  "category": "physical", "type": "Rock"},
    "Extrasensory":   {"power": 80,  "category": "special",  "type": "Psychic"},
    "Hex":            {"power": 65,  "category": "special",  "type": "Ghost"},
    "Giga Drain":     {"power": 75,  "category": "special",  "type": "Grass"},
    "Fiery Dance":    {"power": 80,  "category": "special",  "type": "Fire"},
    "Freeze-Dry":     {"power": 70,  "category": "special",  "type": "Ice"},
    "Nuzzle":         {"power": 20,  "category": "physical", "type": "Electric"},
    "Triple Axel":    {"power": 40,  "category": "physical", "type": "Ice"},
    # Status / setup moves
    "Reflect":        {"power": 0,   "category": "status",   "type": "Psychic"},
    "Light Screen":   {"power": 0,   "category": "status",   "type": "Psychic"},
    "Stealth Rock":   {"power": 0,   "category": "status",   "type": "Rock"},
    "Roost":          {"power": 0,   "category": "status",   "type": "Flying"},
    "Disable":        {"power": 0,   "category": "status",   "type": "Normal"},
    "Super Fang":     {"power": 0,   "category": "status",   "type": "Normal"},
    "Yawn":           {"power": 0,   "category": "status",   "type": "Normal"},
    "Hypnosis":       {"power": 0,   "category": "status",   "type": "Psychic"},
    "Whirlwind":      {"power": 0,   "category": "status",   "type": "Normal"},
    # Gen 7 signature moves missing from original table
    "Darkest Lariat": {"power": 85,  "category": "physical", "type": "Dark"},
    # Gen 8 signature / new moves
    "Wicked Blow":    {"power": 80,  "category": "physical", "type": "Dark"},
    "Surging Strikes":{"power": 25,  "category": "physical", "type": "Water"},
    "Grassy Glide":   {"power": 55,  "category": "physical", "type": "Grass"},
    "Drum Beating":   {"power": 80,  "category": "physical", "type": "Grass"},
    "Wood Hammer":    {"power": 120, "category": "physical", "type": "Grass"},
    "Glacial Lance":  {"power": 120, "category": "physical", "type": "Ice"},
    "Astral Barrage": {"power": 120, "category": "special",  "type": "Ghost"},
    "Spirit Shackle": {"power": 80,  "category": "physical", "type": "Ghost"},
    "Aqua Cutter":    {"power": 70,  "category": "physical", "type": "Water"},
    "X-Scissor":      {"power": 80,  "category": "physical", "type": "Bug"},
    "Fly":            {"power": 90,  "category": "physical", "type": "Flying"},
    "Iron Defense":   {"power": 0,   "category": "status",   "type": "Steel"},
    "Victory Dance":  {"power": 0,   "category": "status",   "type": "Fighting"},
    "Shed Tail":      {"power": 0,   "category": "status",   "type": "Normal"},
    "Chilly Reception":{"power": 0,  "category": "status",   "type": "Ice"},
    "Tidy Up":        {"power": 0,   "category": "status",   "type": "Normal"},
    # Gen 9 / Hisui regional signature moves
    "Triple Arrows":  {"power": 90,  "category": "physical", "type": "Fighting"},
    "Ceaseless Edge": {"power": 65,  "category": "physical", "type": "Dark"},
    "Infernal Parade":{"power": 60,  "category": "special",  "type": "Ghost"},
    "Bleakwind Storm":{"power": 100, "category": "special",  "type": "Flying"},
    "Mountain Gale":  {"power": 100, "category": "physical", "type": "Ice"},
    "Headlong Rush":  {"power": 120, "category": "physical", "type": "Ground"},
    "Mighty Cleave":  {"power": 95,  "category": "physical", "type": "Rock"},
    "Hard Press":     {"power": 100, "category": "physical", "type": "Steel"},
    "Psychic Noise":  {"power": 75,  "category": "special",  "type": "Psychic"},
    "Trailblaze":     {"power": 50,  "category": "physical", "type": "Grass"},
    "Mortal Spin":    {"power": 30,  "category": "physical", "type": "Poison"},
    "Rage Fist":      {"power": 50,  "category": "physical", "type": "Ghost"},
    "Twin Beam":      {"power": 40,  "category": "special",  "type": "Psychic"},
}

TYPE_CHART: dict[str, dict[str, float]] = {
    "Normal":   {"Rock": 0.5, "Ghost": 0.0, "Steel": 0.5},
    "Fire":     {"Fire": 0.5, "Water": 0.5, "Rock": 0.5, "Dragon": 0.5,
                 "Grass": 2.0, "Ice": 2.0, "Bug": 2.0, "Steel": 2.0},
    "Water":    {"Water": 0.5, "Grass": 0.5, "Dragon": 0.5,
                 "Fire": 2.0, "Ground": 2.0, "Rock": 2.0},
    "Electric": {"Electric": 0.5, "Grass": 0.5, "Dragon": 0.5, "Ground": 0.0,
                 "Water": 2.0, "Flying": 2.0},
    "Grass":    {"Fire": 0.5, "Grass": 0.5, "Poison": 0.5, "Flying": 0.5,
                 "Bug": 0.5, "Dragon": 0.5, "Steel": 0.5,
                 "Water": 2.0, "Ground": 2.0, "Rock": 2.0},
    "Ice":      {"Water": 0.5, "Ice": 0.5, "Fire": 0.5, "Steel": 0.5,
                 "Grass": 2.0, "Ground": 2.0, "Flying": 2.0, "Dragon": 2.0},
    "Fighting": {"Normal": 2.0, "Ice": 2.0, "Rock": 2.0, "Dark": 2.0, "Steel": 2.0,
                 "Poison": 0.5, "Bug": 0.5, "Psychic": 0.5, "Flying": 0.5,
                 "Fairy": 0.5, "Ghost": 0.0},
    "Poison":   {"Grass": 2.0, "Fairy": 2.0,
                 "Poison": 0.5, "Ground": 0.5, "Rock": 0.5, "Ghost": 0.5, "Steel": 0.0},
    "Ground":   {"Fire": 2.0, "Electric": 2.0, "Poison": 2.0, "Rock": 2.0, "Steel": 2.0,
                 "Grass": 0.5, "Bug": 0.5, "Flying": 0.0},
    "Flying":   {"Grass": 2.0, "Fighting": 2.0, "Bug": 2.0,
                 "Electric": 0.5, "Rock": 0.5, "Steel": 0.5},
    "Psychic":  {"Fighting": 2.0, "Poison": 2.0,
                 "Psychic": 0.5, "Steel": 0.5, "Dark": 0.0},
    "Bug":      {"Grass": 2.0, "Psychic": 2.0, "Dark": 2.0,
                 "Fire": 0.5, "Fighting": 0.5, "Flying": 0.5,
                 "Ghost": 0.5, "Steel": 0.5, "Fairy": 0.5},
    "Rock":     {"Fire": 2.0, "Ice": 2.0, "Flying": 2.0, "Bug": 2.0,
                 "Fighting": 0.5, "Ground": 0.5, "Steel": 0.5},
    "Ghost":    {"Ghost": 2.0, "Psychic": 2.0, "Normal": 0.0, "Dark": 0.5},
    "Dragon":   {"Dragon": 2.0, "Steel": 0.5, "Fairy": 0.0},
    "Dark":     {"Ghost": 2.0, "Psychic": 2.0,
                 "Fighting": 0.5, "Dark": 0.5, "Fairy": 0.5},
    "Steel":    {"Ice": 2.0, "Rock": 2.0, "Fairy": 2.0,
                 "Fire": 0.5, "Water": 0.5, "Electric": 0.5, "Steel": 0.5, "Poison": 0.0},
    "Fairy":    {"Fighting": 2.0, "Dragon": 2.0, "Dark": 2.0,
                 "Fire": 0.5, "Poison": 0.5, "Steel": 0.5},
}


def calc_stat(base: int, sp: int, nature_mult: float, level: int = 50, is_hp: bool = False) -> int:
    """
    Champions formula: IVs are always 31, SP adds directly to final stat.
    1 SP = 1 point on the final stat.
    """
    base_val = math.floor((2 * base + 31) * level / 100)
    if is_hp:
        return base_val + level + 10 + sp
    return math.floor((base_val + 5) * nature_mult) + sp


def get_nature_mults(nature: str) -> tuple[float, float, float, float, float]:
    return NATURES.get(nature, (1.0, 1.0, 1.0, 1.0, 1.0))


def type_effectiveness(move_type: str, defender_types: list[str]) -> float:
    mult = 1.0
    chart = TYPE_CHART.get(move_type, {})
    for dtype in defender_types:
        mult *= chart.get(dtype, 1.0)
    return mult


def calc_speed(base: int, sp: int, nature: str, level: int = 50) -> int:
    mults = get_nature_mults(nature)
    return calc_stat(base, sp, mults[4], level)


def calc_damage_rolls(
    attacker_base: dict, attacker_sp: dict, attacker_nature: str, attacker_types: list[str],
    defender_base: dict, defender_sp: dict, defender_nature: str, defender_types: list[str],
    move_name: str,
    is_critical: bool = False,
    weather: Optional[str] = None,
    level: int = 50,
) -> list[int]:
    move = MOVES.get(move_name)
    if not move or move["category"] == "status" or move["power"] == 0:
        return [0] * 16

    a_mults = get_nature_mults(attacker_nature)
    d_mults = get_nature_mults(defender_nature)

    if move["category"] == "physical":
        atk_stat   = calc_stat(attacker_base["atk"], attacker_sp["atk"], a_mults[0], level)
        def_stat   = calc_stat(defender_base["def"], defender_sp["def"], d_mults[1], level)
    else:
        atk_stat   = calc_stat(attacker_base["spa"], attacker_sp["spa"], a_mults[2], level)
        def_stat   = calc_stat(defender_base["spd"], defender_sp["spd"], d_mults[3], level)

    def_hp = calc_stat(defender_base["hp"], defender_sp["hp"], 1.0, level, is_hp=True)

    base_dmg = math.floor(
        math.floor(math.floor(2 * level / 5 + 2) * move["power"] * atk_stat / def_stat) / 50
    ) + 2

    modifier = 1.0
    mtype = move["type"]

    if weather == "Sun":
        if mtype == "Fire":   modifier *= 1.5
        elif mtype == "Water": modifier *= 0.5
    elif weather == "Rain":
        if mtype == "Water":  modifier *= 1.5
        elif mtype == "Fire": modifier *= 0.5

    if is_critical:
        modifier *= 1.5

    if mtype in attacker_types:
        modifier *= 1.5

    eff = type_effectiveness(mtype, defender_types)
    modifier *= eff

    if eff == 0:
        return [0] * 16

    return [
        max(1, math.floor(math.floor(base_dmg * modifier) * r / 100))
        for r in range(85, 101)
    ]
