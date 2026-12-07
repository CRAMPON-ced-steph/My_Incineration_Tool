import React from 'react';
import { fmt } from '../A_Transverse_fonction/formatNumber';
import { getLanguageCode } from '../F_Gestion_Langues/Fonction_Traduction';
import { getGainesT } from '../C_Components/Gaines_traduction';
import { liaisonsParLigne, nomLigne, nomNoeud, totalPerteDeCharge } from '../C_Components/gaines_lignes';

// ─── Section « Gaines de fumées » du rapport global Bilan ────────────────────
// Affichée seulement quand les gaines sont prises en compte dans le bilan.
// Mêmes calculs que la fenêtre Gaines (gaines_lignes → gaine_fct).

const Valeur = ({ ok, v, d }) => <td style={s.tdNum}>{ok ? fmt(v, d) : '—'}</td>;

const TableauRapport = ({ liaisons, t }) => (
  <table style={s.table}>
    <thead>
      <tr>
        <th style={{ ...s.th, textAlign: 'left' }}>{t.liaison}</th>
        <th style={s.th}>{t.longueur}</th>
        <th style={s.th}>{t.coudes}</th>
        <th style={s.th}>{t.zeta}</th>
        <th style={s.th}>{t.debitReel}</th>
        <th style={s.th}>{t.diametre}</th>
        <th style={s.th}>{t.vitesse}</th>
        <th style={s.th}>{t.dP}</th>
        <th style={s.th}>{t.dT}</th>
        <th style={s.th}>{t.tSortie}</th>
        <th style={s.th}>{t.pSortie}</th>
      </tr>
    </thead>
    <tbody>
      {liaisons.map(({ lien, source, cible, calcul }, i) => {
        const ok = calcul.ok;
        const p = calcul.parametres;
        return (
          <React.Fragment key={lien.id}>
            <tr style={{ background: i % 2 ? '#fff' : '#f6f9fe' }}>
              <td style={s.tdLabel}>{nomNoeud(source)} → {nomNoeud(cible)}</td>
              <Valeur ok={ok} v={p?.L} d={1} />
              <td style={s.tdNum}>{ok ? `${p.nCoudes} (${p.typeCoude === 'segments' ? t.segments : t.grandRayon})` : '—'}</td>
              <Valeur ok={ok} v={calcul.zeta} d={2} />
              <Valeur ok={ok} v={calcul.Q_m3_h} d={0} />
              <Valeur ok={ok} v={calcul.D_mm} d={0} />
              <Valeur ok={ok} v={calcul.v} d={1} />
              <Valeur ok={ok} v={calcul.dP_mmCE} d={1} />
              <Valeur ok={ok} v={calcul.dT} d={1} />
              <Valeur ok={ok} v={calcul.T_out} d={1} />
              <Valeur ok={ok} v={calcul.P_out} d={1} />
            </tr>
            {(!ok || calcul.alertes.length > 0) && (
              <tr>
                <td colSpan={11} style={s.tdAlerte}>
                  {!ok ? t.pasDeDonnees : calcul.alertes.map((a) => `⚠ ${t[`alerte_${a}`]}`).join(' · ')}
                </td>
              </tr>
            )}
          </React.Fragment>
        );
      })}
      <tr style={s.total}>
        <td style={{ ...s.tdLabel, color: '#fff' }}>{t.total}</td>
        <td colSpan={6} />
        <td style={{ ...s.tdNum, color: '#fff' }}>{fmt(totalPerteDeCharge(liaisons), 1)}</td>
        <td colSpan={3} />
      </tr>
    </tbody>
  </table>
);

const GainesRapport = ({ nodes, edges, currentLanguage }) => {
  const t = getGainesT(getLanguageCode(currentLanguage));
  const lignes = liaisonsParLigne(nodes, edges);
  if (lignes.length === 0) return null;

  return (
    <div style={s.wrapper}>
      <div style={s.header}>
        <span style={{ fontSize: 20 }}>🔧</span>
        <span style={s.headerTitle}>{t.titre}</span>
      </div>
      <div style={s.body}>
        <div style={s.note}>{t.noteRapport}</div>
        {lignes.map((l) => (
          <div key={l.idx} style={{ marginBottom: 16 }}>
            {lignes.length > 1 && <h4 style={s.titreLigne}>{nomLigne(l.ligne, l.idx, t)}</h4>}
            <TableauRapport liaisons={l.liaisons} t={t} />
          </div>
        ))}
        <div style={s.hypotheses}>
          <strong>{t.hypotheses}</strong>
          <ul style={{ margin: '4px 0 0 0', paddingInlineStart: 18 }}>
            <li>{t.hyp1}</li>
            <li>{t.hyp2}</li>
            <li>{t.hyp3}</li>
            <li>{t.hyp4}</li>
            <li>{t.hyp5}</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

const s = {
  wrapper: { background: '#fff' },
  header: {
    display: 'flex', alignItems: 'center', gap: 10,
    background: 'linear-gradient(90deg, #1a3a6b 0%, #2c5aa0 100%)', color: '#fff', padding: '14px 20px',
  },
  headerTitle: { fontSize: 17, fontWeight: 'bold' },
  body: { border: '1px solid #c5d5ea', borderTop: 'none', padding: 20 },
  note: { fontSize: 12, color: '#555', marginBottom: 12 },
  titreLigne: { margin: '0 0 6px 0', fontSize: 14, color: '#1a3a6b' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 11 },
  th: { background: '#eaf0fb', padding: '7px 6px', border: '1px solid #c5d5ea', textAlign: 'right', fontWeight: 'bold', fontSize: 10.5 },
  tdLabel: { padding: '6px 8px', border: '1px solid #e8eef6', fontWeight: 500, color: '#1a3a6b' },
  tdNum: { padding: '6px 8px', border: '1px solid #e8eef6', textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' },
  tdAlerte: { padding: '3px 8px 6px 16px', border: '1px solid #e8eef6', fontSize: 10.5, color: '#b45309' },
  total: { background: '#1a3a6b', color: '#fff', fontWeight: 'bold' },
  hypotheses: { fontSize: 10.5, color: '#666', borderTop: '1px solid #e8eef6', paddingTop: 8 },
};

export default GainesRapport;
