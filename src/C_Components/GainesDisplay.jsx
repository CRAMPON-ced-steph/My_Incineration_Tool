import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { fmt } from '../A_Transverse_fonction/formatNumber';
import { getLanguageCode } from '../F_Gestion_Langues/Fonction_Traduction';
import { LINE_COLORS } from './DataFlowDisplay';
import { getGainesT } from './Gaines_traduction';
import { liaisonsParLigne, nomLigne, nomNoeud, totalPerteDeCharge } from './gaines_lignes';
import { GAINE_DEFAUTS } from '../A_Transverse_fonction/gaine_fct';

// ─── Fenêtre « Gaines de fumées » (mode Bilan) ───────────────────────────────
// Un onglet par ligne de process (nom donné par 🏷 Line Name), une ligne de tableau par
// liaison du schéma. Les valeurs imposées sont stockées dans edge.data.gaine (enregistrées
// avec le projet) ; valeur vide = valeur par défaut (affichée en gris).
// Tous les sous-composants sont au niveau module (voir CLAUDE.md : perte de focus sinon).

const estImpose = (v) => v !== undefined && v !== null && v !== '';

// Champ numérique : texte libre pendant la saisie, validé à la sortie du champ ou sur Entrée.
// Vide = retour à la valeur par défaut (affichée en placeholder gris).
const ChampNombre = ({ valeur, defaut, onValider, entier = false, largeur = 62 }) => {
  const [texte, setTexte] = useState(estImpose(valeur) ? String(valeur) : '');
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    if (!focus) setTexte(estImpose(valeur) ? String(valeur) : '');
  }, [valeur, focus]);

  const valider = () => {
    setFocus(false);
    const s = texte.trim().replace(',', '.');
    if (s === '') { onValider(undefined); return; }
    let x = parseFloat(s);
    if (!Number.isFinite(x) || x < 0) { setTexte(estImpose(valeur) ? String(valeur) : ''); return; }
    if (entier) x = Math.round(x);
    onValider(x);
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      value={texte}
      placeholder={defaut}
      onFocus={() => setFocus(true)}
      onChange={(e) => setTexte(e.target.value)}
      onBlur={valider}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.target.blur();
        if (e.key === 'Escape') { setTexte(estImpose(valeur) ? String(valeur) : ''); e.target.blur(); }
      }}
      style={{
        ...styles.input, width: largeur,
        fontWeight: estImpose(valeur) ? 700 : 400,
        color: estImpose(valeur) ? '#111' : '#888',
      }}
    />
  );
};

