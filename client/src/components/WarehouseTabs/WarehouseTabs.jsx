import styles from "./WarehouseTabs.module.css";

export default function WarehouseTabs({ names, value, onChange }) {
  const items = [{ id: "all", name: "Все склады" }, ...names.map((name, i) => ({ id: i, name }))];
  return (
    <div className={styles.chips}>
      {items.map((it) => (
        <button key={it.id} className={`${styles.chip} ${value === it.id ? styles.on : ""}`} onClick={() => onChange(it.id)}>
          {it.name}
        </button>
      ))}
    </div>
  );
}
