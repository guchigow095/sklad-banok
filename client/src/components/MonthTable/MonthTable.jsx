import { fmt, monthLabel, groupByMonth } from "../../utils.js";
import styles from "./MonthTable.module.css";

export default function MonthTable({ moves }) {
  const rows = groupByMonth(moves);
  if (!rows.length) return <div className="card"><div className={styles.empty}>Записей пока нет.</div></div>;
  return (
    <div className={`card ${styles.scroll}`}>
      <table className={styles.table}>
        <thead><tr><th>Месяц</th><th>Выгрузили</th><th>Увезли</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <td>{monthLabel(r.key)}</td>
              <td className="in-c">{fmt(r.inn)}</td>
              <td className="out-c">{fmt(r.out)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
