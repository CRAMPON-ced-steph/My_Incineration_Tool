import { sansClesOpex } from '../G_Graphiques/Dashboard/opexTableau';
import { appliquerGaine } from '../A_Transverse_fonction/gaine_fct';

// ─── Entrée d'un nœud du schéma (sortie reçue de son voisin amont) ───────────
//
// Quand un nœud envoie ses résultats (« Retour au schéma »), Main_FLOW range sa SORTIE dans
// son propre data.result (lue par les rapports). Sans autre mémoire, le nœud relirait à la
// réouverture sa propre sortie comme entrée (T_OUT, FG_OUT_kg_h, P_OUT, polluants… en Bilan ;
// dataFlow en Retro) : refroidissement, perte de charge ou captation appliqués deux fois.
//
// On garde donc, pour chaque nœud, la dernière sortie reçue de chaque voisin amont dans
// data.entrees[<id du voisin>] ; à l'ouverture, cette entrée est superposée au résultat du
// nœud (comme lors du premier envoi du voisin amont). Sens du calcul : en Bilan l'amont est
// la source des liens, en Retro la cible (le calcul remonte de la cheminée vers le four).

// Valeur vide : ne remplace pas une valeur existante (même règle que l'envoi aval)
export const estVide = (v) =>
  v === null || v === undefined ||
  (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0) ||
  (Array.isArray(v) && v.length === 0);

// Voisins dont la sortie alimente le nœud `id`, dans le sens du calcul
export const voisinsAmont = (id, edges = [], mode = 'Bilan') => (mode === 'Bilan'
  ? edges.filter((e) => e.target === id).map((e) => e.source)
  : edges.filter((e) => e.source === id).map((e) => e.target));

// Mémorise la sortie `resultat` reçue du voisin `source`
export const ajouterEntree = (data = {}, source, resultat) => ({
  ...data,
  entrees: { ...(data.entrees || {}), [source]: resultat },
});

// Voisin qui reçoit l'envoi du nœud `emetteurId` : le premier voisin aval (sens du calcul)
const voisinReceveur = (nodes, edges, mode, emetteurId) => nodes.find((node) => (mode === 'Bilan'
  ? edges.some((e) => e.source === emetteurId && e.target === node.id)
  : edges.some((e) => e.target === emetteurId && e.source === node.id)));

// Sortie à transmettre par `emetteurId` vers `cibleId`, corrigée par la gaine du lien si demandé
const sortieCorrigee = (sortie, emetteurId, cibleId, nodes, edges, gainesActives) => {
  if (!gainesActives) return sortie;
  const lien = edges.find((e) => e.source === emetteurId && e.target === cibleId);
  return appliquerGaine(sortie, lien, nodes, edges);
};

// Mode Bilan : dernière sortie envoyée par le nœud `source`, pour un voisin relié APRÈS cet
// envoi (il n'a donc rien reçu). Mêmes règles que l'envoi : premier voisin aval, gaine du lien.
// Projets enregistrés avant `sortieBilan` : data.result d'un nœud sans amont (four) est sa sortie.
const sortieNonRecue = (source, id, edges, { nodes, gainesActives }) => {
  const data = nodes?.find((n) => n.id === source)?.data;
  if (!data || voisinReceveur(nodes, edges, 'Bilan', source)?.id !== id) return null;
  const sansAmont = voisinsAmont(source, edges, 'Bilan').length === 0;
  const sortie = data.sortieBilan
    || (sansAmont && Number.isFinite(data.result?.T_OUT) ? sansClesOpex(data.result) : null);
  return sortie && sortieCorrigee(sortie, source, id, nodes, edges, gainesActives);
};

