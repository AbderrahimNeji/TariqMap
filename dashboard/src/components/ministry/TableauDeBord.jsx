import React, { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import { AlertTriangle, TriangleAlert, MapPin, Clock, ArrowUp, ArrowDown, Map as MapIcon } from 'lucide-react';
import { MAP_CONFIG } from '../../constants';
import {
  DAMAGE_FAMILIES,
  NATIONAL_REPORT,
  STATUS_DISPLAY,
  buildIncidents,
  classColor,
  damageBreakdown,
  familyForClass,
  formatDateFr,
  formatLongDateFr,
  headlineKpis,
  regionBreakdown,
  typeLabel,
} from '../../utils/incidentDashboard';
import { AssistantPanel } from './AssistantPanel';

const TUNISIA_BOUNDS = [
  [30.4, 7.9],
  [37.4, 11.4],
];

function Kpi({ icon, tone = 'blue', label, value, sub, delta, aside, dateValue = false }) {
  return (
    <div className="mn-card mn-kpi">
      <div className={`mn-kpi-icon ${tone}`}>{icon}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="mn-kpi-label">{label}</div>
        <div className={`mn-kpi-value ${dateValue ? 'date' : ''}`}>
          {value}
          {delta != null && (
            <span className={`mn-delta ${delta >= 0 ? 'up' : 'down'}`}>
              {delta >= 0 ? <ArrowUp size={11} /> : <ArrowDown size={11} />} {Math.abs(delta)}%
            </span>
          )}
        </div>
        <div className="mn-kpi-sub">{sub}</div>
      </div>
      {aside && <div style={{ color: '#475569', alignSelf: 'center' }}>{aside}</div>}
    </div>
  );
}

function IncidentMap({ incidents }) {
  const hostRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  useEffect(() => {
    if (!hostRef.current || mapRef.current) return undefined;
    // The wheel scrolls the page, not the map: this map sits in a scrolling
    // overview. The +/- buttons still zoom, and Cartographie is the full map.
    const map = L.map(hostRef.current, {
      zoomControl: true,
      attributionControl: true,
      zoomSnap: 0.25,
      scrollWheelZoom: false,
    });
    L.tileLayer(MAP_CONFIG.tileUrl, {
      attribution: MAP_CONFIG.tileAttribution,
      maxZoom: MAP_CONFIG.maxZoom,
    }).addTo(map);
    map.fitBounds(TUNISIA_BOUNDS, { padding: [4, 4] });
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
      map.fitBounds(TUNISIA_BOUNDS, { padding: [4, 4] });
    });
    observer.observe(hostRef.current);
    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    incidents.forEach((i) => {
      const marker = L.circleMarker([i.lat, i.lng], {
        radius: 6,
        color: '#FFFFFF',
        weight: 1.5,
        fillColor: classColor(i.classCode),
        fillOpacity: 0.95,
      });
      const where = [i.road, i.place].filter(Boolean).join(' · ');
      const origin = i.source === 'bilan' ? 'Bilan du Ministère (≈ 5 km)' : 'Inspection TariqMap (GPS)';
      const div = document.createElement('div');
      div.style.fontSize = '12px';
      [
        ['strong', `${typeLabel(i.classCode)}${i.classCode ? ` (${i.classCode})` : ''}`],
        ['div', where],
        ['div', `${formatDateFr(i.date, i.datePrecision)} · ${STATUS_DISPLAY[i.status]?.fr || ''}`],
        ['div', i.reported || ''],
        ['em', origin],
      ].forEach(([tag, text]) => {
        if (!text) return;
        const el = document.createElement(tag);
        el.textContent = text;
        el.style.display = 'block';
        div.appendChild(el);
      });
      marker.bindPopup(div);
      marker.addTo(layer);
    });
  }, [incidents]);

  return (
    <div className="mn-map">
      <div ref={hostRef} style={{ position: 'absolute', inset: 0 }} />
      <div className="mn-map-legend">
        {DAMAGE_FAMILIES.map((f) => (
          <div className="mn-legend-row" key={f.key}>
            <span className="mn-dot" style={{ background: f.color }} /> {f.fr}
          </div>
        ))}
      </div>
    </div>
  );
}

