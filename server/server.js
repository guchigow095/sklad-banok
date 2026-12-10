// Склад банок — сервер на Node.js без внешних библиотек.
// Запуск: npm start
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = process.env.PORT || 3000;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, "data.json");
const PUBLIC_DIR = path.join(__dirname, "../client/dist"); // сюда `npm run build` кладёт собранный сайт
const SECURE_COOKIE = process.env.COOKIE_SECURE === "1"; // поставьте 1, если сайт работает по HTTPS
const SESSION_HOURS = 12;

// ---------- хранилище (JSON-файл) ----------
let db = {
  nextId: 1,
  config: {
    whs: ["Склад 1", "Склад 2", "Склад 3"],
    itemsByWh: { 0: ["2 л", "3 л"], 1: ["2 л", "3 л"], 2: ["2 л", "3 л"] },
  },
  users: [],
  moves: [],
};
if (fs.existsSync(DATA_FILE)) db = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));

function save() {
  const tmp = DATA_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DATA_FILE); // запись без риска повредить файл
}

let migrated = false;
if (!db.config.itemsByWh) {
  const legacyItems = Array.isArray(db.config.sizes) ? db.config.sizes : [];
  db.config.itemsByWh = Object.fromEntries(db.config.whs.map((_, i) => [i, [...legacyItems]]));
  migrated = true;
}
db.config.whs.forEach((_, i) => {
  if (!Array.isArray(db.config.itemsByWh[i])) {
    db.config.itemsByWh[i] = [];
    migrated = true;
  }
});
if (Array.isArray(db.config.sizes)) {
  delete db.config.sizes;
  migrated = true;
}
for (const move of db.moves) {
  if (!move.item && typeof move.size === "string") {
    move.item = move.size;
    migrated = true;
  }
}
if (migrated) save();

// ---------- пароли ----------
function hashPassword(password, salt) {
  salt = salt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}
function checkPassword(user, password) {
  const { hash } = hashPassword(password, user.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(user.hash, "hex"));
}
function addUser(username, password, role) {
  const { salt, hash } = hashPassword(password);
  const u = { id: db.nextId++, username, salt, hash, role };
  db.users.push(u);
  save();
  return u;
}

// Первый запуск: создаём админа
if (!db.users.length) {
  const pass = process.env.ADMIN_PASSWORD || crypto.randomBytes(6).toString("hex");
  addUser("admin", pass, "admin");
  console.log("==============================================");
  console.log(" Создан администратор.  Логин: admin");
  console.log(" Пароль: " + pass);
  console.log(" Сразу смените пароль после входа.");
  console.log("==============================================");
}

// ---------- сессии ----------
const sessions = new Map(); // токен -> { userId, exp }
function newSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, { userId, exp: Date.now() + SESSION_HOURS * 3600e3 });
  return token;
}
function getUser(req) {
  const m = /(?:^|;\s*)sid=([a-f0-9]{64})/.exec(req.headers.cookie || "");
  if (!m) return null;
  const s = sessions.get(m[1]);
  if (!s || s.exp < Date.now()) { sessions.delete(m[1]); return null; }
  return db.users.find((u) => u.id === s.userId) || null;
}
function cookie(token, maxAge) {
  return `sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}` + (SECURE_COOKIE ? "; Secure" : "");
}

// ---------- защита от подбора пароля ----------
const attempts = new Map(); // ip -> { n, until }
function tooMany(ip) {
  const a = attempts.get(ip);
  return a && a.n >= 5 && a.until > Date.now();
}
function failed(ip) {
  const a = attempts.get(ip) || { n: 0, until: 0 };
  a.n++; a.until = Date.now() + 10 * 60e3;
  attempts.set(ip, a);
}

// ---------- вспомогательные ----------
function send(res, code, obj, headers) {
  res.writeHead(code, Object.assign({ "Content-Type": "application/json; charset=utf-8" }, headers));
  res.end(JSON.stringify(obj));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let s = "";
    req.on("data", (c) => { s += c; if (s.length > 1e5) { req.destroy(); reject(new Error("big")); } });
    req.on("end", () => { try { resolve(s ? JSON.parse(s) : {}); } catch (e) { reject(e); } });
  });
}
function stock(wh, item) {
  let n = 0;
  for (const m of db.moves) {
    if (m.wh === wh && (m.item || m.size) === item) n += m.type === "in" ? m.qty : -m.qty;
  }
  return n;
}
const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));

