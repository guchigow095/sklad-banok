import { useEffect, useRef } from "react";
import AdminPanel from "../AdminPanel/AdminPanel.jsx";
import PasswordForm from "../PasswordForm/PasswordForm.jsx";
import styles from "./AdminSettings.module.css";

export default function AdminSettings({ open, config, meId, onChanged, onClose, onLogout }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="admin-settings-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className={styles.heading}>
        <h2 id="admin-settings-title">Настройки</h2>
        <button className={styles.close} onClick={onClose}>Закрыть</button>
      </div>
      <AdminPanel config={config} meId={meId} onChanged={onChanged} />
      <h2>Мой пароль</h2>
      <PasswordForm />
      <button className={`btn ${styles.logout}`} onClick={onLogout}>Выйти</button>
    </dialog>
  );
}
