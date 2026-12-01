// 本机常用签名库：仅在用户主动点击「存入常用」时保存在当前浏览器 localStorage

const STORAGE_KEY = 'inksign.vault.v1';
export const VAULT_LIMIT = 8;

function getStore() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadSavedSignatures() {
  const store = getStore();
  if (!store) return [];
  try {
    const list = JSON.parse(store.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(list)) return [];
    return list.filter(it => it && it.id && (Array.isArray(it.rawStrokes) || typeof it.maskPng === 'string'));
  } catch {
    return [];
  }
}

export function saveSignatureToVault(entry) {
  const store = getStore();
  if (!store) throw new Error('STORAGE_DISABLED');
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const next = [{ ...entry, id, savedAt: new Date().toISOString() }, ...loadSavedSignatures()].slice(0, VAULT_LIMIT);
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
