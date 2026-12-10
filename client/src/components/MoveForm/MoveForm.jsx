import { useEffect, useState } from "react";
import { today } from "../../utils.js";
import styles from "./MoveForm.module.css";

function initialWarehouse(config, defaultWh, defaultItem) {
  if (defaultWh !== "all") {
    const index = Number(defaultWh);
    if (!defaultItem || config.itemsByWh[index]?.includes(defaultItem)) return index;
  }
  const index = config.whs.findIndex((_, i) => config.itemsByWh[i]?.includes(defaultItem));
  return index < 0 ? 0 : index;
}

export default function MoveForm({ config, defaultWh, defaultItem, isAdmin, onSubmit }) {
  const [type, setType] = useState(isAdmin ? "in" : "out");
  const [wh, setWh] = useState(() => initialWarehouse(config, defaultWh, defaultItem));
  const [item, setItem] = useState(() => {
    const available = config.itemsByWh[initialWarehouse(config, defaultWh, defaultItem)] || [];
    return available.includes(defaultItem) ? defaultItem : available[0] || "";
  });
  const [comment, setComment] = useState("");
  const [qty, setQty] = useState("");
  const [date, setDate] = useState(today());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const itemsKey = JSON.stringify(config.itemsByWh);

  useEffect(() => {
    if (defaultWh !== "all") {
      const index = Number(defaultWh);
      const available = config.itemsByWh[index] || [];
      setWh(index);
      setItem(available.includes(defaultItem) ? defaultItem : available[0] || "");
    } else if (defaultItem) {
      const currentItems = config.itemsByWh[wh] || [];
      if (currentItems.includes(defaultItem)) {
        setItem(defaultItem);
      } else {
        const index = config.whs.findIndex((_, i) => config.itemsByWh[i]?.includes(defaultItem));
        if (index >= 0) { setWh(index); setItem(defaultItem); }
      }
    }
  }, [defaultWh, defaultItem, itemsKey]);

  async function submit() {
    const n = parseInt(qty, 10);
    if (!item) { setError("Сначала добавьте товар на этот склад."); return; }
    if (!n || n < 1) { setError("Укажите количество больше нуля."); return; }
    setBusy(true); setError("");
    try {
      await onSubmit({ wh: Number(wh), item, type, qty: n, date, comment: type === "out" ? comment : "" });
      setQty("");
      setComment("");
    }
    catch (err) { setError(err.message); }
    setBusy(false);
  }

  const availableItems = config.itemsByWh[wh] || [];

  return (
    <div className="card">
      {isAdmin ? (
        <div className={styles.tabs}>
          <button type="button" className={`${styles.tab} ${type === "in" ? styles.inOn : ""}`} onClick={() => setType("in")}>Выгрузили на склад</button>
          <button type="button" className={`${styles.tab} ${type === "out" ? styles.outOn : ""}`} onClick={() => setType("out")}>Увезли со склада</button>
        </div>
      ) : (
        <div className={styles.tabs}>
          <div className={`${styles.tab} ${styles.outOn}`}>Увезли со склада</div>
        </div>
      )}
      <div className="row">
        <div><label>Склад</label>
          <select value={wh} onChange={(e) => {
            const index = Number(e.target.value);
            const items = config.itemsByWh[index] || [];
            setWh(index);
            setItem(items.includes(defaultItem) ? defaultItem : items[0] || "");
          }}>
            {config.whs.map((n, i) => <option key={i} value={i}>{n}</option>)}
          </select></div>
        <div><label>Товар</label>
          <select value={item} onChange={(e) => setItem(e.target.value)} disabled={!availableItems.length}>
            {!availableItems.length && <option value="">Нет товаров на складе</option>}
            {availableItems.map((name) => <option key={name} value={name}>{name}</option>)}
          </select></div>
      </div>
      <div className="row">
        <div><label>Количество, шт</label>
          <input type="number" inputMode="numeric" min="1" value={qty} onChange={(e) => setQty(e.target.value)} /></div>
        <div><label>Дата</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      </div>
      {type === "out" && (
        <>
          <label>Комментарий: кому увезли или почему списали (необязательно)</label>
          <textarea maxLength="200" value={comment} onChange={(e) => setComment(e.target.value)} />
        </>
      )}
      <button className="btn" onClick={submit} disabled={busy || !availableItems.length}>Записать</button>
      <div className="msg">{error}</div>
    </div>
  );
}
