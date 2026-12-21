/**
 * Data behind the Ministry "Tableau de bord" (report, figure 6.3).
 *
 * Two sources are merged into one list of incidents:
 *  1. the named sites of the Ministry's report after the rains of 19–20 January
 *     2026 and the works announced in June 2026 (report, table 4.4). Each point is
 *     the centre of the cited locality, about 5 km accurate. D40 only where the
 *     text reports a cut road, D20 only where it reports resurfacing.
 *  2. inspections synced from the TariqMap mobile app (Supabase observations).
 *
 * The national totals (128 sites, 66 numbered roads, 62 rural tracks) come from
 * the same report and are shown as such; they are not recounted from the map.
 */

import { observationClass, observationTime } from './ministryAnalytics';
import { resolveTunisiaAdmin } from './tunisiaGeo';
import { DAMAGE_CLASSES, UNKNOWN_CLASS_COLOR } from '../constants';

export const NATIONAL_REPORT = {
  totalSites: 128,
  numberedRoads: 66,
  ruralTracks: 62,
  lastIncidentDate: '2026-01-20',
  lastIncidentRegion: 'Nabeul',
  sourceFr: 'Bilan du Ministère de l’Équipement après les pluies des 19 et 20 janvier 2026',
};

export const REPORT_SITES = [
  { id: 'bilan-rr27-oued-el-kebir', date: '2026-01-20', road: 'RR27', place: 'Oued El Kebir', governorate: 'Nabeul', lat: 36.47, lng: 10.70, classCode: 'D40', reported: 'Route coupée, 19–20 janvier 2026', status: 'a_traiter' },
  { id: 'bilan-rr28-el-fahs', date: '2026-01-20', road: 'RR28', place: 'El Fahs', governorate: 'Zaghouan', lat: 36.374, lng: 9.906, classCode: 'D40', reported: 'Axe cité parmi les sites endommagés', status: 'a_traiter' },
  { id: 'bilan-rr28-hammamet', date: '2026-01-20', road: 'RR28', place: 'Hammamet', governorate: 'Nabeul', lat: 36.40, lng: 10.616, classCode: 'D40', reported: 'Axe cité parmi les sites endommagés', status: 'a_traiter' },
  { id: 'bilan-rn1-belli', date: '2026-01-20', road: 'RN1', place: 'Belli', governorate: 'Nabeul', lat: 36.55, lng: 10.49, classCode: 'D40', reported: 'Coupure avec point kilométrique', status: 'a_traiter' },
  { id: 'bilan-rn1-grombalia', date: '2026-01-20', road: 'RN1', place: 'Grombalia', governorate: 'Nabeul', lat: 36.60, lng: 10.50, classCode: 'D40', reported: 'Coupure avec point kilométrique', status: 'a_traiter' },
  { id: 'bilan-rn1-enfidha', date: '2026-01-20', road: 'RN1', place: 'Enfidha', governorate: 'Sousse', lat: 36.135, lng: 10.381, classCode: 'D40', reported: 'Coupure avec point kilométrique', status: 'a_traiter' },
  { id: 'bilan-rn8-bizerte', date: '2026-01-20', road: 'RN8', place: 'Bizerte (PK 48,5)', governorate: 'Bizerte', lat: 37.05, lng: 9.98, classCode: 'D40', reported: 'Coupure signalée le 20 janvier', status: 'a_traiter' },
  { id: 'bilan-rr48-akouda', date: '2026-01-19', road: 'RR48', place: 'Akouda', governorate: 'Sousse', lat: 35.869, lng: 10.565, classCode: 'D40', reported: 'Coupure, gouvernorat de Sousse', status: 'a_traiter' },
  { id: 'chantier-rr44-korba', date: '2026-06-01', datePrecision: 'month', road: 'RR44', place: 'Korba', governorate: 'Nabeul', lat: 36.578, lng: 10.858, classCode: 'D20', reported: '3 km à refaire, entrée de Korba jusqu’à Henchir Ayed', status: 'planifie' },
  { id: 'chantier-rr44-beni-khalled', date: '2026-06-01', datePrecision: 'month', road: 'RR44', place: 'Beni Khalled', governorate: 'Nabeul', lat: 36.648, lng: 10.592, classCode: 'D20', reported: 'Tronçon Korba – Beni Khalled à refaire', status: 'planifie' },
  { id: 'chantier-rr27-menzel-temime', date: '2026-06-01', datePrecision: 'month', road: 'RR27', place: 'Menzel Temime', governorate: 'Nabeul', lat: 36.781, lng: 10.987, classCode: 'D20', reported: 'Réhabilitation en cours, pas une coupure', status: 'en_cours' },
];

