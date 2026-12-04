import { KEY, seedState, migrate } from '../domain/engine.js';

// Adaptador de localStorage. Recibe el storage para poder inyectar fallos en tests.
export function createAdapter(storage = globalThis.localStorage) {
  return {
    load() {
      try {
        const raw = storage.getItem(KEY);
        return raw ? migrate(JSON.parse(raw)) : seedState();
      } catch { return seedState(); }
    },
    save(state) {
      try { storage.setItem(KEY, JSON.stringify(state)); return { ok: true }; }
      catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
    },
    reset() {
      try { storage.removeItem(KEY); } catch { /* sin storage */ }
      return seedState();
    },
  };
}
