import { describe, expect, it } from 'vitest';
import {
  NATIONAL_REPORT,
  REPORT_SITES,
  buildIncidents,
  damageBreakdown,
  formatDateFr,
  formatLongDateFr,
  headlineKpis,
  regionBreakdown,
  responsibleFor,
  statusFromObservation,
} from './incidentDashboard';

const NOW = new Date('2026-12-21T12:00:00Z').getTime();

function obs(id, daysAgo, extra = {}) {
  return {
    id,
    latitude: 37.26501,
    longitude: 9.87794,
    anomaly_type: 'D40',
    status: 'unconfirmed',
    created_at: new Date(NOW - daysAgo * 86400000).toISOString(),
    ...extra,
  };
}

describe('incident dashboard', () => {
  it('keeps the report sites honest: D40 for cut roads, D20 for resurfacing', () => {
    REPORT_SITES.forEach((site) => {
      expect(['D40', 'D20']).toContain(site.classCode);
    });
    expect(REPORT_SITES.filter((s) => s.classCode === 'D20').every((s) => s.datePrecision === 'month')).toBe(true);
  });

  it('drops rejected and unlocated observations', () => {
    const incidents = buildIncidents([
      obs('a', 1),
      obs('b', 1, { status: 'rejected' }),
      obs('c', 1, { latitude: 0, longitude: 0 }),
    ], { includeReport: false });
    expect(incidents.map((i) => i.id)).toEqual(['a']);
    expect(incidents[0].governorate).toBe('Bizerte');
  });

  it('adds app inspections to the national total and only shows a delta with a baseline', () => {
    const noBaseline = headlineKpis(buildIncidents([obs('a', 2)]), { now: NOW });
    expect(noBaseline.total).toBe(NATIONAL_REPORT.totalSites + 1);
    expect(noBaseline.delta).toBeNull();

    const withBaseline = headlineKpis(
      buildIncidents([obs('a', 2), obs('b', 3), obs('c', 40)]),
      { now: NOW },
    );
    expect(withBaseline.delta).toBe(100);
  });

  it('shares sum to 100 and unknown classes go to Autres', () => {
    const b = damageBreakdown(buildIncidents([obs('x', 1, { anomaly_type: null })]));
    expect(b.rows.reduce((s, r) => s + r.percent, 0)).toBe(100);
    expect(b.rows.find((r) => r.key === 'autres').count).toBe(1);
  });

  it('groups regions beyond the top five under Autres', () => {
    const rows = regionBreakdown(
      ['A', 'A', 'B', 'C', 'D', 'E', 'F', 'G'].map((g, i) => ({ id: i, governorate: g })),
    );
    expect(rows[0]).toEqual({ name: 'A', count: 2 });
    expect(rows.at(-1)).toEqual({ name: 'Autres', count: 2 });
  });

  it('maps status and responsibility', () => {
    expect(statusFromObservation('repaired')).toBe('resolu');
    expect(statusFromObservation('in_progress')).toBe('en_cours');
    expect(statusFromObservation('confirmed')).toBe('planifie');
    expect(statusFromObservation(undefined)).toBe('a_traiter');
    expect(responsibleFor({ road: 'A1' })).toBe('Tunisie Autoroute');
    expect(responsibleFor({ road: 'RR52' })).toBe('Ministère');
    expect(responsibleFor({ organizationId: '33333333-3333-4333-8333-333333333333' })).toBe('Tunisie Autoroute');
    expect(responsibleFor({})).toBe('Municipalité');
  });

  it('formats French dates', () => {
    expect(formatDateFr('2026-01-20')).toBe('20/01/2026');
    expect(formatDateFr('2026-06-01', 'month')).toBe('06/2026');
    expect(formatLongDateFr('2026-01-20')).toBe('20 janv. 2026');
  });
});
