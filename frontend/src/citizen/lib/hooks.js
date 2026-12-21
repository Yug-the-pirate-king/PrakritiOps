import { useCallback, useEffect, useRef, useState } from 'react'
import { isNetworkAvailable } from '../../api/client.js'
import { db, getMeta, setMeta, replaceAlerts, replaceShelters } from './db.js'
import { fetchDailyStatus, fetchLiveAlerts, getDailyFallback, getMockData, postCitizenReport } from './citizenApi.js'

/** navigator.onLine + simulated offline toggle from App shell. */
export function useOnline() {
  const [online, setOnline] = useState(() => isNetworkAvailable())
  useEffect(() => {
    const sync = () => setOnline(isNetworkAvailable())
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    window.addEventListener('prakriti:network-change', sync)
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', sync)
      window.removeEventListener('prakriti:network-change', sync)
    }
  }, [])
  return online
}

/** localStorage-backed state (wrapped — storage can throw in private mode). */
export function usePersistentState(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const v = localStorage.getItem(key)
      return v === null ? initial : JSON.parse(v)
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* ignore */
    }
  }, [key, value])
  return [value, setValue]
}

const POLL_MS = 30000

/**
 * Offline-first alerts:
 * 1. Show whatever is cached in IndexedDB immediately.
 * 2. If online, fetch /api/alerts/live, show it and save it to the cache.
 * 3. If the backend is unreachable and the cache is empty, use demo data.
 */
export function useAlerts(online) {
  const [alerts, setAlerts] = useState([])
  const [shelters, setShelters] = useState([])
  const [lastUpdated, setLastUpdated] = useState(null)
  const [isDemo, setIsDemo] = useState(false)
  const [loading, setLoading] = useState(true)
  const [fromCache, setFromCache] = useState(false)

  const loadCache = useCallback(async () => {
    const [a, s, ts, demo] = await Promise.all([
      db.alerts.toArray(),
      db.shelters.toArray(),
      getMeta('alertsUpdatedAt'),
      getMeta('alertsAreDemo', false),
    ])
    return { alerts: a, shelters: s, ts, demo }
  }, [])

  const save = useCallback(async (data) => {
    const ts = new Date().toISOString()
    await replaceAlerts(data.alerts)
    await replaceShelters(data.shelters || [])
    await setMeta('alertsUpdatedAt', ts)
    await setMeta('alertsAreDemo', data.isDemo)
    setAlerts(data.alerts)
    setShelters(data.shelters || [])
    setLastUpdated(ts)
    setIsDemo(data.isDemo)
    setFromCache(false)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const data = await fetchLiveAlerts()
      await save(data)
    } catch {
      // Network/backend down: keep showing cache; seed demo data only if nothing cached.
      const cached = await loadCache()
      if (!cached.alerts.length) await save(getMockData())
      else setFromCache(true)
    } finally {
      setLoading(false)
    }
  }, [loadCache, save])

  // 1) cache first
  useEffect(() => {
    let alive = true
    loadCache().then((c) => {
      if (!alive) return
      if (c.alerts.length) {
        setAlerts(c.alerts)
        setShelters(c.shelters)
        setLastUpdated(c.ts)
        setIsDemo(c.demo)
        setFromCache(true)
        setLoading(false)
      }
    })
    return () => {
      alive = false
    }
  }, [loadCache])

  // 2) network when online, poll while online
  useEffect(() => {
    if (!online) {
      setFromCache(true)
      loadCache().then((c) => {
        if (!c.alerts.length) save(getMockData())
        setLoading(false)
      })
      return
    }
    refresh()
    const id = setInterval(refresh, POLL_MS)
    return () => clearInterval(id)
  }, [online, refresh, loadCache, save])

  return { alerts, shelters, lastUpdated, isDemo, loading, fromCache, refresh }
}

let syncing = false

/** Send every QUEUED report. Reports stay QUEUED if sending fails. */
export async function syncReportQueue() {
  if (syncing || !isNetworkAvailable()) return 0
  syncing = true
  let sent = 0
  try {
    const queued = await db.reportQueue.where('status').equals('QUEUED').sortBy('created_at')
    for (const r of queued) {
      try {
        // eslint-disable-next-line no-unused-vars
        const { localId, status, sent_at, ...payload } = r
        await postCitizenReport(payload)
        await db.reportQueue.update(localId, { status: 'SENT', sent_at: new Date().toISOString() })
        sent++
      } catch {
        break // network/backend still down — try again later, keep order
      }
    }
  } finally {
    syncing = false
    window.dispatchEvent(new CustomEvent('prakriti:queue-change'))
  }
  return sent
}

/** Offline report queue (IndexedDB) with auto-sync when the network returns. */
export function useDailyStatus(online, region) {
  const [status, setStatus] = useState(() => getDailyFallback(region));
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let alive = true;
    const cacheKey = `dailyStatus:${region}`;
    getMeta(cacheKey, null).then((cached) => {
      if (alive) setStatus(cached || getDailyFallback(region));
    });

    if (!online) return () => { alive = false; };

    fetchDailyStatus(region, false)
      .then(async (fresh) => {
        if (!alive) return;
        setStatus(fresh);
        await setMeta(cacheKey, fresh);
      })
      .catch(() => {
        /* keep cached or fallback */
      });

    return () => { alive = false; };
  }, [online, region]);

  const refreshLive = useCallback(async () => {
    if (!online) return;
    setRefreshing(true);
    try {
      const fresh = await fetchDailyStatus(region, true);
      setStatus(fresh);
      await setMeta(`dailyStatus:${region}`, fresh);
    } catch {
      /* ignore offline/timeout */
    } finally {
      setRefreshing(false);
    }
  }, [online, region]);

  return { dailyStatus: status, refreshing, refreshLive };
}

export function useReportQueue(online) {
  const [reports, setReports] = useState([])
  const timer = useRef(null)

  const reload = useCallback(async () => {
    const all = await db.reportQueue.orderBy('created_at').reverse().toArray()
    setReports(all)
    window.dispatchEvent(new CustomEvent('prakriti:queue-change'))
  }, [])

  const syncNow = useCallback(async () => {
    await syncReportQueue()
    await reload()
  }, [reload])

  const addReport = useCallback(
    async (report) => {
      const row = {
        client_id: crypto.randomUUID ? crypto.randomUUID() : `r-${Date.now()}-${Math.random()}`,
        created_at: new Date().toISOString(),
        created_offline: !isNetworkAvailable(),
        status: 'QUEUED',
        ...report,
      }
      await db.reportQueue.add(row)
      await reload()
      if (isNetworkAvailable()) syncNow()
      return row
    },
    [reload, syncNow],
  )

  useEffect(() => {
    reload()
  }, [reload])

  useEffect(() => {
    clearInterval(timer.current)
    if (online) {
      syncNow() // network just came back -> flush the queue
      timer.current = setInterval(syncNow, 20000)
    }
    return () => clearInterval(timer.current)
  }, [online, syncNow])

  const pending = reports.filter((r) => r.status === 'QUEUED').length
  return { reports, pending, addReport, syncNow }
}
