const MONTHS = ["январь","февраль","март","апрель","май","июнь","июль","август","сентябрь","октябрь","ноябрь","декабрь"];

export const fmt = (n) => n.toLocaleString("ru-RU");
export function fmtDate(s) { const p = s.split("-"); return `${p[2]}.${p[1]}.${p[0]}`; }
export function fmtTime(ts) {
  if (!Number.isFinite(ts)) return "";
  return new Date(ts).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}
export function monthLabel(k) { const p = k.split("-"); return `${MONTHS[+p[1] - 1]} ${p[0]}`; }
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const EMPTY_FILTERS = { type: "all", month: "all", from: "", to: "", by: "all" };

// Применяет фильтры к списку записей. Чтобы добавить новый фильтр, добавьте условие здесь.
export function filterMoves(moves, f) {
  return moves.filter((m) => {
    if (f.wh !== "all" && m.wh !== f.wh) return false;
    const item = f.item || f.size;
    if (item && (m.item || m.size) !== item) return false;
    if (f.type !== "all" && m.type !== f.type) return false;
    if (f.month !== "all" && m.date.slice(0, 7) !== f.month) return false;
    if (f.from && m.date < f.from) return false;
    if (f.to && m.date > f.to) return false;
    if (f.by !== "all" && String(m.by) !== f.by) return false;
    return true;
  });
}

export function totals(moves) {
  let inn = 0, out = 0;
  for (const m of moves) { if (m.type === "in") inn += m.qty; else out += m.qty; }
  return { inn, out, left: inn - out };
}

export function groupByMonth(moves) {
  const g = {};
  for (const m of moves) {
    const k = m.date.slice(0, 7);
    g[k] = g[k] || { inn: 0, out: 0 };
    if (m.type === "in") g[k].inn += m.qty; else g[k].out += m.qty;
  }
  return Object.keys(g).sort().reverse().map((k) => ({ key: k, ...g[k] }));
}
