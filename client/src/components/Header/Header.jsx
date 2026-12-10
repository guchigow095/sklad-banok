import styles from "./Header.module.css";

export default function Header({ me, onSettings }) {
  return (
    <div className={styles.top}>
      <h1>Склад банок</h1>
      <div className={styles.user}>
        <span>{me.username}{me.role === "admin" ? " (Админ)" : ""}</span>
        {me.role === "admin" && (
          <button className={styles.settings} onClick={onSettings}>Настройки</button>
        )}
      </div>
    </div>
  );
}