// Données passées au composant d'un nœud : résultat du nœud + entrée reçue de son voisin amont.
// Uniquement si le nœud a un seul voisin amont relié avec une entrée mémorisée (un mélangeur
// 2 → 1 garde le comportement d'origine). En Bilan, si le seul voisin amont a été calculé avant
// la création du lien, sa dernière sortie est reprise (options : { nodes, gainesActives }).
// Renvoie l'objet d'origine s'il n'y a rien à superposer.
export const donneesAvecEntree = (data, id, edges, mode, options = {}) => {
  const entrees = data?.entrees || {};
  const voisins = voisinsAmont(id, edges, mode);
  const sources = voisins.filter((s) => entrees[s]);
  let entree = sources.length === 1 ? entrees[sources[0]] : null;
  if (!entree && mode === 'Bilan' && sources.length === 0 && voisins.length === 1) {
    entree = sortieNonRecue(voisins[0], id, edges, options);
  }
  if (!entree) return data;
  const result = { ...(data.result || {}) };
  for (const [cle, valeur] of Object.entries(entree)) {
    if (!estVide(valeur)) result[cle] = valeur;
  }
  return { ...data, result };
};

// ─── Envoi des résultats d'un nœud (« Retour au schéma » ou Calc. All) ───────
//
// Applique l'envoi du nœud `emetteurId` à la liste `nodes` et renvoie la nouvelle liste :
// - le premier voisin aval (sens du calcul) reçoit la sortie fusionnée dans son data.result :
//   l'amont l'emporte pour les valeurs non vides, l'aval garde ses valeurs quand l'amont envoie
//   du vide ; les clés OPEX propres à l'émetteur ne sont pas recopiées (sansClesOpex) ; la
//   sortie est aussi mémorisée comme entrée du voisin (data.entrees) ;
// - l'émetteur garde sa sortie dans data.result (lue par les rapports), plus ses consommations ;
//   en Bilan, aussi dans data.sortieBilan (data.result est complété par l'amont à chaque envoi
//   reçu) : reprise par un voisin relié plus tard, voir donneesAvecEntree.
// - mode Bilan, gaines prises en compte (options.gainesActives) : la sortie reçue par le voisin
//   aval est corrigée par la gaine du lien (T_OUT, P_OUT, voir gaine_fct.appliquerGaine) ;
//   l'émetteur garde sa propre sortie, non corrigée. Pas de gaine en mode Retro.
// Fonction pure : utilisée par Main_FLOW.onSendData et par le Calc. All du mode Bilan.
export const appliquerEnvoi = (nodes, edges, mode, emetteurId, data, options = {}) => {
  const cible = voisinReceveur(nodes, edges, mode, emetteurId);
  const resultat = data?.result || {};
  const sortie = sansClesOpex(resultat);
  const amont = mode === 'Bilan' && cible
    ? sortieCorrigee(sortie, emetteurId, cible.id, nodes, edges, options.gainesActives)
    : sortie;

  const premier = (cle, champ) => resultat?.[cle]?.[0]?.data?.[champ];
  const conso = {
    consommationElec: premier('activeNodes_Elec', 'consommationElec'),
    consommationEau: premier('activeNodes_Eau', 'consommationEau'),
    consommationReactifs: premier('activeNodes_Reactifs', 'consommationReactifs'),
    consommationEnergie: premier('activeNodes_Energie', 'consommationEnergie'),
    emissionsCO2: premier('activeNodes_CO2', 'emissionsCO2'),
    cout: premier('activeNodes_cout', 'cout'),
  };
  const consoDefinies = Object.fromEntries(Object.entries(conso).filter(([, v]) => v !== undefined));

  return nodes.map((node) => {
    if (cible && node.id === cible.id) {
      const aval = node.data.result || {};
      const fusion = { ...aval, ...amont };
      for (const cle of Object.keys(amont)) {
        if (estVide(amont[cle]) && !estVide(aval[cle])) fusion[cle] = aval[cle];
      }
      return { ...node, data: ajouterEntree({ ...node.data, result: fusion }, emetteurId, amont) };
    }
    if (node.id === emetteurId) {
      return {
        ...node,
        data: {
          ...node.data,
          result: { ...resultat },
          ...(mode === 'Bilan' && { sortieBilan: sortie }),
          ...(data?.inputData !== undefined && { inputData: data.inputData }),
          ...consoDefinies,
          isActive: true,
        },
      };
    }
    return node;
  });
};
