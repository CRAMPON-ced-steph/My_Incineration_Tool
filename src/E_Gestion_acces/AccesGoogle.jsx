// Écran d'accès du mode Apps Script : chargement, demande en attente, refusée, compte inconnu
// (bouton de demande d'accès), compte non identifié, erreur, aucun mode autorisé.
// La logique (appels au script) est dans App.jsx ; ce composant ne fait qu'afficher.
import React from 'react';
import { texteAcces } from './AccesGoogle_traduction';

const styles = {
  page: { display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', fontFamily: 'sans-serif' },
  carte: {
    maxWidth: 460, width: '90%', padding: 24, border: '1px solid #ddd', borderRadius: 8,
    boxShadow: '0 2px 8px rgba(0,0,0,0.08)', background: 'white', color: '#1f2937',
  },
  titre: { margin: '0 0 12px', fontSize: 20, color: '#1a3a6b' },
  compte: { fontSize: 13, color: '#555', marginBottom: 12 },
  texte: { fontSize: 14, lineHeight: 1.5, margin: '0 0 12px' },
  attente: { color: '#b45309' },
  refus: { color: '#b91c1c' },
  bouton: {
    width: '100%', padding: '10px 16px', background: '#1a3a6b', color: 'white', border: 'none',
    borderRadius: 4, cursor: 'pointer', fontSize: 14,
  },
  message: { marginTop: 12, fontSize: 13, color: '#166534' },
  chargement: { fontSize: 16, color: '#666' },
};

const AccesGoogle = ({ lang = 'fr', etat, email = '', envoi = false, message = '', onDemander, onReessayer }) => {
  const t = (cle, vars) => texteAcces(lang, cle, vars);

  if (etat === 'CHARGEMENT') {
    return <div style={styles.page}><div style={styles.chargement}>{t('verification')}</div></div>;
  }

  let contenu;
  if (etat === 'PENDING') {
    contenu = <p style={{ ...styles.texte, ...styles.attente }}>{t('attente', { email })}</p>;
  } else if (etat === 'REJECTED') {
    contenu = <p style={{ ...styles.texte, ...styles.refus }}>{t('refuse')}</p>;
  } else if (etat === 'NOT_FOUND') {
    contenu = (
      <>
        <p style={styles.texte}>{t('inconnu', { email })}</p>
        <button type="button" style={styles.bouton} onClick={onDemander} disabled={envoi}>
          {envoi ? t('envoi') : t('demander')}
        </button>
      </>
    );
  } else if (etat === 'UNAUTHENTICATED') {
    contenu = <p style={{ ...styles.texte, ...styles.refus }}>{t('nonIdentifie')}</p>;
  } else if (etat === 'AUCUN_MODE') {
    contenu = <p style={{ ...styles.texte, ...styles.refus }}>{t('aucunMode')}</p>;
  } else {
    // ERROR ou statut inattendu
    contenu = (
      <>
        <p style={{ ...styles.texte, ...styles.refus }}>{t('erreur')}</p>
        <button type="button" style={styles.bouton} onClick={onReessayer}>{t('reessayer')}</button>
      </>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.carte} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <h2 style={styles.titre}>{t('titre')}</h2>
        {email && etat !== 'UNAUTHENTICATED' && (
          <div style={styles.compte}>{t('compte', { email })}</div>
        )}
        {contenu}
        {message && <p style={styles.message}>{message}</p>}
      </div>
    </div>
  );
};

export default AccesGoogle;
