import React from 'react';
import { fmt } from '../../../A_Transverse_fonction/formatNumber';

// Tableaux du nœud « 2f to 1f » (flux 1 | flux 2 | sortie), partagés par la page du nœud
// et son rapport. `melange` = { flux: [résumé | null, résumé | null], sortie, noms: [..] }
// (voir SEP2F1F_calculs.melangerFlux). `st` = styles { table, th, td, tdLabel, tdSortie }.

const val = (f, lire, dec) => (f ? fmt(lire(f), dec) : '—');

const LIGNES = [
  { cle: 'temperature', lire: (f) => f.T, dec: 1 },
  { cle: 'pression', lire: (f) => f.P, dec: 0 },
  { cle: 'debitMasse', lire: (f) => f.m_humide, dec: 0 },
  { cle: 'debitHumide', lire: (f) => f.nm3.wet, dec: 0 },
  { cle: 'debitSec', lire: (f) => f.nm3.dry, dec: 0 },
  { cle: 'o2Sec', lire: (f) => f.O2_sec_pct, dec: 2 },
  { cle: 'h2oVol', lire: (f) => f.H2O_vol_pct, dec: 2 },
  { cle: 'masseDechet', lire: (f) => f.masse, dec: 0 },
];

const GAZ = ['CO2', 'H2O', 'O2', 'N2'];

const EnTete = ({ t, st, premiere }) => (
  <thead>
    <tr>
      <th style={{ ...st.th, textAlign: 'left' }}>{premiere}</th>
      <th style={st.th}>{t('flux1')}</th>
      <th style={st.th}>{t('flux2')}</th>
      <th style={st.th}>{t('sortie')}</th>
    </tr>
  </thead>
);

export const TableauFlux = ({ melange, t, st }) => {
  const [f1, f2] = melange.flux;
  const s = melange.sortie;
  const noms = melange.noms || [];
  return (
    <table style={st.table}>
      <EnTete t={t} st={st} premiere={t('grandeur')} />
      <tbody>
        <tr>
          <td style={st.tdLabel}>{t('provenance')}</td>
          <td style={st.td}>{noms[0] || t('nonRelie')}</td>
          <td style={st.td}>{noms[1] || t('nonRelie')}</td>
          <td style={st.tdSortie}>—</td>
        </tr>
        {LIGNES.map(({ cle, lire, dec }) => (
          <tr key={cle}>
            <td style={st.tdLabel}>{t(cle)}</td>
            <td style={st.td}>{val(f1, lire, dec)}</td>
            <td style={st.td}>{val(f2, lire, dec)}</td>
            <td style={st.tdSortie}>{val(s, lire, dec)}</td>
          </tr>
        ))}
        <tr>
          <td colSpan={4} style={{ ...st.tdLabel, fontWeight: 'bold', fontStyle: 'normal' }}>{t('composition')}</td>
        </tr>
        {GAZ.map((g) => (
          <tr key={g}>
            <td style={st.tdLabel}>{g}</td>
            <td style={st.td}>{val(f1, (f) => f.gaz[g], 0)}</td>
            <td style={st.td}>{val(f2, (f) => f.gaz[g], 0)}</td>
            <td style={st.tdSortie}>{val(s, (f) => f.gaz[g], 0)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

export const TableauPolluants = ({ melange, t, st }) => {
  const [f1, f2] = melange.flux;
  const s = melange.sortie;
  const cles = [...new Set([f1, f2, s].flatMap((f) => Object.keys(f?.polluants || {})))];
  if (cles.length === 0) return <p style={{ fontStyle: 'italic', color: '#666' }}>{t('aucunPolluant')}</p>;
  const lire = (f, k) => (f ? fmt(f.polluants?.[k] ?? 0, 4) : '—');
  return (
    <table style={st.table}>
      <EnTete t={t} st={st} premiere={t('polluants')} />
      <tbody>
        {cles.map((k) => (
          <tr key={k}>
            <td style={st.tdLabel}>{k}</td>
            <td style={st.td}>{lire(f1, k)}</td>
            <td style={st.td}>{lire(f2, k)}</td>
            <td style={st.tdSortie}>{lire(s, k)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

export const Hypotheses = ({ melange, t, st }) => (
  <ul style={st.liste}>
    <li>{t('hypT')}</li>
    <li>{t('hypP')}</li>
    {melange.ligneRegistre && (
      <li style={{ fontWeight: 'bold' }}>
        {t('ecartP', { ligne: melange.ligneRegistre, dp: fmt(melange.ecartP, 0) })}
      </li>
    )}
    <li>{t('hypO2')}</li>
    <li>{t('hypSommes')}</li>
  </ul>
);
