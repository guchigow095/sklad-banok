import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./api.js";
import { EMPTY_FILTERS, filterMoves } from "./utils.js";
import LoginForm from "./components/LoginForm/LoginForm.jsx";
import Header from "./components/Header/Header.jsx";
import WarehouseTabs from "./components/WarehouseTabs/WarehouseTabs.jsx";
import JarCard from "./components/JarCard/JarCard.jsx";
import MoveForm from "./components/MoveForm/MoveForm.jsx";
import Filters from "./components/Filters/Filters.jsx";
import MonthTable from "./components/MonthTable/MonthTable.jsx";
import HistoryList from "./components/HistoryList/HistoryList.jsx";
import AdminSettings from "./components/AdminSettings/AdminSettings.jsx";
import styles from "./App.module.css";

export default function App() {
  const [data, setData] = useState(null);      // { me, config, moves, names, stocks }
  const [status, setStatus] = useState("loading"); // loading | login | ready
  const [wh, setWh] = useState("all");
  const [selectedItemName, setSelectedItemName] = useState(null);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const refresh = useCallback(async () => {
    try { setData(await api.state()); setStatus("ready"); }
    catch (e) { if (e.status === 401) { setData(null); setStatus("login"); } }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    if (status !== "ready") return;
    const t = setInterval(refresh, 10000); // обновляем данные каждые 10 секунд
    return () => clearInterval(t);
  }, [status, refresh]);

  async function login(u, p) { await api.login(u, p); await refresh(); }
  async function logout() { try { await api.logout(); } catch (e) {} setData(null); setStatus("login"); }

  const isAdmin = data?.me.role === "admin";

  const availableItems = useMemo(() => {
    if (!data) return [];
    if (wh === "all") {
      return [...new Set(data.config.whs.flatMap((_, i) => data.config.itemsByWh[i] || []))];
    }
    return data.config.itemsByWh[wh] || [];
  }, [data, wh]);
  const selectedItem = availableItems.includes(selectedItemName) ? selectedItemName : availableItems[0] || null;

  const cards = useMemo(() => {
    if (!data) return [];
    const warehouseIds = wh === "all" ? data.config.whs.map((_, i) => i) : [Number(wh)];
    return availableItems.map((item) => {
      const byWarehouse = warehouseIds.map((index) => ({
        name: data.config.whs[index],
        qty: data.stocks[index]?.[item] || 0,
      }));
      return {
        item,
        total: byWarehouse.reduce((sum, warehouse) => sum + warehouse.qty, 0),
        byWarehouse,
      };
    });
  }, [data, wh, availableItems]);

  // Подробности по выбранному товару: все фильтры.
  const base = useMemo(() => (data ? filterMoves(data.moves, { ...EMPTY_FILTERS, wh, item: selectedItem }) : []), [data, wh, selectedItem]);
  const months = useMemo(() => [...new Set(base.map((m) => m.date.slice(0, 7)))].sort().reverse(), [base]);
  const people = useMemo(() => {
    if (!data) return [];
    return [...new Set(base.map((m) => m.by))].map((id) => ({ id: String(id), name: data.names[id] || "—" }));
  }, [data, base]);
  const shown = useMemo(() => (data ? filterMoves(data.moves, { ...filters, wh, item: selectedItem }) : []), [data, filters, wh, selectedItem]);

  if (status === "loading") return <div className={styles.loading}>Загрузка…</div>;
  if (status === "login") return <LoginForm onLogin={login} />;

  const { me, config, names } = data;
  const visibleMoves = isAdmin ? shown : data.moves;

  return (
    <div className={styles.main}>
      <Header me={me} onSettings={() => setSettingsOpen(true)} />
      <WarehouseTabs names={config.whs} value={wh} onChange={setWh} />
      <div className={styles.grid}>
        {cards.map((card) => (
          <JarCard key={card.item} item={card.item} total={card.total} byWarehouse={card.byWarehouse}
            showBreakdown={wh === "all"} active={card.item === selectedItem}
            onClick={() => setSelectedItemName(card.item)} />
        ))}
      </div>
      {!cards.length && <div className="card">На этом складе пока не добавлены товары.</div>}

      <h2>Записать</h2>
      <MoveForm config={config} defaultWh={wh} defaultItem={selectedItem} isAdmin={isAdmin}
        onSubmit={async (m) => { await api.addMove(m); setSelectedItemName(m.item); await refresh(); }} />

      {isAdmin ? (
        <>
          <h2>Товар {selectedItem || "—"}: {wh === "all" ? "все склады" : config.whs[wh]}</h2>
          <Filters filters={filters} months={months} people={people} onChange={setFilters} onReset={() => setFilters(EMPTY_FILTERS)} />
          <MonthTable moves={shown} />
          <h2>История</h2>
        </>
      ) : <h2>Мои вывозы</h2>}
      <HistoryList moves={visibleMoves} warehouses={config.whs} names={names} isAdmin={isAdmin}
        meId={me.id} config={config}
        onEdit={async (id, move) => { await api.updateMove(id, move); await refresh(); }}
        onDelete={async (id) => { try { await api.deleteMove(id); } catch (e) { alert(e.message); } await refresh(); }} />

      {isAdmin ? (
        <AdminSettings open={settingsOpen} config={config} meId={me.id}
          onChanged={refresh} onClose={() => setSettingsOpen(false)} onLogout={logout} />
      ) : (
        <button className={`btn ${styles.logout}`} onClick={logout}>Выйти</button>
      )}
    </div>
  );
}
