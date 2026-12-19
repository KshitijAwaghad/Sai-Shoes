import { createContext, useContext, useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { toast } from "react-toastify";
import { openStore } from "../store/database";
import { personas } from "../store/state";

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
  const profile = state.profiles[persona.id];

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
      persona, profile, switchProfile, dispatch, temporary: store.temporary }}>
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
