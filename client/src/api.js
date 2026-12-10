// Все запросы к серверу в одном месте.
async function call(method, url, body) {
  const r = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error(data.error || "Ошибка");
    err.status = r.status;
    throw err;
  }
  return data;
}

export const api = {
  login: (username, password) => call("POST", "/api/login", { username, password }),
  logout: () => call("POST", "/api/logout"),
  state: () => call("GET", "/api/state"),
  addMove: (move) => call("POST", "/api/moves", move),
  updateMove: (id, move) => call("PUT", `/api/moves/${id}`, move),
  deleteMove: (id) => call("DELETE", `/api/moves/${id}`),
  saveConfig: (patch) => call("PUT", "/api/config", patch),
  deleteItem: (wh, item) => call("PUT", "/api/config", { removeItem: item, wh }),
  users: () => call("GET", "/api/users"),
  addUser: (u) => call("POST", "/api/users", u),
  deleteUser: (id) => call("DELETE", `/api/users/${id}`),
  changePassword: (oldPass, newPass) => call("POST", "/api/password", { old: oldPass, new: newPass }),
};
