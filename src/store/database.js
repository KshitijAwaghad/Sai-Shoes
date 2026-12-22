import { applyAction, createState, personas } from "./state.js";
import { withSamplePhotos } from "./catalogue.js";

const databaseName = "india-on-foot";
const table = "store";

const hasKey = (line) => typeof line?.key === "string";
const validOptions = (options) => options === undefined ||
  (typeof options?.pin === "string" && typeof options.code === "string" &&
    ["standard", "express"].includes(options.method));

function validate(state) {
  const valid = state?.version === 1 && state.migrationVersion === 1 &&
    Number.isSafeInteger(state.revision) && Number.isSafeInteger(state.nextLine) &&
    Array.isArray(state.warnings) && Array.isArray(state.coupons) &&
    Array.isArray(state.products) && state.products.every((p) =>
      Array.isArray(p?.colors) && Array.isArray(p.sizes) && p.variants?.length &&
      Array.isArray(p.variants) && p.variants.every((v) => Array.isArray(v?.images))) &&
    personas.every(({ id }) => {
      const profile = state.profiles?.[id];
      return Array.isArray(profile?.wishlist) && Array.isArray(profile.bag) && profile.bag.every(hasKey) &&
        Array.isArray(profile.addresses) && Array.isArray(profile.orders) &&
        (profile.attempts === undefined || (Array.isArray(profile.attempts) && profile.attempts.every((a) =>
          typeof a?.id === "string" && (a.status !== "pending" || Array.isArray(a.review?.items))))) &&
        (profile.later === undefined || (Array.isArray(profile.later) && profile.later.every(hasKey))) &&
        (profile.buyNow === undefined || hasKey(profile.buyNow)) &&
        (profile.removed === undefined || hasKey(profile.removed)) &&
        validOptions(profile.bagOptions) && validOptions(profile.directOptions);
    });
  if (!valid) throw new Error("Unsupported or damaged demo store.");
}

function openDatabase(factory) {
  return new Promise((resolve, reject) => {
    const request = factory.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(table);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Close other store tabs to upgrade."));
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

// Read and write the complete small demo in one transaction. No network or await
// between read and put. Other tabs serialize on this same object store.
function transact(db, update, initialize = false) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(table, update ? "readwrite" : "readonly");
    const store = tx.objectStore(table);
    const request = store.get("current");
    let next;
    let failure;
    request.onsuccess = () => {
      try {
        let saved = request.result;
        if (saved !== undefined) {
          validate(saved);
          // Upgrade the catalogue view of existing browsers without resetting
          // their database, overwriting staff media or changing receipts.
          saved = { ...saved, products: saved.products.map(withSamplePhotos) };
        }
        if (update && (!initialize || saved === undefined)) {
          next = update(saved);
          store.put(next, "current");
        } else {
          next = saved;
        }
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
    tx.onabort = () => reject(failure ?? tx.error ?? new Error("Could not save the demo."));
    tx.oncomplete = () => resolve(next);
  });
}

export async function openStore(env = globalThis) {
  let db;
  let state;
  let channel;
  const listeners = new Set();
  const publish = (next) => {
    if (state.revision >= next.revision) return;
    state = next;
    listeners.forEach((listener) => listener());
  };
  try {
    db = await openDatabase(env.indexedDB);
    state = await transact(db, () => createState(env.localStorage), true);
  } catch {
    db?.close();
    db = null;
    try { state = createState(env.localStorage); }
    catch { state = createState(); }
  }
  if (db && env.BroadcastChannel) {
    try {
      channel = new env.BroadcastChannel(databaseName);
      channel.onmessage = () => transact(db).then(publish).catch(() => {
        channel?.close();
        channel = null;
      });
    } catch { /* Storage still works without cross-tab notifications. */ }
  }
  return {
    temporary: !db,
    snapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async dispatch(actor, action) {
      function update(current) {
        const next = applyAction(current, actor, action);
        next.revision++;
        return next;
      }
      const committed = db ? await transact(db, update) : update(structuredClone(state));
      publish(committed);
      channel?.postMessage(committed.revision);
      if (action.type === "checkout" || action.type === "resolveCheckout") {
        return committed.profiles[actor].attempts.find((attempt) => attempt.id === action.attemptId);
      }
    },
  };
}
