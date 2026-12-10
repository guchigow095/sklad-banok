import { useState } from "react";
import { fmt, fmtDate, fmtTime, totals } from "../../utils.js";
import styles from "./HistoryList.module.css";

function MoveEditor({ move, config, isAdmin, onCancel, onSave }) {
  const [wh, setWh] = useState(move.wh);
  const [item, setItem] = useState(move.item || move.size);
  const [type, setType] = useState(move.type);
  const [qty, setQty] = useState(String(move.qty));
  const [date, setDate] = useState(move.date);
  const [comment, setComment] = useState(move.comment || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const availableItems = config.itemsByWh[wh] || [];

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave({
        wh: Number(wh), item, type, qty: Number(qty), date,
        comment: type === "out" ? comment : "",
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.editor} onSubmit={submit}>
      <div className="row">
        <div>
          <label>Склад</label>
          <select value={wh} onChange={(e) => {
            const index = Number(e.target.value);
            const items = config.itemsByWh[index] || [];
            setWh(index);
            setItem(items.includes(item) ? item : items[0] || "");
          }}>
            {config.whs.map((name, i) => <option key={i} value={i}>{name}</option>)}
          </select>
        </div>
        <div>
          <label>Товар</label>
          <select value={item} onChange={(e) => setItem(e.target.value)} disabled={!availableItems.length}>
            {availableItems.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </div>
      </div>
      {isAdmin && (
        <div>
          <label>Операция</label>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="in">Выгрузили на склад</option>
            <option value="out">Увезли со склада</option>
          </select>
        </div>
      )}
      <div className="row">
        <div><label>Количество, шт</label><input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} /></div>
        <div><label>Дата</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      </div>
      {type === "out" && (
        <div>
          <label>Комментарий: кому увезли или почему списали</label>
          <textarea maxLength="200" value={comment} onChange={(e) => setComment(e.target.value)} />
        </div>
      )}
      <div className={styles.actions}>
        <button className="btn" type="submit" disabled={busy || !availableItems.length}>Сохранить</button>
        <button className={styles.cancel} type="button" onClick={onCancel}>Отмена</button>
      </div>
      <div className="msg">{error}</div>
    </form>
  );
}

export default function HistoryList({ moves, warehouses, names, isAdmin, meId, config, onEdit, onDelete }) {
  const [confirmId, setConfirmId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const sorted = [...moves].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
  const t = totals(moves);

  function del(id) {
    if (confirmId !== id) { setConfirmId(id); setTimeout(() => setConfirmId(null), 3000); return; }
    setConfirmId(null);
    onDelete(id);
  }

  return (
    <div className="card">
      <div className={styles.sum}>
        {isAdmin ? (
          <>Показано записей: {sorted.length}. <span className="in-c">Выгрузили {fmt(t.inn)}</span>, <span className="out-c">увезли {fmt(t.out)}</span></>
        ) : (
          <>Показано записей: {sorted.length}. <span className="out-c">Увезли {fmt(t.out)}</span></>
        )}
      </div>
      {!sorted.length && <div className={styles.empty}>Записей нет.</div>}
      <ul className={styles.list}>
        {sorted.map((m) => (
          <li key={m.id} className={styles.item}>
            {editingId === m.id ? (
              <MoveEditor
                move={m}
                config={config}
                isAdmin={isAdmin}
                onCancel={() => setEditingId(null)}
                onSave={async (updated) => { await onEdit(m.id, updated); setEditingId(null); }}
              />
            ) : (
              <>
                <div className={styles.info}>
                  <div>{m.type === "in" ? "Выгрузили" : "Увезли"} · {m.item || m.size} · из склада {warehouses[m.wh]}</div>
                  <div className={styles.sub}>
                    {fmtDate(m.date)}{Number.isFinite(m.ts) ? ` · ${fmtTime(m.ts)}` : ""} · {names[m.by] || "—"}
                  </div>
                  {m.type === "out" && m.comment && <div className={styles.comment}>Комментарий: {m.comment}</div>}
                </div>
                <div className={`${styles.qty} ${m.type === "in" ? "in-c" : "out-c"}`}>
                  {m.type === "in" ? "+" : "−"}{fmt(m.qty)}
                </div>
                <div className={styles.actions}>
                  {(isAdmin || (m.by === meId && m.type === "out")) && (
                    <button className={styles.edit} onClick={() => setEditingId(m.id)}>Изменить</button>
                  )}
                  {isAdmin && <button className={styles.del} onClick={() => del(m.id)}>{confirmId === m.id ? "Точно?" : "Удалить"}</button>}
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