/** Families shown in the donut and on the map legend. */
export const DAMAGE_FAMILIES = [
  { key: 'fissures', fr: 'Fissures', en: 'Cracks', codes: ['D00', 'D10'], color: DAMAGE_CLASSES.D00.color },
  { key: 'nids', fr: 'Nids de poule', en: 'Potholes', codes: ['D40'], color: DAMAGE_CLASSES.D40.color },
  { key: 'faiencage', fr: 'Faïençage', en: 'Alligator cracking', codes: ['D20'], color: DAMAGE_CLASSES.D20.color },
  { key: 'autres', fr: 'Autres', en: 'Other', codes: [], color: UNKNOWN_CLASS_COLOR },
];

const TYPE_FR = {
  D00: 'Fissure longitudinale',
  D10: 'Fissure transversale',
  D20: 'Faïençage',
  D40: 'Nid de poule',
};

export const STATUS_DISPLAY = {
  a_traiter: { fr: 'À traiter', en: 'To handle' },
  planifie: { fr: 'Planifié', en: 'Scheduled' },
  en_cours: { fr: 'En cours', en: 'In progress' },
  resolu: { fr: 'Résolu', en: 'Resolved' },
};

const ORGANIZATIONS = {
  '11111111-1111-4111-8111-111111111111': 'Municipalité',
  '22222222-2222-4222-8222-222222222222': 'Ministère',
  '33333333-3333-4333-8333-333333333333': 'Tunisie Autoroute',
};

export function familyForClass(code) {
  return DAMAGE_FAMILIES.find((f) => f.codes.includes(code)) || DAMAGE_FAMILIES[DAMAGE_FAMILIES.length - 1];
}

export function classColor(code) {
  return DAMAGE_CLASSES[code]?.color || UNKNOWN_CLASS_COLOR;
}

export function typeLabel(code) {
  return TYPE_FR[code] || 'Autre / inconnu';
}

/** Workflow status of an observation, in the dashboard's four words. */
export function statusFromObservation(status) {
  switch (status) {
    case 'repaired':
    case 'verified':
      return 'resolu';
    case 'in_progress':
      return 'en_cours';
    case 'confirmed':
    case 'scheduled':
      return 'planifie';
    default:
      return 'a_traiter';
  }
}

/** Who acts: the road's network decides for named roads, the actor otherwise. */
export function responsibleFor({ road, organizationId } = {}) {
  const r = String(road || '').toUpperCase();
  if (/^A\d/.test(r)) return 'Tunisie Autoroute';
  if (/^(RN|RR|RL|MC)\d/.test(r)) return 'Ministère';
  return ORGANIZATIONS[organizationId] || 'Municipalité';
}

export function incidentFromSite(site) {
  return {
    id: site.id,
    source: 'bilan',
    date: site.date,
    datePrecision: site.datePrecision || 'day',
    road: site.road,
    place: site.place,
    governorate: site.governorate,
    lat: site.lat,
    lng: site.lng,
    classCode: site.classCode,
    status: site.status,
    responsible: responsibleFor({ road: site.road }),
    reported: site.reported,
  };
}