const ChampChoix = ({ valeur, defaut, options, onValider }) => (
  <select
    value={estImpose(valeur) ? valeur : defaut}
    onChange={(e) => onValider(e.target.value)}
    style={{
      ...styles.select,
      fontWeight: estImpose(valeur) ? 700 : 400,
      color: estImpose(valeur) ? '#111' : '#888',
    }}
  >
    {options.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
  </select>
);

const CelluleResultat = ({ ok, valeur, decimales, gras }) => (
  <td style={{ ...styles.tdNum, fontWeight: gras ? 700 : 400 }}>{ok ? fmt(valeur, decimales) : '—'}</td>
);

const LigneGaine = ({ liaison, t, onModifier, onReinitialiser }) => {
  const { lien, source, cible, depoussiere, calcul } = liaison;
  const g = lien.data?.gaine || {};
  const ok = calcul.ok;
  const modeDN = g.modeDim === 'DN';
  const vDefaut = depoussiere ? GAINE_DEFAUTS.vCibleDepoussiere : GAINE_DEFAUTS.vCibleCharge;
  const maj = (champ) => (v) => onModifier(lien.id, champ, v);
  const aDesSaisies = Object.keys(g).length > 0;

  return (
    <tr>
      <td style={styles.tdLiaison}>
        <div style={{ fontWeight: 600 }}>{nomNoeud(source)} → {nomNoeud(cible)}</div>
        <div style={styles.sousTexte}>
          {depoussiere ? t.gazDepoussieres : t.gazCharges} · {lien.source} → {lien.target}
        </div>
      </td>
      <td style={styles.td}><ChampNombre valeur={g.L} defaut={String(GAINE_DEFAUTS.L)} onValider={maj('L')} largeur={52} /></td>
      <td style={styles.td}><ChampNombre valeur={g.nCoudes} defaut={String(GAINE_DEFAUTS.nCoudes)} onValider={maj('nCoudes')} entier largeur={44} /></td>
      <td style={styles.td}>
        <ChampChoix
          valeur={g.typeCoude}
          defaut={GAINE_DEFAUTS.typeCoude}
          options={[{ v: 'grandRayon', label: t.grandRayon }, { v: 'segments', label: t.segments }]}
          onValider={maj('typeCoude')}
        />
      </td>
      <td style={styles.td}><ChampNombre valeur={g.sigmaZeta} defaut={String(GAINE_DEFAUTS.sigmaZeta)} onValider={maj('sigmaZeta')} largeur={44} /></td>
      <td style={styles.td}>
        <ChampChoix
          valeur={g.modeDim}
          defaut={GAINE_DEFAUTS.modeDim}
          options={[{ v: 'vitesse', label: t.parVitesse }, { v: 'DN', label: t.parDN }]}
          onValider={maj('modeDim')}
        />
      </td>
      <td style={styles.td}>
        {modeDN ? (
          <ChampNombre
            key="DN"
            valeur={g.DN}
            defaut={ok ? fmt(calcul.D_mm, 0).replace(/\s/g, '') : ''}
            onValider={maj('DN')}
            largeur={62}
          />
        ) : (
          <ChampNombre key="v" valeur={g.vCible} defaut={String(vDefaut)} onValider={maj('vCible')} largeur={52} />
        )}
      </td>
      <td style={styles.td}>
        <ChampNombre
          valeur={g.q}
          defaut={ok ? fmt(calcul.parametres.defauts.q, 0).replace(/\s/g, '') : ''}
          onValider={maj('q')}
          largeur={56}
        />
      </td>
      <td style={styles.td}>
        <button
          onClick={() => onReinitialiser(lien.id)}
          disabled={!aDesSaisies}
          title={t.reinitialiserTitre}
          style={{ ...styles.btnReinit, opacity: aDesSaisies ? 1 : 0.35, cursor: aDesSaisies ? 'pointer' : 'default' }}
        >
          ↺
        </button>
      </td>
      <CelluleResultat ok={ok} valeur={calcul.Q_m3_h} decimales={0} />
      <CelluleResultat ok={ok} valeur={calcul.D_mm} decimales={0} gras />
      <CelluleResultat ok={ok} valeur={calcul.v} decimales={1} gras />
      <CelluleResultat ok={ok} valeur={calcul.dP_mmCE} decimales={1} gras />
      <CelluleResultat ok={ok} valeur={calcul.dT} decimales={1} />
      <CelluleResultat ok={ok} valeur={calcul.T_out} decimales={1} />
      <CelluleResultat ok={ok} valeur={calcul.P_out} decimales={1} />
      <td style={styles.tdAlerte}>
        {!ok && <span style={styles.alerteGrise}>{t.pasDeDonnees}</span>}
        {ok && calcul.alertes.map((a) => (
          <div key={a} style={styles.alerte}>⚠ {t[`alerte_${a}`]}</div>
        ))}
      </td>
    </tr>
  );
};

const TableauLigne = ({ liaisons, t, onModifier, onReinitialiser }) => (
  <table style={styles.table}>
    <thead>
      <tr>
        <th rowSpan={2} style={{ ...styles.th, textAlign: 'left', minWidth: 190 }}>{t.liaison}</th>
        <th colSpan={8} style={{ ...styles.thGroupe, background: '#eef5ea' }}>{t.donnees}</th>
        <th colSpan={8} style={{ ...styles.thGroupe, background: '#eaf0fb' }}>{t.resultats}</th>
      </tr>
      <tr>
        <th style={styles.th}>{t.longueur}</th>
        <th style={styles.th}>{t.coudes}</th>
        <th style={styles.th}>{t.typeCoude}</th>
        <th style={styles.th}>{t.zetaAutres}</th>
        <th style={styles.th}>{t.dimensionnement}</th>
        <th style={styles.th}>{t.vitesseCible} / {t.diametreImpose}</th>
        <th style={styles.th}>{t.pertes}</th>
        <th style={styles.th} />
        <th style={styles.th}>{t.debitReel}</th>
        <th style={styles.th}>{t.diametre}</th>
        <th style={styles.th}>{t.vitesse}</th>
        <th style={styles.th}>{t.dP}</th>
        <th style={styles.th}>{t.dT}</th>
        <th style={styles.th}>{t.tSortie}</th>
        <th style={styles.th}>{t.pSortie}</th>
        <th style={{ ...styles.th, minWidth: 170 }}>{t.alertes}</th>
      </tr>
    </thead>
    <tbody>
      {liaisons.map((l) => (
        <LigneGaine key={l.lien.id} liaison={l} t={t} onModifier={onModifier} onReinitialiser={onReinitialiser} />
      ))}
      <tr style={styles.ligneTotal}>
        <td style={styles.tdLiaison}>{t.total}</td>
        <td colSpan={11} style={styles.td} />
        <td style={styles.tdNum}>{fmt(totalPerteDeCharge(liaisons), 1)}</td>
        <td colSpan={4} style={styles.td} />
      </tr>
    </tbody>
  </table>
);

const GainesDisplay = ({ nodes, edges, setEdges, gainesActives, setGainesActives, onClose, currentLanguage }) => {
  const langue = getLanguageCode(currentLanguage);
  const t = useMemo(() => getGainesT(langue), [langue]);
  const lignes = useMemo(() => liaisonsParLigne(nodes, edges), [nodes, edges]);
  const [ongletActif, setOngletActif] = useState(0);
  const [modifie, setModifie] = useState(false);

  const onModifier = useCallback((edgeId, champ, valeur) => {
    setEdges((eds) => eds.map((e) => {
      if (e.id !== edgeId) return e;
      const gaine = { ...(e.data?.gaine || {}) };
      if (valeur === undefined || valeur === null || valeur === '') delete gaine[champ];
      else gaine[champ] = valeur;
      return { ...e, data: { ...(e.data || {}), gaine } };
    }));
    setModifie(true);
  }, [setEdges]);

  const onReinitialiser = useCallback((edgeId) => {
    setEdges((eds) => eds.map((e) => {
      if (e.id !== edgeId) return e;
      const data = { ...(e.data || {}) };
      delete data.gaine;
      return { ...e, data };
    }));
    setModifie(true);
  }, [setEdges]);

  const onBasculer = (e) => {
    setGainesActives(e.target.checked);
    setModifie(true);
  };

  const indice = Math.min(ongletActif, Math.max(lignes.length - 1, 0));
  const ligneAffichee = lignes[indice];

  return (
    <div style={styles.fenetre} dir={langue === 'ar' ? 'rtl' : 'ltr'}>
      <div style={styles.entete}>
        <h2 style={{ fontSize: '1.4rem', margin: 0 }}>{t.titre}</h2>
        <button onClick={onClose} style={styles.btnFermer}>{t.fermer}</button>
      </div>

      <label style={styles.interrupteur}>
        <input type="checkbox" checked={!!gainesActives} onChange={onBasculer} style={{ width: 16, height: 16 }} />
        <span>{t.activer}</span>
      </label>
      {!gainesActives && <div style={styles.bandeauInfo}>{t.etatInactif}</div>}
      {modifie && <div style={styles.bandeauAlerte}>{t.relancer}</div>}

      {lignes.length > 1 && (
        <div style={styles.onglets}>
          {lignes.map((l, i) => {
            const couleur = LINE_COLORS[l.idx % LINE_COLORS.length];
            const actif = indice === i;
            return (
              <button
                key={l.idx}
                onClick={() => setOngletActif(i)}
                style={{
                  ...styles.onglet,
                  borderBottom: actif ? `3px solid ${couleur}` : '3px solid transparent',
                  color: actif ? couleur : '#555',
                  fontWeight: actif ? 700 : 400,
                }}
              >
                {nomLigne(l.ligne, l.idx, t)}
              </button>
            );
          })}
        </div>
      )}
      {lignes.length === 1 && (
        <div style={styles.titreLigne}>{nomLigne(lignes[0].ligne, lignes[0].idx, t)}</div>
      )}

      <div style={styles.zoneTableau}>
        {ligneAffichee ? (
          <TableauLigne liaisons={ligneAffichee.liaisons} t={t} onModifier={onModifier} onReinitialiser={onReinitialiser} />
        ) : (
          <div style={{ padding: 20, color: '#888', fontStyle: 'italic' }}>{t.aucuneLiaison}</div>
        )}
      </div>

      <div style={styles.hypotheses}>
        <strong>{t.hypotheses}</strong> — {t.legende}
        <ul style={{ margin: '4px 0 0 0', paddingInlineStart: 18 }}>
          <li>{t.hyp1}</li>
          <li>{t.hyp2}</li>
          <li>{t.hyp3}</li>
          <li>{t.hyp4}</li>
          <li>{t.hyp5}</li>
        </ul>
      </div>
    </div>
  );
};

const styles = {
  fenetre: {
    position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
    width: '96vw', maxWidth: 1500, height: '88vh',
    backgroundColor: 'white', boxShadow: '0 5px 15px rgba(0,0,0,0.3)', borderRadius: 8,
    padding: 20, zIndex: 1000, display: 'flex', flexDirection: 'column', boxSizing: 'border-box',
  },
  entete: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  btnFermer: { padding: '8px 16px', background: '#f44336', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer' },
  interrupteur: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, color: '#1a3a6b', cursor: 'pointer', marginBottom: 6 },
  bandeauInfo: { fontSize: 12, color: '#555', background: '#f4f4f4', border: '1px solid #ddd', borderRadius: 4, padding: '5px 10px', marginBottom: 6 },
  bandeauAlerte: { fontSize: 12, color: '#8a5300', background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: 4, padding: '5px 10px', marginBottom: 6 },
  onglets: { display: 'flex', borderBottom: '2px solid #ddd', marginBottom: 10, flexWrap: 'wrap' },
  onglet: { padding: '8px 16px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 14 },
  titreLigne: { fontSize: 14, fontWeight: 700, color: '#1a3a6b', margin: '4px 0 8px 0' },
  zoneTableau: { flex: 1, overflow: 'auto', minHeight: 0 },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 12, backgroundColor: 'white' },
  th: { padding: '6px 6px', border: '1px solid #ddd', background: '#f4f4f4', fontSize: 11, fontWeight: 600, textAlign: 'center', position: 'sticky', top: 0 },
  thGroupe: { padding: '5px 6px', border: '1px solid #ddd', fontSize: 12, fontWeight: 700, textAlign: 'center' },
  td: { padding: '4px 5px', border: '1px solid #e2e2e2', textAlign: 'center', verticalAlign: 'middle' },
  tdLiaison: { padding: '5px 8px', border: '1px solid #e2e2e2', textAlign: 'start', verticalAlign: 'middle', whiteSpace: 'nowrap' },
  // direction ltr : nombres lisibles aussi en arabe (sinon « 1 100 » → « 100 1 », « -48 » → « 48- »)
  tdNum: { padding: '4px 8px', border: '1px solid #e2e2e2', textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', direction: 'ltr' },
  tdAlerte: { padding: '4px 8px', border: '1px solid #e2e2e2', fontSize: 11, textAlign: 'start' },
  sousTexte: { fontSize: 10, color: '#888', marginTop: 2 },
  input: { padding: '3px 5px', border: '1px solid #ccc', borderRadius: 3, fontSize: 12, textAlign: 'right', boxSizing: 'border-box', direction: 'ltr' },
  select: { padding: '3px 4px', border: '1px solid #ccc', borderRadius: 3, fontSize: 12 },
  btnReinit: { border: '1px solid #ccc', background: '#fff', borderRadius: 3, padding: '2px 7px', fontSize: 13 },
  alerte: { color: '#b45309' },
  alerteGrise: { color: '#999', fontStyle: 'italic' },
  ligneTotal: { background: '#eaf0fb', fontWeight: 700 },
  hypotheses: { fontSize: 11, color: '#555', borderTop: '1px solid #e5e5e5', paddingTop: 8, marginTop: 8 },
};

export default GainesDisplay;