function Donut({ breakdown }) {
  const size = 170;
  const stroke = 34;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="mn-donut-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Répartition des types">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EEF2F8" strokeWidth={stroke} />
        {breakdown.rows
          .filter((row) => row.count > 0)
          .map((row) => {
            const len = (row.count / breakdown.total) * c;
            const el = (
              <circle
                key={row.key}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={row.color}
                strokeWidth={stroke}
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              >
                <title>{`${row.fr} : ${row.count}`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
        <text x="50%" y="47%" textAnchor="middle" fontSize="24" fontWeight="800" fill="#0F172A">
          {breakdown.total}
        </text>
        <text x="50%" y="60%" textAnchor="middle" fontSize="12" fill="#475569">
          incidents
        </text>
      </svg>
      <div className="mn-donut-legend">
        {breakdown.rows.map((row) => (
          <div className="mn-legend-row" key={row.key}>
            <span className="mn-legend-name">
              <span className="mn-dot" style={{ background: row.color }} /> {row.fr}
            </span>
            <strong>{row.percent}%</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function RegionBars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="mn-bars">
      {rows.length === 0 && <p className="mn-card-note">Aucun incident localisé.</p>}
      {rows.map((r) => (
        <div className="mn-bar-row" key={r.name}>
          <span>{r.name}</span>
          <div className="mn-bar-track">
            <div className="mn-bar-fill" style={{ width: `${(r.count / max) * 100}%` }} />
          </div>
          <strong>{r.count}</strong>
        </div>
      ))}
    </div>
  );
}

export function TableauDeBord({ observations = [], onOpenIncidents, onOpenReports, onOpenMap, onOpenObservation }) {
  const incidents = useMemo(() => buildIncidents(observations), [observations]);
  const kpis = useMemo(() => headlineKpis(incidents), [incidents]);
  const types = useMemo(() => damageBreakdown(incidents), [incidents]);
  const regions = useMemo(() => regionBreakdown(incidents), [incidents]);
  const latest = incidents.slice(0, 5);

  return (
    <div className="mn-dashboard">
      <div className="mn-main">
        <div className="mn-kpis">
          <Kpi
            tone="red"
            icon={<TriangleAlert size={20} />}
            label="Total des incidents"
            value={kpis.total}
            delta={kpis.delta}
            sub={kpis.delta != null ? 'par rapport à la période précédente' : `dont ${kpis.appCount} inspections TariqMap`}
          />
          <Kpi
            icon={<AlertTriangle size={20} />}
            label="Routes concernées"
            value={kpis.numberedRoads}
            sub="routes numérotées"
            aside={<AlertTriangle size={22} />}
          />
          <Kpi
            icon={<MapPin size={20} />}
            label="Pistes rurales concernées"
            value={kpis.ruralTracks}
            sub="pistes rurales"
            aside={<MapIcon size={22} />}
          />
          <Kpi
            icon={<Clock size={20} />}
            label="Dernier incident recensé"
            value={formatLongDateFr(kpis.lastDate)}
            dateValue
            sub={`Région de ${kpis.lastRegion}`}
          />
        </div>

        <div className="mn-row">
          <section className="mn-card">
            <div className="mn-table-head">
              <h3 className="mn-card-title">Carte des incidents</h3>
              <button type="button" className="mn-link" onClick={onOpenMap}>Cartographie →</button>
            </div>
            <IncidentMap incidents={incidents} />
          </section>

          <div className="mn-stack">
            <section className="mn-card">
              <h3 className="mn-card-title">Répartition des types de dégradations</h3>
              <Donut breakdown={types} />
            </section>
            <section className="mn-card">
              <h3 className="mn-card-title">Incidents par région</h3>
              <RegionBars rows={regions} />
            </section>
          </div>
        </div>

        <section className="mn-card">
          <div className="mn-table-head">
            <h3 className="mn-card-title">Derniers incidents</h3>
            <button type="button" className="mn-link" onClick={onOpenIncidents}>Voir tous les incidents →</button>
          </div>
          <div className="mn-table-wrap">
            <table className="mn-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Route / Piste</th>
                  <th>Localisation</th>
                  <th>Type de dégradation</th>
                  <th>Statut</th>
                  <th>Responsable</th>
                </tr>
              </thead>
              <tbody>
                {latest.map((i) => (
                  <tr
                    key={i.id}
                    style={{ cursor: i.observation ? 'pointer' : 'default' }}
                    onClick={() => i.observation && onOpenObservation?.(i.observation)}
                  >
                    <td>{formatDateFr(i.date, i.datePrecision)}</td>
                    <td>{i.road || 'Voirie communale'}</td>
                    <td>{[i.place, i.governorate].filter(Boolean).join(', ')}</td>
                    <td>
                      <span className="mn-dot" style={{ background: classColor(i.classCode), marginRight: 6 }} />
                      {familyForClass(i.classCode).fr}
                    </td>
                    <td>
                      <span className={`mn-status ${i.status}`}>{STATUS_DISPLAY[i.status]?.fr}</span>
                    </td>
                    <td>{i.responsible}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mn-card-note">
            Sources : {NATIONAL_REPORT.sourceFr} (points au centre de la localité citée, ≈ 5 km) ; inspections
            synchronisées depuis l’application TariqMap (position GPS du téléphone).
          </p>
        </section>
      </div>

      <AssistantPanel onOpenReports={onOpenReports} />
    </div>
  );
}

export default TableauDeBord;
