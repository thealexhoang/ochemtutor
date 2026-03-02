const CACHE_MS = 5 * 60 * 1000; // 5 minutes
let cache = null;
let cacheTime = 0;

function isFree(pricing) {
  if (!pricing) return false;
  const p = parseFloat(pricing.prompt);
  const c = parseFloat(pricing.completion);
  return (Number.isFinite(p) && p === 0) && (Number.isFinite(c) && c === 0);
}

function costPerToken(pricing) {
  if (!pricing) return Infinity;
  const p = parseFloat(pricing.prompt) || 0;
  const c = parseFloat(pricing.completion) || 0;
  return p + c;
}

export async function getOpenRouterModels() {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    return { free: [], paid: [] };
  }

  const now = Date.now();
  if (cache && now - cacheTime < CACHE_MS) {
    return cache;
  }

  const res = await fetch("https://openrouter.ai/api/v1/models", {
    headers: { Authorization: `Bearer ${key}` },
  });

  if (!res.ok) {
    const err = new Error(`OpenRouter models API failed: ${res.status}`);
    err.status = res.status;
    throw err;
  }

  const json = await res.json();
  const data = json.data || [];
  const free = [];
  const paid = [];

  for (const m of data) {
    const id = m.id || m.name;
    const name = m.name || id;
    if (!id) continue;
    const entry = { id, name };
    if (isFree(m.pricing)) {
      free.push(entry);
    } else {
      entry.costPerToken = costPerToken(m.pricing);
      paid.push(entry);
    }
  }

  paid.sort((a, b) => (a.costPerToken || Infinity) - (b.costPerToken || Infinity));

  cache = { free, paid };
  cacheTime = now;
  return cache;
}
