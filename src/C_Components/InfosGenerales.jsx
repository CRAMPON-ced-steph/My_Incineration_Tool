/* global __APP_BUILD__ */
// Fenêtre « Informations générales » (menu du canevas) : type d'outil, date et version
// de la version en ligne, auteur, puis formules et sources de chaque nœud du mode Bilan.
// Contenu : InfosGenerales_contenu.js ; libellés : InfosGenerales_traduction.js.
import React, { useEffect, useMemo, useState } from 'react';
import { getLanguageCode } from '../F_Gestion_Langues/Fonction_Traduction';
import { getSidebarTranslations } from './SidebarV1_traduction';
import { traductionsInfos } from './InfosGenerales_traduction';
import { GROUPES, SECTIONS, REFERENCES } from './InfosGenerales_contenu';

// Auteur affiché dans la fenêtre, avec son titre au moment de la conception
// (titre figé volontairement : ne pas le mettre à jour en cas d'évolution, décision de Cédric du 11/12/2026)
export const AUTEUR = 'Cédric Crampon';
export const TITRE_AUTEUR = 'Biosolids Thermal Technologies Direction Leader (2026)'; // daté : titre au moment de la conception

// Date et commit de la version, injectés au build par vite.config.js (absents avec un autre serveur de test)
const BUILD = typeof __APP_BUILD__ !== 'undefined' ? __APP_BUILD__ : null;

// Texte bilingue { fr, en } → texte de la langue (anglais hors français)
const texte = (v, lang) => (v && typeof v === 'object' ? (lang === 'fr' ? v.fr : v.en) : v);

const dateVersion = (iso, lang) => {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return null;
  try {
    return d.toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' }); // « 11 décembre 2026 » : sans ambiguïté jour / mois
  } catch {
    return d.toISOString().slice(0, 10);
  }
};

// ─── Sous-composants (niveau module) ──────────────────────────────────────────

const LigneInfo = ({ label, valeur }) => (
  <tr>
    <th style={styles.infoLabel}>{label}</th>
    <td style={styles.infoValeur}>{valeur}</td>
  </tr>
);

