import React from 'react';
import { getLanguageCode } from '../F_Gestion_Langues/Fonction_Traduction';
import { autoSizeTranslations } from './AutoSize_traduction';

// Bandeau « Auto size » commun au saturateur et à la tour de lavage (même bouton que l'onglet Voûte du FB).
// `valeur` : taille trouvée ; `alerte` : clé de message (horsGamme, sousGamme) ou vide ; `max` : plus grand
// diamètre standard [m].
const AutoSize = ({ actif, onToggle, valeur, alerte, max, currentLanguage = 'fr' }) => {
  const langue = getLanguageCode(currentLanguage);
  const t = (cle) => autoSizeTranslations[langue]?.[cle] || autoSizeTranslations.fr[cle];
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={actif}
          style={{
            padding: '5px 14px', borderRadius: 20, border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer',
            background: actif ? '#10b981' : '#e5e7eb', color: actif ? 'white' : '#374151',
          }}
        >
          {actif ? '✓ Auto size' : 'Auto size'}
        </button>
        {actif && valeur && (
          <span style={{ fontSize: 12, fontWeight: 600, color: alerte ? '#dc2626' : '#059669' }}>
            → <bdi dir="ltr">{valeur}</bdi>
            {alerte && ` ⚠ ${t(alerte).replace('{max}', max)}`}
          </span>
        )}
      </div>
      {actif && <div style={{ fontSize: 12, color: '#6b7280', marginTop: 6 }}>{t('aide')}</div>}
    </div>
  );
};

export default AutoSize;