// ---------- API ----------
async function api(req, res, url) {
  const ip = req.socket.remoteAddress;
  const route = req.method + " " + url.pathname;

  if (route === "POST /api/login") {
    if (tooMany(ip)) return send(res, 429, { error: "Слишком много попыток. Подождите 10 минут." });
    const b = await readBody(req);
    const u = db.users.find((x) => x.username === String(b.username || "").trim());
    if (!u || !checkPassword(u, String(b.password || ""))) {
      failed(ip);
      return send(res, 401, { error: "Неверный логин или пароль." });
    }
    attempts.delete(ip);
    return send(res, 200, { ok: true }, { "Set-Cookie": cookie(newSession(u.id), SESSION_HOURS * 3600) });
  }

  const me = getUser(req);
  if (!me) return send(res, 401, { error: "Нужно войти." });
  const admin = me.role === "admin";

  if (route === "POST /api/logout") {
    const m = /sid=([a-f0-9]{64})/.exec(req.headers.cookie || "");
    if (m) sessions.delete(m[1]);
    return send(res, 200, { ok: true }, { "Set-Cookie": cookie("", 0) });
  }

  if (route === "GET /api/state") {
    const names = {};
    if (admin) db.users.forEach((u) => (names[u.id] = u.username));
    else names[me.id] = me.username;
    const items = [...new Set(Object.values(db.config.itemsByWh).flat())];
    const stocks = db.config.whs.map((_, wh) =>
      Object.fromEntries(items.map((item) => [item, stock(wh, item)]))
    );
    return send(res, 200, {
      me: { id: me.id, username: me.username, role: me.role },
      config: db.config,
      moves: admin ? db.moves : db.moves.filter((m) => m.by === me.id && m.type === "out"),
      names,
      stocks,
    });
  }

  if (route === "POST /api/moves") {
    const b = await readBody(req);
    const wh = Number(b.wh), qty = Number(b.qty);
    const item = String(b.item ?? b.size ?? "");
    if (!admin && b.type !== "out") return send(res, 403, { error: "Сотрудник может записывать только вывоз." });
    if (!Number.isInteger(wh) || wh < 0 || wh >= db.config.whs.length) return send(res, 400, { error: "Неверный склад." });
    if (!db.config.itemsByWh[wh]?.includes(item)) return send(res, 400, { error: "Этот товар не добавлен на выбранный склад." });
    if (b.type !== "in" && b.type !== "out") return send(res, 400, { error: "Неверный тип записи." });
    if (!Number.isInteger(qty) || qty < 1 || qty > 10000000) return send(res, 400, { error: "Неверное количество." });
    if (!isDate(b.date)) return send(res, 400, { error: "Неверная дата." });
    if (b.type === "out" && qty > stock(wh, item))
      return send(res, 400, { error: `На складе только ${stock(wh, item)} шт.` });
    const comment = b.type === "out" && typeof b.comment === "string" ? b.comment.trim().slice(0, 200) : "";
    const m = { id: db.nextId++, wh, item, type: b.type, qty, date: b.date, comment, by: me.id, ts: Date.now() };
    db.moves.push(m);
    save();
    return send(res, 200, m);
  }

  let mm;
  if ((mm = /^PUT \/api\/moves\/(\d+)$/.exec(route))) {
    const i = db.moves.findIndex((m) => m.id === +mm[1]);
    if (i < 0) return send(res, 404, { error: "Не найдено." });
    const previous = db.moves[i];
    if (!admin && (previous.by !== me.id || previous.type !== "out"))
      return send(res, 403, { error: "Можно изменить только собственную запись «Увезли»." });

    const b = await readBody(req);
    const wh = Number(b.wh), item = String(b.item ?? ""), qty = Number(b.qty);
    const type = admin ? b.type : previous.type;
    if (!Number.isInteger(wh) || wh < 0 || wh >= db.config.whs.length) return send(res, 400, { error: "Неверный склад." });
    if (!db.config.itemsByWh[wh]?.includes(item)) return send(res, 400, { error: "Этот товар не добавлен на выбранный склад." });
    if (type !== "in" && type !== "out") return send(res, 400, { error: "Неверный тип записи." });
    if (!Number.isInteger(qty) || qty < 1 || qty > 10000000) return send(res, 400, { error: "Неверное количество." });
    if (!isDate(b.date)) return send(res, 400, { error: "Неверная дата." });

    const comment = type === "out" && typeof b.comment === "string" ? b.comment.trim().slice(0, 200) : "";
    const updated = { ...previous, wh, item, type, qty, date: b.date, comment };
    db.moves[i] = updated;
    const affectedStocks = [[previous.wh, previous.item || previous.size], [wh, item]];
    if (affectedStocks.some(([warehouse, product]) => stock(warehouse, product) < 0)) {
      db.moves[i] = previous;
      return send(res, 400, { error: "Изменение приведёт к отрицательному остатку." });
    }
    save();
    return send(res, 200, updated);
  }

  if ((mm = /^DELETE \/api\/moves\/(\d+)$/.exec(route))) {
    if (!admin) return send(res, 403, { error: "Только админ." });
    const i = db.moves.findIndex((m) => m.id === +mm[1]);
    if (i < 0) return send(res, 404, { error: "Не найдено." });
    const m = db.moves[i];
    db.moves.splice(i, 1);
    if (m.type === "in" && stock(m.wh, m.item || m.size) < 0) {
      db.moves.splice(i, 0, m);
      return send(res, 400, { error: "Нельзя удалить: остаток стал бы отрицательным." });
    }
    save();
    return send(res, 200, { ok: true });
  }

  if (route === "PUT /api/config") {
    if (!admin) return send(res, 403, { error: "Только админ." });
    const b = await readBody(req);
    const clean = (s) => String(s || "").trim().slice(0, 40);
    let addItem = null;
    let removeItem = null;
    let itemWh = null;
    if (typeof b.addItem === "string") {
      itemWh = Number(b.wh);
      addItem = clean(b.addItem);
      if (!Number.isInteger(itemWh) || itemWh < 0 || itemWh >= db.config.whs.length)
        return send(res, 400, { error: "Неверный склад." });
      if (!addItem) return send(res, 400, { error: "Введите название товара." });
    }
    if (typeof b.removeItem === "string") {
      itemWh = Number(b.wh);
      removeItem = clean(b.removeItem);
      if (!Number.isInteger(itemWh) || itemWh < 0 || itemWh >= db.config.whs.length)
        return send(res, 400, { error: "Неверный склад." });
      if (!removeItem || !db.config.itemsByWh[itemWh].includes(removeItem))
        return send(res, 404, { error: "Товар не найден на выбранном складе." });
      if (stock(itemWh, removeItem) !== 0)
        return send(res, 400, { error: "Нельзя удалить товар, пока на складе есть остаток." });
    }
    if (Array.isArray(b.whs) && b.whs.length === 3) db.config.whs = b.whs.map((w, i) => clean(w) || db.config.whs[i]);
    if (addItem && !db.config.itemsByWh[itemWh].includes(addItem))
      db.config.itemsByWh[itemWh].push(addItem);
    if (removeItem) db.config.itemsByWh[itemWh] = db.config.itemsByWh[itemWh].filter((item) => item !== removeItem);
    save();
    return send(res, 200, db.config);
  }

  if (route === "GET /api/users") {
    if (!admin) return send(res, 403, { error: "Только админ." });
    return send(res, 200, db.users.map((u) => ({ id: u.id, username: u.username, role: u.role })));
  }
  if (route === "POST /api/users") {
    if (!admin) return send(res, 403, { error: "Только админ." });
    const b = await readBody(req);
    const username = String(b.username || "").trim();
    if (!/^[\w.\-]{3,30}$/.test(username)) return send(res, 400, { error: "Логин: 3–30 символов, буквы, цифры, . _ -" });
    if (String(b.password || "").length < 8) return send(res, 400, { error: "Пароль не короче 8 символов." });
    if (db.users.some((u) => u.username === username)) return send(res, 400, { error: "Такой логин уже есть." });
    addUser(username, String(b.password), b.role === "admin" ? "admin" : "staff");
    return send(res, 200, { ok: true });
  }
  if ((mm = /^DELETE \/api\/users\/(\d+)$/.exec(route))) {
    if (!admin) return send(res, 403, { error: "Только админ." });
    if (+mm[1] === me.id) return send(res, 400, { error: "Себя удалить нельзя." });
    db.users = db.users.filter((u) => u.id !== +mm[1]);
    for (const [t, s] of sessions) if (s.userId === +mm[1]) sessions.delete(t);
    save();
    return send(res, 200, { ok: true });
  }
  if (route === "POST /api/password") { // смена своего пароля
    if (!admin) return send(res, 403, { error: "Сменить пароль может только администратор." });
    const b = await readBody(req);
    if (!checkPassword(me, String(b.old || ""))) return send(res, 400, { error: "Старый пароль неверный." });
    if (String(b.new || "").length < 8) return send(res, 400, { error: "Новый пароль не короче 8 символов." });
    const { salt, hash } = hashPassword(String(b.new));
    me.salt = salt; me.hash = hash;
    save();
    return send(res, 200, { ok: true });
  }

  send(res, 404, { error: "Нет такого адреса." });
}

// ---------- статические файлы ----------
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".png": "image/png", ".json": "application/json", ".map": "application/json", ".woff2": "font/woff2" };
function serveStatic(req, res, url) {
  let p = url.pathname === "/" ? "/index.html" : url.pathname;
  const file = path.normalize(path.join(PUBLIC_DIR, p));
  if (!file.startsWith(PUBLIC_DIR) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404); return res.end("Not found");
  }
  res.writeHead(200, {
    "Content-Type": TYPES[path.extname(file)] || "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
  });
  fs.createReadStream(file).pipe(res);
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.startsWith("/api/")) return await api(req, res, url);
    serveStatic(req, res, url);
  } catch (e) {
    console.error(e);
    send(res, 500, { error: "Ошибка сервера." });
  }
}).listen(PORT, () => {
  console.log("Склад банок: http://localhost:" + PORT);
  if (!fs.existsSync(PUBLIC_DIR)) console.log("Папки client/dist нет. Выполните: npm run build (или для разработки: npm run dev)");
});
