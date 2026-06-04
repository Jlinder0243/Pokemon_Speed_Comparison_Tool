const BASE = "http://localhost:8000";

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  getPokemon: (search = "", { lean = false } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (lean) params.set("lean", "true");
    const qs = params.toString();
    return req(`/pokemon${qs ? `?${qs}` : ""}`);
  },

  getMoves: () => req("/moves"),

  getSpreads: (pokemonId = null, customOnly = false) => {
    const params = new URLSearchParams();
    if (pokemonId) params.set("pokemon_id", pokemonId);
    if (customOnly) params.set("custom_only", "true");
    return req(`/spreads?${params}`);
  },

  createSpread: (spread) =>
    req("/spreads", { method: "POST", body: JSON.stringify(spread) }),

  updateSpread: (id, spread) =>
    req(`/spreads/${id}`, { method: "PUT", body: JSON.stringify(spread) }),

  deleteSpread: (id) =>
    req(`/spreads/${id}`, { method: "DELETE" }),

  getTeams: () => req("/teams"),

  createTeam: (team) =>
    req("/teams", { method: "POST", body: JSON.stringify(team) }),

  updateTeam: (id, team) =>
    req(`/teams/${id}`, { method: "PUT", body: JSON.stringify(team) }),

  deleteTeam: (id) =>
    req(`/teams/${id}`, { method: "DELETE" }),

  speedByPokemon: (payload) =>
    req("/speed/by-pokemon", { method: "POST", body: JSON.stringify(payload) }),
};
