import { fmt } from "../../utils.js";
import styles from "./JarCard.module.css";

export default function JarCard({ item, total, byWarehouse, showBreakdown, active, onClick }) {
  return (
    <button className={`${styles.card} ${active ? styles.active : ""}`} onClick={onClick}>
      <b className={styles.title}>{item}</b>
      <div className={styles.left}>{fmt(total)}</div>
      <div className={styles.small}>{showBreakdown ? "всего во всех складах" : "на этом складе"}</div>
      {showBreakdown && (
        <div className={styles.stockList}>
          {byWarehouse.map((warehouse) => (
            <div className={styles.stockRow} key={warehouse.name}>
              <span>{warehouse.name}</span>
              <b>{fmt(warehouse.qty)} шт.</b>
            </div>
          ))}
        </div>
      )}
    </button>
  );
}
