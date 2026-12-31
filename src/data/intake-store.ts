// Photos waiting to become garments, kept on this device until they are saved.
import type { QueuedPhoto } from '../engine/intake'

// The strength app shares this origin, so the name carries ours.
const DB_NAME = 'loadout-intake'
const STORE = 'photos'

// Pictures are stored as plain bytes: Safari has lost Blobs kept in IndexedDB.
type Stored = Omit<QueuedPhoto, 'photo' | 'cutout'> & { photo: ArrayBuffer; cutout: ArrayBuffer | null }

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode)
      const request = action(transaction.objectStore(STORE))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error ?? new Error('This phone could not store the photos.'))
      transaction.onerror = () => reject(transaction.error)
    })
  } finally {
    db.close()
  }
}

export async function loadQueue(userId: string): Promise<QueuedPhoto[]> {
  const rows = await run<Stored[]>('readonly', (s) => s.getAll())
  return rows
    .filter((r) => r.userId === userId)
    .map((r) => ({
      ...r,
      photo: new Blob([r.photo], { type: 'image/jpeg' }),
      cutout: r.cutout && new Blob([r.cutout], { type: 'image/png' }),
    }))
}

export async function storeQueued(item: QueuedPhoto): Promise<void> {
  const row: Stored = { ...item, photo: await item.photo.arrayBuffer(), cutout: item.cutout && (await item.cutout.arrayBuffer()) }
  await run('readwrite', (s) => s.put(row))
}

export async function discardQueued(id: string): Promise<void> {
  await run('readwrite', (s) => s.delete(id))
}
