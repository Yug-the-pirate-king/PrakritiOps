// Offline storage (IndexedDB via Dexie).
// - alerts:      last approved alerts from the backend, so the app works with zero network
// - shelters:    nearby safe places, cached for offline use
// - reportQueue: hazard / "I'm safe" reports waiting to be sent (offline sync queue)
// - meta:        small key/value store (last sync time, whether data is demo data)
import Dexie from 'dexie'

export const db = new Dexie('prakritiops-citizen')

db.version(1).stores({
  alerts: 'thread_id, region, ward, approved_at',
  shelters: 'id, region, ward',
  reportQueue: '++localId, client_id, status, created_at',
  meta: 'key',
})

export async function getMeta(key, fallback = null) {
  const row = await db.meta.get(key)
  return row ? row.value : fallback
}

export async function setMeta(key, value) {
  await db.meta.put({ key, value })
}

export async function replaceAlerts(alerts) {
  await db.transaction('rw', db.alerts, async () => {
    await db.alerts.clear()
    await db.alerts.bulkPut(alerts)
  })
}

export async function replaceShelters(shelters) {
  await db.transaction('rw', db.shelters, async () => {
    await db.shelters.clear()
    await db.shelters.bulkPut(shelters)
  })
}
