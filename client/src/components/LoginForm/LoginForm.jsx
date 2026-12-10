import { useState } from "react";
import styles from "./LoginForm.module.css";

export default function LoginForm({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    try { await onLogin(username, password); }
    catch (err) { setError(err.message); }
    setBusy(false);
  }

  return (
    <div className={styles.wrap}>
      <h1>Склад банок</h1>
      <form className={`card ${styles.form}`} onSubmit={submit}>
        <label htmlFor="lu">Логин</label>
        <input id="lu" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
        <label htmlFor="lp">Пароль</label>
        <input id="lp" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        <button className="btn" disabled={busy}>Войти</button>
        <div className="msg">{error}</div>
      </form>
    </div>
  );
}
