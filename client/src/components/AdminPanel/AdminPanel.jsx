import { useEffect, useRef, useState } from "react";
import { api } from "../../api.js";
import styles from "./AdminPanel.module.css";

export default function AdminPanel({ config, meId, onChanged }) {
  const [whs, setWhs] = useState(config.whs);
  const [newItem, setNewItem] = useState("");
  const [itemWh, setItemWh] = useState(0);
  const [users, setUsers] = useState([]);
  const [nu, setNu] = useState({ username: "", password: "", role: "staff" });
  const [confirmId, setConfirmId] = useState(null);
  const [confirmItem, setConfirmItem] = useState(null);
  const [error, setError] = useState("");
  const syncedWhs = useRef(JSON.stringify(config.whs));

  useEffect(() => {
    const nextWhs = JSON.stringify(config.whs);
    if (nextWhs === syncedWhs.current) return;
    syncedWhs.current = nextWhs;
    setWhs(config.whs);
  }, [config.whs]);
  const loadUsers = () => api.users().then(setUsers).catch(() => {});
  useEffect(() => { loadUsers(); }, []);

  async function run(fn) {
    setError("");
    try { await fn(); } catch (e) { setError(e.message); }
  }

  return (
    <div>
      <h2>Админ: склады и товары</h2>
      <div className="card">
        <label>Названия трёх складов</label>
        <div className="row">
          {whs.map((w, i) => (
            <input key={i} value={w} onChange={(e) => setWhs(whs.map((x, j) => (j === i ? e.target.value : x)))} />
          ))}
        </div>
        <button className="btn" onClick={() => run(async () => { await api.saveConfig({ whs }); await onChanged(); })}>Сохранить названия</button>
        <label>Склад для нового товара</label>
        <select value={itemWh} onChange={(e) => setItemWh(Number(e.target.value))}>
          {whs.map((name, i) => <option key={i} value={i}>{name}</option>)}
        </select>
        <label>Товары на складе</label>
        <ul className={styles.list}>
          {(config.itemsByWh[itemWh] || []).map((item) => (
            <li key={item} className={styles.item}>
              <div className={styles.info}>{item}</div>
              <button className={styles.del} onClick={() => {
                if (confirmItem !== item) { setConfirmItem(item); setTimeout(() => setConfirmItem(null), 3000); return; }
                setConfirmItem(null);
                run(async () => { await api.deleteItem(itemWh, item); await onChanged(); });
              }}>{confirmItem === item ? "Точно?" : "Удалить"}</button>
            </li>
          ))}
          {!config.itemsByWh[itemWh]?.length && <li className={styles.sub}>Пока нет</li>}
        </ul>
        <label>Название товара</label>
        <input value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="Например, 2 л или специи" />
        <button className="btn" onClick={() => run(async () => {
          await api.saveConfig({ addItem: newItem, wh: itemWh });
          setNewItem("");
          await onChanged();
        })}>Добавить товар на склад</button>
      </div>

      <h2>Админ: сотрудники</h2>
      <div className="card">
        <ul className={styles.list}>
          {users.map((u) => (
            <li key={u.id} className={styles.item}>
              <div className={styles.info}>{u.username}<div className={styles.sub}>{u.role === "admin" ? "админ" : "сотрудник"}</div></div>
              {u.id !== meId && (
                <button className={styles.del} onClick={() => {
                  if (confirmId !== u.id) { setConfirmId(u.id); setTimeout(() => setConfirmId(null), 3000); return; }
                  setConfirmId(null); run(async () => { await api.deleteUser(u.id); loadUsers(); });
                }}>{confirmId === u.id ? "Точно?" : "Удалить"}</button>
              )}
            </li>
          ))}
        </ul>
        <div className="row">
          <input placeholder="Логин" value={nu.username} onChange={(e) => setNu({ ...nu, username: e.target.value })} />
          <input type="password" placeholder="Пароль (от 8 знаков)" value={nu.password} onChange={(e) => setNu({ ...nu, password: e.target.value })} />
        </div>
        <label>Роль</label>
        <select value={nu.role} onChange={(e) => setNu({ ...nu, role: e.target.value })}>
          <option value="staff">Сотрудник (записывает)</option>
          <option value="admin">Админ</option>
        </select>
        <button className="btn" onClick={() => run(async () => { await api.addUser(nu); setNu({ username: "", password: "", role: "staff" }); loadUsers(); })}>Добавить сотрудника</button>
      </div>
      <div className="msg">{error}</div>
    </div>
  );
}
