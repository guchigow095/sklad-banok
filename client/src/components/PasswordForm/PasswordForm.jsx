import { useState } from "react";
import { api } from "../../api.js";

export default function PasswordForm() {
  const [oldPass, setOld] = useState("");
  const [newPass, setNew] = useState("");
  const [msg, setMsg] = useState({ text: "", ok: false });

  async function submit() {
    try {
      await api.changePassword(oldPass, newPass);
      setOld(""); setNew(""); setMsg({ text: "Пароль изменён.", ok: true });
    } catch (e) { setMsg({ text: e.message, ok: false }); }
  }

  return (
    <div className="card">
      <div className="row">
        <input type="password" placeholder="Старый пароль" value={oldPass} onChange={(e) => setOld(e.target.value)} />
        <input type="password" placeholder="Новый пароль" value={newPass} onChange={(e) => setNew(e.target.value)} />
      </div>
      <button className="btn" onClick={submit}>Сменить пароль</button>
      <div className={`msg ${msg.ok ? "ok" : ""}`}>{msg.text}</div>
    </div>
  );
}