const TableSection = ({ section, lang, t }) => (
  <div>
    <h3 style={styles.titreSection} dir="auto">{texte(section.nom, lang)}</h3>
    {section.note && <div style={styles.note} dir="auto">{texte(section.note, lang)}</div>}
    <table style={styles.table}>
      <thead>
        <tr>
          <th style={{ ...styles.th, width: '22%' }}>{t.grandeur}</th>
          <th style={{ ...styles.th, width: '50%' }}>{t.formule}</th>
          <th style={{ ...styles.th, width: '28%' }}>{t.source}</th>
        </tr>
      </thead>
      <tbody>
        {section.lignes.map((ligne, i) => (
          <tr key={i} style={i % 2 ? styles.ligneImpaire : undefined}>
            <td style={styles.tdGrandeur} dir="auto">{texte(ligne.g, lang)}</td>
            <td style={styles.tdFormule} dir="ltr">{texte(ligne.f, lang)}</td>
            <td style={styles.tdSource} dir="auto">{texte(ligne.s, lang)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const ListeReferences = ({ titre, lang }) => (
  <div>
    <h3 style={styles.titreSection}>{titre}</h3>
    <ol style={styles.references} dir="auto">
      {REFERENCES.map((r, i) => <li key={i} style={styles.reference}>{texte(r, lang)}</li>)}
    </ol>
  </div>
);

const BoutonNoeud = ({ actif, onClick, children }) => (
  <button
    type="button"
    dir="auto"
    onClick={onClick}
    style={{ ...styles.boutonNoeud, ...(actif ? styles.boutonNoeudActif : null) }}
  >
    {children}
  </button>
);

// ─── Fenêtre ──────────────────────────────────────────────────────────────────

const InfosGenerales = ({ onClose, currentLanguage = 'fr' }) => {
  const lang = getLanguageCode(currentLanguage);
  const t = traductionsInfos[lang] || traductionsInfos.en;
  const sidebar = getSidebarTranslations(lang) || {};
  const [choix, setChoix] = useState('COMMUNS');

  // Échap ferme la fenêtre
  useEffect(() => {
    const touche = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [onClose]);

  const titreGroupe = (g) => t[g.cleTitre] || sidebar[g.id] || g.id;

  const groupes = useMemo(() => GROUPES.map((g) => ({
    ...g,
    sections: SECTIONS.filter((s) => s.groupe === g.id),
  })), []);

  const section = SECTIONS.find((s) => s.id === choix);
  const date = dateVersion(BUILD?.date, lang);

  return (
    <div style={styles.fenetre} dir={lang === 'ar' ? 'rtl' : 'ltr'} role="dialog" aria-label={t.titre}>
      <div style={styles.entete}>
        <h2 style={styles.titre}>{t.titre}</h2>
        <button type="button" onClick={onClose} style={styles.btnFermer}>{t.fermer}</button>
      </div>

      <table style={styles.tableInfos}>
        <tbody>
          <LigneInfo label={t.typeOutil} valeur={t.typeOutilValeur} />
          <LigneInfo label={t.date} valeur={date || t.nonDisponible} />
          <LigneInfo label={t.auteur} valeur={<>{AUTEUR}, <span dir="ltr" style={styles.titreAuteur}>{TITRE_AUTEUR}</span></>} />
          <LigneInfo label={t.version} valeur={<span dir="ltr">{BUILD?.commit || t.nonDisponible}</span>} />
        </tbody>
      </table>

      <div style={styles.sousTitre}>
        {t.sourcesTitre}
        {t.noteLangue && <span style={styles.noteLangue}> — {t.noteLangue}</span>}
      </div>
      <p style={styles.introSources}>{t.introSources}</p>

      <div style={styles.corps}>
        <nav style={styles.navigation}>
          {groupes.map((g) => (
            <div key={g.id} style={styles.groupe}>
              {g.id === 'references' ? (
                <BoutonNoeud actif={choix === 'REFERENCES'} onClick={() => setChoix('REFERENCES')}>
                  {titreGroupe(g)}
                </BoutonNoeud>
              ) : (
                <>
                  <div style={styles.titreGroupe}>{titreGroupe(g)}</div>
                  {g.sections.map((s) => (
                    <BoutonNoeud key={s.id} actif={choix === s.id} onClick={() => setChoix(s.id)}>
                      {texte(s.nom, lang)}
                    </BoutonNoeud>
                  ))}
                </>
              )}
            </div>
          ))}
        </nav>

        <div style={styles.contenu}>
          {choix === 'REFERENCES'
            ? <ListeReferences titre={titreGroupe(GROUPES.find((g) => g.id === 'references'))} lang={lang} />
            : section && <TableSection section={section} lang={lang} t={t} />}
        </div>
      </div>
    </div>
  );
};

const styles = {
  fenetre: {
    // sous la bannière bleue (60 px) et le bouton ☰ du menu
    position: 'fixed', top: 78, left: '50%', transform: 'translateX(-50%)',
    width: '96vw', maxWidth: 1400, height: 'calc(100vh - 96px)',
    backgroundColor: 'white', boxShadow: '0 5px 15px rgba(0,0,0,0.3)', borderRadius: 8,
    padding: 20, zIndex: 1000, display: 'flex', flexDirection: 'column', boxSizing: 'border-box',
    fontFamily: 'sans-serif', color: '#1f2937',
  },
  entete: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12 },
  titre: { margin: 0, fontSize: 20, color: '#1a3a6b' },
  btnFermer: { padding: '8px 16px', background: '#f44336', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer' },
  tableInfos: { borderCollapse: 'collapse', width: '100%', fontSize: 13, marginBottom: 12 },
  infoLabel: { textAlign: 'start', verticalAlign: 'top', padding: '5px 0', paddingInlineEnd: 12, whiteSpace: 'nowrap', color: '#555', fontWeight: 600, width: 1 },
  infoValeur: { padding: '5px 0', verticalAlign: 'top' },
  titreAuteur: { color: '#555' },
  sousTitre: { fontSize: 15, fontWeight: 700, color: '#1a3a6b', borderTop: '1px solid #e5e7eb', paddingTop: 10, marginBottom: 8 },
  noteLangue: { fontSize: 12, fontWeight: 400, color: '#6b7280', fontStyle: 'italic' },
  introSources: { margin: '0 0 10px', fontSize: 13, color: '#374151', lineHeight: 1.45 },
  corps: { flex: 1, minHeight: 0, display: 'flex', gap: 16 },
  navigation: { flex: '0 0 250px', overflowY: 'auto', borderInlineEnd: '1px solid #e5e7eb', paddingInlineEnd: 8 },
  groupe: { marginBottom: 10 },
  titreGroupe: { fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#6b7280', margin: '4px 0 2px', letterSpacing: 0.3 },
  boutonNoeud: {
    display: 'block', width: '100%', textAlign: 'start', padding: '5px 8px', margin: '1px 0',
    border: 'none', borderRadius: 4, background: 'none', cursor: 'pointer', fontSize: 13, color: '#1f2937',
  },
  boutonNoeudActif: { background: '#e8eefb', color: '#1a3a6b', fontWeight: 700 },
  contenu: { flex: 1, minWidth: 0, overflowY: 'auto' },
  titreSection: { margin: '0 0 6px', fontSize: 16, color: '#1a3a6b' },
  note: { fontSize: 12, color: '#555', background: '#f4f4f4', border: '1px solid #ddd', borderRadius: 4, padding: '5px 10px', marginBottom: 8 },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  th: { padding: '6px 8px', border: '1px solid #ddd', background: '#f4f4f4', fontSize: 12, fontWeight: 600, textAlign: 'start', position: 'sticky', top: 0 },
  ligneImpaire: { background: '#fafafa' },
  tdGrandeur: { padding: '6px 8px', border: '1px solid #e2e2e2', verticalAlign: 'top', fontWeight: 600 },
  tdFormule: { padding: '6px 8px', border: '1px solid #e2e2e2', verticalAlign: 'top', textAlign: 'left', lineHeight: 1.45 },
  tdSource: { padding: '6px 8px', border: '1px solid #e2e2e2', verticalAlign: 'top', color: '#374151' },
  references: { margin: 0, paddingInlineStart: 22, fontSize: 13, lineHeight: 1.5 },
  reference: { marginBottom: 6 },
};

export default InfosGenerales;