export function incidentFromObservation(obs) {
  const lat = Number(obs?.latitude);
  const lng = Number(obs?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  if (obs?.status === 'rejected' || obs?.status === 'dismissed') return null;
  const admin = resolveTunisiaAdmin(lat, lng);
  const t = observationTime(obs);
  const code = observationClass(obs);
  return {
    id: obs.id,
    source: 'app',
    date: t != null ? new Date(t).toISOString().slice(0, 10) : null,
    datePrecision: 'day',
    road: obs.road_name || null,
    place: obs.municipality || admin.municipality,
    governorate: obs.governorate || admin.governorate,
    lat,
    lng,
    classCode: DAMAGE_CLASSES[code] ? code : null,
    status: statusFromObservation(obs.status),
    responsible: responsibleFor({ road: obs.road_name, organizationId: obs.organization_id }),
    observation: obs,
  };
}

export function buildIncidents(observations = [], { includeReport = true } = {}) {
  const fromApp = (observations || []).map(incidentFromObservation).filter(Boolean);
  const fromReport = includeReport ? REPORT_SITES.map(incidentFromSite) : [];
  return [...fromApp, ...fromReport].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

function pct(part, total) {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

/** Share of each damage family; rounding is corrected so the shares sum to 100. */
export function damageBreakdown(incidents = []) {
  const counts = DAMAGE_FAMILIES.map((f) => ({
    ...f,
    count: incidents.filter((i) => familyForClass(i.classCode).key === f.key).length,
  }));
  const total = counts.reduce((s, c) => s + c.count, 0);
  const rows = counts.map((c) => ({ ...c, percent: pct(c.count, total) }));
  if (total > 0) {
    const drift = 100 - rows.reduce((s, r) => s + r.percent, 0);
    if (drift !== 0) {
      const biggest = rows.reduce((best, r) => (r.count > best.count ? r : best), rows[0]);
      biggest.percent += drift;
    }
  }
  return { total, rows };
}

/** Top regions by incident count, the rest grouped under "Autres". */
export function regionBreakdown(incidents = [], top = 5) {
  const map = new Map();
  incidents.forEach((i) => {
    const g = i.governorate || 'Non déterminé';
    map.set(g, (map.get(g) || 0) + 1);
  });
  const sorted = [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const head = sorted.slice(0, top).map(([name, count]) => ({ name, count }));
  const rest = sorted.slice(top).reduce((s, [, c]) => s + c, 0);
  if (rest > 0) head.push({ name: 'Autres', count: rest });
  return head;
}

/**
 * Headline figures. National totals come from the Ministry's report; synced
 * app inspections are added on top. The delta compares app inspections of the
 * last 30 days with the 30 days before, and is null without a baseline.
 */
export function headlineKpis(incidents = [], { now = Date.now() } = {}) {
  const app = incidents.filter((i) => i.source === 'app');
  const appRoads = new Set(
    app.map((i) => String(i.road || '').toUpperCase()).filter((r) => /^(A|RN|RR|RL)\d/.test(r)),
  );
  const reportRoads = new Set(REPORT_SITES.map((s) => s.road));
  const extraRoads = [...appRoads].filter((r) => !reportRoads.has(r)).length;

  const day = 24 * 60 * 60 * 1000;
  const inRange = (i, from, to) => {
    const t = new Date(i.date || '').getTime();
    return Number.isFinite(t) && t >= from && t < to;
  };
  const recent = app.filter((i) => inRange(i, now - 30 * day, now + day)).length;
  const previous = app.filter((i) => inRange(i, now - 60 * day, now - 30 * day)).length;
  const delta = previous > 0 ? Math.round(((recent - previous) / previous) * 100) : null;

  const dated = incidents.filter((i) => i.date && i.datePrecision === 'day');
  const latest = dated.reduce((best, i) => (!best || i.date > best.date ? i : best), null);

  return {
    total: NATIONAL_REPORT.totalSites + app.length,
    appCount: app.length,
    delta,
    numberedRoads: NATIONAL_REPORT.numberedRoads + extraRoads,
    ruralTracks: NATIONAL_REPORT.ruralTracks,
    lastDate: latest?.date || NATIONAL_REPORT.lastIncidentDate,
    lastRegion: latest?.governorate || NATIONAL_REPORT.lastIncidentRegion,
  };
}

export function formatDateFr(iso, precision = 'day') {
  if (!iso) return '—';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  if (!y || !m) return '—';
  return precision === 'month' ? `${m}/${y}` : `${d}/${m}/${y}`;
}

const MONTHS_FR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export function formatLongDateFr(iso) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return '—';
  return `${d} ${MONTHS_FR[m - 1]} ${y}`;
}
