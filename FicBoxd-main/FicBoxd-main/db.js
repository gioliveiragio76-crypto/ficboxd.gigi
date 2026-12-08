const DB_NAME = 'FicboxdLocalDB';
const DB_VERSION = 1;
const STORE_NAME = 'app_data';

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadLocalData(defaultData) {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get('root');

      req.onsuccess = () => {
        if (req.result && Array.isArray(req.result.profiles)) {
          resolve(req.result);
        } else {
          resolve(defaultData);
        }
      };

      req.onerror = () => resolve(defaultData);
    });
  } catch (err) {
    console.error('Erro ao abrir IndexedDB:', err);
    return defaultData;
  }
}

export async function saveLocalData(data) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(data, 'root');

    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}
