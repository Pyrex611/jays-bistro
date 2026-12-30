/**
 * Data layer for the Postgres-backed features (profiles, shopping list, notifications, book entries, audit log).
 * One tiny interface, two drivers:
 *   supabase — PostgREST with the service-role key (server only)
 *   memory   — unit tests
 *
 * Interface: list(table, query) · insert(table, row) · update(table, where, patch)
 * query: { where: { col: value | { in: [...] } }, order: "col.desc", limit }
 */

const env = (k) => process.env[k]?.trim();

export const supabaseUrl = () => env("SUPABASE_URL") || env("VITE_SUPABASE_URL");
export const supabaseAnonKey = () => env("SUPABASE_ANON_KEY") || env("VITE_SUPABASE_ANON_KEY");
export const supabaseServiceKey = () => env("SUPABASE_SERVICE_ROLE_KEY");
export const dbConfigured = () => Boolean(supabaseUrl() && supabaseServiceKey());

function queryString({ where = {}, order, limit } = {}) {
  const q = new URLSearchParams();
  for (const [col, value] of Object.entries(where)) {
    if (value && typeof value === "object" && Array.isArray(value.in)) {
      q.set(col, `in.(${value.in.map((v) => encodeURIComponent(String(v))).join(",")})`);
    } else if (value === null) {
      q.set(col, "is.null");
    } else {
      q.set(col, `eq.${value}`);
    }
  }
  if (order) q.set("order", order);
  if (limit) q.set("limit", String(limit));
  return q.toString();
}

function supabaseDriver() {
  const base = `${supabaseUrl().replace(/\/$/, "")}/rest/v1`;
  const headers = () => ({
    apikey: supabaseServiceKey(),
    Authorization: `Bearer ${supabaseServiceKey()}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  });
  const request = async (path, init = {}) => {
    const res = await fetch(`${base}/${path}`, { ...init, headers: { ...headers(), ...(init.headers ?? {}) } });
    if (!res.ok) {
      const err = new Error(`Data store error (${res.status})`);
      err.status = res.status;
      throw err;
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  };
  return {
    name: "supabase",
    async list(table, query = {}) {
      const qs = queryString(query);
      return (await request(`${table}${qs ? `?${qs}` : ""}`)) ?? [];
    },
    async insert(table, row) {
      const rows = await request(table, { method: "POST", body: JSON.stringify(Array.isArray(row) ? row : [row]) });
      return Array.isArray(rows) ? rows : [];
    },
    async update(table, where, patch) {
      const qs = queryString({ where });
      const rows = await request(`${table}${qs ? `?${qs}` : ""}`, { method: "PATCH", body: JSON.stringify(patch) });
      return Array.isArray(rows) ? rows : [];
    },
  };
}

export function memoryDb() {
  const tables = new Map();
  const rows = (table) => tables.get(table) ?? [];
  const matches = (row, where = {}) =>
    Object.entries(where).every(([col, value]) => {
      if (value && typeof value === "object" && Array.isArray(value.in)) return value.in.includes(row[col]);
      return row[col] === value;
    });
  return {
    name: "memory",
    tables,
    async list(table, { where = {}, order, limit } = {}) {
      let out = rows(table).filter((r) => matches(r, where));
      if (order) {
        const [col, dir = "asc"] = order.split(".");
        out = [...out].sort((a, b) => String(a[col] ?? "").localeCompare(String(b[col] ?? "")) * (dir === "desc" ? -1 : 1));
      }
      return limit ? out.slice(0, limit) : out;
    },
    async insert(table, row) {
      const list = Array.isArray(row) ? row : [row];
      tables.set(table, [...rows(table), ...list]);
      return list;
    },
    async update(table, where, patch) {
      const updated = [];
      const next = rows(table).map((r) => {
        if (!matches(r, where)) return r;
        const merged = { ...r, ...patch };
        updated.push(merged);
        return merged;
      });
      tables.set(table, next);
      return updated;
    },
  };
}

let override = null;
export const dbReady = () => Boolean(override) || dbConfigured();
export const getDb = () => override ?? (dbConfigured() ? supabaseDriver() : memoryDb());
export const setDbForTests = (driver) => { override = driver; };
export const resetDbForTests = () => { override = null; };
