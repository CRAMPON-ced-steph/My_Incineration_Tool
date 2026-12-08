import React, { useMemo } from 'react';
import { getLanguageCode } from '../../../F_Gestion_Langues/Fonction_Traduction';
import { useEnvoiAuto } from '../../../C_Components/envoiAuto';
import { makeT } from './SEP2F1F_traduction';
import { liensEntrants, ligneAmont, melangerFlux } from './SEP2F1F_calculs';
import { TableauFlux, TableauPolluants, Hypotheses } from './SEP2F1F_tableaux';

// ─── Nœud « 2f to 1f » (mode Bilan) : réunion des fumées de deux lignes ──────
// Pas de saisie : les deux flux sont lus dans nodeData.entrees (sorties reçues des deux
// lignes, voir C_Components/entreeNoeud.js), le mélange est calculé par melangerFlux.

const nomSource = (id, allNodes, edges) => {
  if (!id) return null;
  const n = allNodes.find((x) => x.id === id);
  const equipement = n ? `${n.data?.label} (${id})` : id;
  const ligne = ligneAmont(id, allNodes, edges);
  return ligne ? `${ligne} — ${equipement}` : equipement;
};

const SEP2F1FMainPage = ({ nodeData, onSendData, onGoBack, currentLanguage = 'fr', nodeId, allNodes = [], edges = [] }) => {
  const t = useMemo(() => makeT(getLanguageCode(currentLanguage)), [currentLanguage]);

  const entrees = nodeData?.entrees || {};
  const { slots, enTrop } = useMemo(() => liensEntrants(nodeId, edges), [nodeId, edges]);
  const sources = slots.map((lien) => lien?.source ?? null);
  const r1 = sources[0] ? entrees[sources[0]] || null : null;
  const r2 = sources[1] ? entrees[sources[1]] || null : null;

  const calcul = useMemo(() => melangerFlux(r1, r2), [r1, r2]);
  const noms = sources.map((id) => nomSource(id, allNodes, edges));
  const melange = calcul
    ? { flux: calcul.flux, sortie: calcul.sortie, ecartP: calcul.ecartP, ligneRegistre: calcul.ligneRegistre, noms }
    : null;

  const avertissements = [];
  if (!sources[0] || !sources[1]) avertissements.push(t('warnRelier'));
  [r1, r2].forEach((r, i) => {
    if (sources[i] && !r) avertissements.push(t('warnNonRecu', { flux: t(i === 0 ? 'flux1' : 'flux2'), source: noms[i] }));
  });
  if (calcul && (!r1 || !r2)) avertissements.push(t('warnUnSeul'));
  if (enTrop > 0) avertissements.push(t('warnTrop'));

  // Envoi (« Retour au schéma » et Calc. All) : rien n'est envoyé tant qu'aucun flux n'est reçu
  const sendAllData = () => {
    if (!calcul || typeof onSendData !== 'function') return;
    onSendData({ result: { ...calcul.result, melange2f1f: melange } });
  };

  const handleBackToFlow = () => {
    sendAllData();
    if (typeof onGoBack === 'function') onGoBack(null);
  };

  // Calc. All du mode Bilan : envoi déclenché sans ouvrir le nœud (C_Components/envoiAuto.js)
  useEnvoiAuto(sendAllData);

  return (
    <div className="cadre_pour_onglet_principal">
      <div style={styles.entete}>
        <h1>{t('titre')}</h1>
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={handleBackToFlow} style={{ ...styles.bouton, background: '#4a90e2' }}>{t('retour')}</button>
          <button onClick={sendAllData} disabled={!calcul} style={{ ...styles.bouton, background: calcul ? '#28a745' : '#9e9e9e' }}>
            {t('envoyer')}
          </button>
        </div>
      </div>

      {avertissements.length > 0 && (
        <div style={styles.avertissement}>
          {avertissements.map((a) => <div key={a}>⚠ {a}</div>)}
        </div>
      )}

      {melange && (
        <div style={styles.contenu}>
          <h3 style={styles.titreSection}>{t('fluxEntrants')}</h3>
          <TableauFlux melange={melange} t={t} st={styles} />

          <h3 style={styles.titreSection}>{t('polluants')}</h3>
          <TableauPolluants melange={melange} t={t} st={styles} />

          <h3 style={styles.titreSection}>{t('hypotheses')}</h3>
          <Hypotheses melange={melange} t={t} st={styles} />
        </div>
      )}
    </div>
  );
};

const styles = {
  entete: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  bouton: { padding: '8px 16px', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer', fontWeight: 'bold' },
  avertissement: { background: '#fff8e1', border: '1px solid #ffb300', borderRadius: 6, padding: '10px 14px', marginBottom: 16, color: '#7a5200', display: 'flex', flexDirection: 'column', gap: 4 },
  contenu: { padding: 20, background: '#f9f9f9', borderRadius: 8 },
  titreSection: { color: '#1a3a6b', margin: '18px 0 8px 0' },
  table: { width: '100%', maxWidth: 900, borderCollapse: 'collapse', fontSize: 13, background: '#fff' },
  th: { background: '#eaf0fb', border: '1px solid #c5d5ea', padding: '6px 8px', textAlign: 'center', color: '#1a3a6b' },
  td: { border: '1px solid #dde6f0', padding: '5px 8px', textAlign: 'right', direction: 'ltr' },
  tdSortie: { border: '1px solid #dde6f0', padding: '5px 8px', textAlign: 'right', direction: 'ltr', fontWeight: 'bold', background: '#f0f7ff' },
  tdLabel: { border: '1px solid #dde6f0', padding: '5px 8px', textAlign: 'left', color: '#333' },
  liste: { margin: 0, paddingLeft: 20, lineHeight: 1.6, color: '#333' },
};

export default SEP2F1FMainPage;
