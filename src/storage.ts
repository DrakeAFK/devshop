import { deserialize, serialize } from './game/save'
import type { World } from './game/types'

let database: IDBDatabase
export async function load() {
  database = await new Promise<IDBDatabase>((resolve, reject) => {
    // Keep the original database name so local careers survive the devshop rename.
    const open = indexedDB.open('software-career-sim-v2', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('games')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => resolve(open.result)
  })
  const slots: string[] = await new Promise((resolve, reject) => {
    const req = database.transaction('games').objectStore('games').getAll()
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  for (const text of slots) {
    try {
      return deserialize(text)
    } catch {
      /* try backup */
    }
  }
  if (slots.length) throw Error('No valid save slot')
}
export function save(w: World) {
  const data = serialize(w)
  return new Promise<void>((resolve, reject) => {
    const tx = database.transaction('games', 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
    const store = tx.objectStore('games')
    const prior = store.get(0)
    prior.onsuccess = () => {
      if (prior.result) {
        try {
          deserialize(prior.result)
          store.put(prior.result, 1)
        } catch {
          /* keep valid backup */
        }
      }
      store.put(data, 0)
    }
  })
}
