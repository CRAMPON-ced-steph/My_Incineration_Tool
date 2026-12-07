// Liaisons (gaines) regroupées par ligne de process, avec leur calcul.
// Partagé par la fenêtre Gaines (GainesDisplay) et le rapport global Bilan (GainesRapport).
import { buildProcessLines } from './DataFlowDisplay';
import { calculLien, estDepoussiere } from '../A_Transverse_fonction/gaine_fct';

const FOURS = ['RK+SCC', 'GF', 'FB'];

// Même règle que getLineName (DataFlowDisplay), avec le mot « Ligne » traduit
export const nomLigne = (ligne, idx, t) => {
  const four = ligne.find((n) => FOURS.includes(n.data?.label));
  return four?.data?.lineName || ligne[0]?.data?.lineName || `${t.ligne} ${idx + 1}`;
};

export const nomNoeud = (n) => {
  if (!n) return '?';
  return n.data?.title ? `${n.data.label} — ${n.data.title}` : n.data?.label;
};

// [{ idx, ligne, liaisons: [{ lien, source, cible, depoussiere, calcul }] }]
// `idx` = rang de la ligne parmi toutes les lignes du schéma (mêmes numéros que les autres fenêtres).
// Les lignes sans liaison (nœud isolé) sont ignorées.
export const liaisonsParLigne = (nodes = [], edges = []) => {
  const lignes = buildProcessLines(nodes, edges);
  return lignes
    .map((ligne, idx) => {
      const rang = new Map(ligne.map((n, k) => [n.id, k]));
      const liaisons = (edges || [])
        .filter((e) => rang.has(e.source) && rang.has(e.target))
        .sort((a, b) => rang.get(a.source) - rang.get(b.source) || rang.get(a.target) - rang.get(b.target))
        .map((lien) => ({
          lien,
          source: nodes.find((n) => n.id === lien.source),
          cible: nodes.find((n) => n.id === lien.target),
          depoussiere: estDepoussiere(lien.source, nodes, edges),
          calcul: calculLien(lien, nodes, edges),
        }));
      return { idx, ligne, liaisons };
    })
    .filter((l) => l.liaisons.length > 0);
};

// Somme des pertes de charge des gaines calculées d'une ligne [mmCE]
export const totalPerteDeCharge = (liaisons) =>
  liaisons.reduce((s, l) => s + (l.calcul.ok ? l.calcul.dP_mmCE : 0), 0);
