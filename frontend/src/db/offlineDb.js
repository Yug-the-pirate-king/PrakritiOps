import Dexie from 'dexie';

export const db = new Dexie('PrakritiOpsOfflineDB');

db.version(1).stores({
  alerts: 'thread_id, status, region, ward, hazard_type, timestamp',
  pendingApprovals: 'thread_id, region, ward, hazard_type, timestamp',
  auditLogs: '++logId, thread_id, action, timestamp',
  reportQueue: '++localId, id, ward, region, report_type, synced, timestamp',
  shelters: 'id, region, ward, type',
});

export const DEFAULT_SHELTERS = [
  {
    id: 'mum-dadar-1',
    region: 'mumbai',
    ward: 'Mumbai - Dadar / Hindmata (Central Mumbai)',
    name: 'Dadar BMC Relief School & Pump Center',
    type: 'Monsoon Flood & Cooling Shelter',
    address: 'Dr. Ambedkar Road, Dadar East, Mumbai 400014',
    capacity: 450,
    waterAvailable: true,
    medicalAid: true,
    lat: 19.0178,
    lng: 72.8478,
  },
  {
    id: 'mum-andheri-2',
    region: 'mumbai',
    ward: 'Mumbai - Andheri Subway (Western Suburbs)',
    name: 'Andheri Sports Complex Emergency Refuge',
    type: 'Flood & Heat Shelter',
    address: 'Veera Desai Road, Andheri West, Mumbai 400053',
    capacity: 520,
    waterAvailable: true,
    medicalAid: true,
    lat: 19.1268,
    lng: 72.8304,
  },
  {
    id: 'del-ito-1',
    region: 'delhi',
    ward: 'ITO & Yamuna Floodplain (Ward 42)',
    name: 'ITO Civic Relief & Cooling Center',
    type: 'Flood & Heat Shelter',
    address: 'Indraprastha Marg, New Delhi 110002',
    capacity: 320,
    waterAvailable: true,
    medicalAid: true,
    lat: 28.6289,
    lng: 77.2414,
  },
  {
    id: 'del-cp-2',
    region: 'delhi',
    ward: 'Connaught Place / Central Delhi',
    name: 'Rajiv Chowk Metro Underground Concourse',
    type: 'Emergency Heat & Storm Refuge',
    address: 'Connaught Place, New Delhi 110001',
    capacity: 600,
    waterAvailable: true,
    medicalAid: true,
    lat: 28.6328,
    lng: 77.2197,
  },
  {
    id: 'del-rohini-3',
    region: 'delhi',
    ward: 'Rohini Sector 7 (Ward 21)',
    name: 'Rohini Community Hall Cooling Hub',
    type: 'Heatwave & ORS Station',
    address: 'Sector 7, Rohini, Delhi 110085',
    capacity: 220,
    waterAvailable: true,
    medicalAid: false,
    lat: 28.7041,
    lng: 77.1186,
  },
  {
    id: 'mh-jalgaon-1',
    region: 'north_maharashtra',
    ward: 'Jalgaon Municipal Ward 12',
    name: 'Jalgaon Civil Tanker & Hydration Hub',
    type: 'Water Distribution & Cooling Center',
    address: 'Station Road, Jalgaon, MH 425001',
    capacity: 400,
    waterAvailable: true,
    medicalAid: true,
    lat: 21.0077,
    lng: 75.5626,
  },
  {
    id: 'mh-nashik-2',
    region: 'north_maharashtra',
    ward: 'Nashik Panchavati (Ward 08)',
    name: 'Panchavati Municipal Relief Hall',
    type: 'Water & Heat Shelter',
    address: 'Panchavati, Nashik, MH 422003',
    capacity: 350,
    waterAvailable: true,
    medicalAid: true,
    lat: 20.0084,
    lng: 73.7924,
  },
  {
    id: 'mh-bhusawal-3',
    region: 'north_maharashtra',
    ward: 'Bhusawal Railway Ward 05',
    name: 'Bhusawal Junction Transit Hydration Booth',
    type: 'Commuter Piyau & ORS Kiosk',
    address: 'Railway Station Road, Bhusawal, MH 425201',
    capacity: 250,
    waterAvailable: true,
    medicalAid: false,
    lat: 21.0468,
    lng: 75.7878,
  },
];

export async function ensureSeededShelters() {
  const count = await db.shelters.count();
  if (count === 0) {
    await db.shelters.bulkPut(DEFAULT_SHELTERS);
  }
  return db.shelters.toArray();
}

export async function cacheLiveAlerts(alerts) {
  if (!Array.isArray(alerts)) return;
  await db.alerts.clear();
  if (alerts.length > 0) {
    await db.alerts.bulkPut(alerts);
  }
}

export async function getCachedLiveAlerts() {
  return db.alerts.toArray();
}

export async function queueCitizenReport(report) {
  return db.reportQueue.add({
    ...report,
    synced: 0,
  });
}

export async function getAllLocalReports() {
  return db.reportQueue.orderBy('localId').reverse().toArray();
}

export async function getPendingReportCount() {
  return db.reportQueue.where('synced').equals(0).count();
}

export async function markReportSynced(localId) {
  return db.reportQueue.update(localId, { synced: 1 });
}
