import React from 'react';
import { getLanguageCode } from '../../../F_Gestion_Langues/Fonction_Traduction';
import { makeT } from './SEP2F1F_traduction';
import { TableauFlux, TableauPolluants, Hypotheses } from './SEP2F1F_tableaux';

// Rapport du nœud « 2f to 1f » (rapport global Bilan). Lit innerData.melange2f1f,
// écrit par SEP2F1FMainPage à l'envoi. Pas d'OPEX (le nœud ne consomme rien).
const SEP2F1F_Report = ({ innerData = {}, currentLanguage = 'fr' }) => {
  const t = makeT(getLanguageCode(currentLanguage));
  const melange = innerData.melange2f1f;

  return (
    <div style={styles.container}>
      <h1 style={styles.mainTitle}>{t('titre')}</h1>
      {melange ? (
        <>
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>1. {t('fluxEntrants')}</h2>
            <div style={styles.subSection}><TableauFlux melange={melange} t={t} st={styles} /></div>
          </div>
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>2. {t('polluants')}</h2>
            <div style={styles.subSection}><TableauPolluants melange={melange} t={t} st={styles} /></div>
          </div>
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>3. {t('hypotheses')}</h2>
            <div style={styles.subSection}><Hypotheses melange={melange} t={t} st={styles} /></div>
          </div>
        </>
      ) : (
        <p>{t('warnRelier')}</p>
      )}
      <div style={styles.footer}>{t('autoReport')} — {new Date().toLocaleDateString()}</div>
    </div>
  );
};

const styles = {
  container: { fontFamily: 'Arial, sans-serif', fontSize: 13, color: '#222', maxWidth: 1100, margin: '0 auto', padding: '20px 24px', backgroundColor: '#fff' },
  mainTitle: { fontSize: 20, fontWeight: 'bold', color: '#1a3a6b', borderBottom: '3px solid #4a90e2', paddingBottom: 8, marginBottom: 24 },
  section: { marginBottom: 28, border: '1px solid #d0daea', borderRadius: 6, overflow: 'hidden' },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#fff', background: '#4a90e2', margin: 0, padding: '8px 14px' },
  subSection: { padding: '10px 14px' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 11, marginBottom: 8 },
  th: { background: '#eaf0fb', border: '1px solid #c5d5ea', padding: '4px 6px', textAlign: 'center', fontWeight: 'bold', color: '#1a3a6b' },
  td: { border: '1px solid #dde6f0', padding: '3px 6px', textAlign: 'center', color: '#222', direction: 'ltr' },
  tdSortie: { border: '1px solid #dde6f0', padding: '3px 6px', textAlign: 'center', color: '#1a3a6b', fontWeight: 'bold', background: '#f0f7ff', direction: 'ltr' },
  tdLabel: { border: '1px solid #dde6f0', padding: '3px 8px', textAlign: 'left', color: '#333', fontStyle: 'italic' },
  liste: { margin: 0, paddingLeft: 20, lineHeight: 1.6, color: '#333' },
  footer: { marginTop: 24, textAlign: 'right', fontSize: 11, color: '#999', borderTop: '1px solid #eee', paddingTop: 8 },
};

export default SEP2F1F_Report;
