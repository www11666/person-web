export interface NoteDraft {
  content: string;
  mood: string;
  images: (string | File)[];
}

export function noteDraftKey(username: string, noteId?: string) {
  return JSON.stringify([username, noteId ?? null]);
}

export function hasNoteDraftContent(draft?: NoteDraft) {
  return Boolean(draft && (draft.content.trim() || draft.mood.trim() || draft.images.length));
}

export function openNoteDrafts(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("personal-site-note-drafts", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("drafts");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function readNoteDraft(db: IDBDatabase, key: string): Promise<NoteDraft | undefined> {
  return new Promise((resolve, reject) => {
    const request = db.transaction("drafts").objectStore("drafts").get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function saveNoteDraft(db: IDBDatabase, key: string, draft?: NoteDraft): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("drafts", "readwrite");
    const store = tx.objectStore("drafts");
    if (draft) store.put(draft, key);
    else store.delete(key);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}
