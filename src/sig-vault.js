// Local signature & initials vault stored strictly in browser localStorage on user request

const STORAGE_KEY = 'inksign.vault.v2';
export const FREE_VAULT_LIMIT = 1;
export const PRO_VAULT_LIMIT = 12;

function getStore() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadSavedSignatures(kindFilter = null) {
  const store = getStore();
  if (!store) return [];
  try {
    const raw = store.getItem(STORAGE_KEY) || store.getItem('inksign.vault.v1') || '[]';
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list
      .filter(it => it && it.id && (Array.isArray(it.rawStrokes) || typeof it.maskPng === 'string'))
      .map(it => ({ ...it, kind: it.kind || 'sig', isPhoto: !!it.maskPng }))
      .filter(it => !kindFilter || it.kind === kindFilter);
  } catch {
    return [];
  }
}

export function saveSignatureToVault(entry, isPro = false) {
  const store = getStore();
  if (!store) throw new Error('STORAGE_DISABLED');
  const existing = loadSavedSignatures();
  const limit = isPro ? PRO_VAULT_LIMIT : FREE_VAULT_LIMIT;
  if (!isPro && existing.length >= FREE_VAULT_LIMIT) {
    throw new Error('VAULT_PRO_LIMIT');
  }
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const record = {
    ...entry,
    kind: entry.kind || 'sig',
    isPhoto: !!entry.maskPng,
    id,
    savedAt: new Date().toISOString(),
  };
  const next = [record, ...existing].slice(0, limit);
  store.setItem(STORAGE_KEY, JSON.stringify(next));
  return id;
}

export function removeSignatureFromVault(id) {
  const store = getStore();
  if (!store) return;
  const next = loadSavedSignatures().filter(it => it.id !== id);
  store.setItem(STORAGE_KEY, JSON.stringify(next));
}

export function clearSignatureVault() {
  const store = getStore();
  try {
    store?.removeItem(STORAGE_KEY);
  } catch {}
}
