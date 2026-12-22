import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "react-toastify";
import { openStore } from "../store/database";
import { personas } from "../store/state";
import { resolveAlerts } from "../store/discovery";

const StoreContext = createContext(null);
const ready = openStore();
const sessionKey = "india-on-foot.profile";

function initialPersona() {
  try {
    const id = sessionStorage.getItem(sessionKey);
    return personas.find((p) => p.id === id) ?? personas[0];
  } catch {
    return personas[0];
  }
}

function ConnectedStore({ store, children }) {
  const state = useSyncExternalStore(store.subscribe, store.snapshot);
  const [persona, setPersona] = useState(initialPersona);
  // Profiles saved before discovery have no search, comparison or alert lists.
  const profile = { recent: [], searches: [], compare: [], alerts: [], ...state.profiles[persona.id] };
  const alerts = resolveAlerts(state.products, profile.alerts);
  const readyAlerts = alerts.filter((alert) => alert.ready);
  const previousAlerts = useRef(new Set());

  useEffect(() => {
    const current = new Set(readyAlerts.map((alert) => persona.id + ":" + alert.sku));
    for (const key of previousAlerts.current) {
      if (!current.has(key)) toast.dismiss(key);
    }
    for (const key of current) {
      if (!previousAlerts.current.has(key)) {
        toast.info("Back in stock · Check your alerts in Saved pairs.", { toastId: key });
      }
    }
    previousAlerts.current = current;
  }, [persona.id, readyAlerts]);

  function switchProfile(next) {
    try { sessionStorage.setItem(sessionKey, next.id); }
    catch { /* This tab can still switch personas in memory. */ }
    setPersona(next);
  }

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = state.theme;
  }, [state.theme]);

  async function dispatch(action, message) {
    try {
      await store.dispatch(persona.id, action);
    } catch (error) {
      toast.error(error instanceof DOMException ? "Could not save changes. Please try again." : error.message);
      return false;
    }
    if (message) toast.success(message);
    return true;
  }

  return (
    <StoreContext.Provider value={{ products: state.products, theme: state.theme, offers: state.coupons,
      persona, profile, alerts, readyCount: readyAlerts.length, switchProfile, dispatch, temporary: store.temporary,
      demoTime: state.demoTime, chapterPicks: state.chapterPicks,
      staffProfiles: persona.role === "admin" ? state.profiles : null }}>
      {store.temporary && <div role="status" className="store-notice">Temporary demo · Changes will be lost on reload.</div>}
      {state.warnings.length > 0 && (
        <div className="store-notice" role="status">{state.warnings.join(" ")} Original data is untouched.</div>
      )}
      {children}
    </StoreContext.Provider>
  );
}

export function StoreProvider({ children }) {
  const [store, setStore] = useState(null);
  useEffect(() => { ready.then(setStore); }, []);
  if (!store) return <p className="container" role="status">Opening the demo store…</p>;
  return <ConnectedStore store={store}>{children}</ConnectedStore>;
}

export function useStore() {
  return useContext(StoreContext);
}
