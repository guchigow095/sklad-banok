import { monthLabel } from "../../utils.js";
import styles from "./Filters.module.css";

// filters: { type, month, from, to, by }. Чтобы добавить фильтр: поле здесь + условие в utils.js (filterMoves).
export default function Filters({ filters, months, people, onChange, onReset }) {
  const set = (k) => (e) => onChange({ ...filters, [k]: e.target.value });
  return (
    <div className={`card ${styles.box}`}>
      <div className="row">
        <div><label>Что было</label>
          <select value={filters.type} onChange={set("type")}>
            <option value="all">Всё</option>
            <option value="in">Выгрузили</option>
            <option value="out">Увезли</option>
          </select></div>
        <div><label>Месяц</label>
          <select value={filters.month} onChange={set("month")}>
            <option value="all">Все месяцы</option>
            {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </select></div>
      </div>
      <div className="row">
        <div><label>С даты</label><input type="date" value={filters.from} onChange={set("from")} /></div>
        <div><label>По дату</label><input type="date" value={filters.to} onChange={set("to")} /></div>
      </div>
      <label>Сотрудник</label>
      <select value={filters.by} onChange={set("by")}>
        <option value="all">Все</option>
        {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <button className={styles.reset} onClick={onReset}>Сбросить фильтры</button>
    </div>
  );
}
