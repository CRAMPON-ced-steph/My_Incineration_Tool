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

const fourSansAmont = (id, edges) => voisinsAmont(id, edges, 'Bilan').length === 0;

// Mode Bilan : sortie du nœud `source` pour le nœud `id` (gaine du lien comprise).
// - data.sortieBilan = dernière sortie envoyée : à jour même si le lien a été créé après l'envoi,
//   ou si `id` n'est pas le premier voisin aval (l'envoi n'alimente que le premier) ;
// - séparateur 1 → 2 : sa sortie est celle du premier voisin seulement ;
// - à défaut (projets enregistrés avant `sortieBilan`) : entrée mémorisée, puis data.result d'un
//   four (nœud sans amont, data.result est donc sa propre sortie).
const sortiePour = (source, id, edges, memorisee, { nodes, gainesActives }) => {
  const emetteur = nodes?.find((n) => n.id === source);
  const corriger = (sortie) => sortieCorrigee(sortie, source, id, nodes, edges, gainesActives);
  const servi = emetteur
    && (emetteur.data?.label !== '1to2' || voisinReceveur(nodes, edges, 'Bilan', source)?.id === id);
  if (servi && emetteur.data.sortieBilan) return corriger(emetteur.data.sortieBilan);
  if (memorisee) return memorisee;
  if (servi && fourSansAmont(source, edges) && Number.isFinite(emetteur.data.result?.T_OUT)) {
    return corriger(sansClesOpex(emetteur.data.result));
  }
  return null;
};

// Entrées disponibles d'un nœud : { [id du voisin amont relié]: sortie reçue }
const entreesDisponibles = (data, id, edges, mode, options) => {
  const entrees = {};
  for (const source of voisinsAmont(id, edges, mode)) {
    const memorisee = data?.entrees?.[source];
    const entree = mode === 'Bilan' ? sortiePour(source, id, edges, memorisee, options) : memorisee;
    if (entree) entrees[source] = entree;
  }
  return entrees;
};

const T_valide = (entree) => Number.isFinite(parseFloat(entree?.T_OUT));

// Mode Bilan : entrée à utiliser pour un nœud, avec son origine { id, label, memorisee }.
// - Sortie disponible d'un voisin amont relié (plusieurs liens : le dernier créé).
// - Sinon, ou si elle n'a pas de température (amont en échec) : dernière entrée reçue, gardée
//   dans data.derniereEntree. Le nœud ne revient donc jamais à ses valeurs par défaut une fois
//   qu'il a reçu des fumées.
const entreeBilan = (data, id, edges, options) => {
  const entrees = entreesDisponibles(data, id, edges, 'Bilan', options);
  const sources = voisinsAmont(id, edges, 'Bilan').filter((s) => entrees[s]);
  const source = sources[sources.length - 1];
  const memoire = data?.derniereEntree;
  if (memoire && !T_valide(entrees[source])) return { ...memoire, entrees, memorisee: true };
  if (!source) return null;
  const label = options.nodes?.find((n) => n.id === source)?.data?.label ?? '';
  return { id: source, label, entree: entrees[source], entrees, memorisee: false };
};

// Entrée à mémoriser quand le nœud envoie ses résultats : celle qu'il vient d'utiliser. Nœud jamais
// envoyé et sans voisin disponible : data.result est encore ce qu'il avait reçu (ancien projet).
const entreeAMemoriser = (data, id, edges, options) => {
  const actuelle = entreeBilan(data, id, edges, options);
  if (T_valide(actuelle?.entree)) return { id: actuelle.id, label: actuelle.label, entree: actuelle.entree };
  if (!data?.isActive && T_valide(data?.result)) return { id: '', label: '', entree: sansClesOpex(data.result) };
  return undefined;
};

// Données passées au composant d'un nœud : résultat du nœud + entrée reçue de son voisin amont
// (options en Bilan : { nodes, gainesActives }).
// - Bilan : voir entreeBilan (le « 2f to 1f » lit directement data.entrees). `entreeSource`
//   décrit l'origine : { id, label, memorisee, plusieursLiens, partagee }.
// - Retro : seulement si un seul voisin amont relié a une entrée mémorisée.
// Renvoie l'objet d'origine s'il n'y a rien à superposer.
export const donneesAvecEntree = (data, id, edges, mode, options = {}) => {
  const superposer = (entree) => {
    const result = { ...(data.result || {}) };
    for (const [cle, valeur] of Object.entries(entree)) {
      if (!estVide(valeur)) result[cle] = valeur;
    }
    return result;
  };
  if (mode !== 'Bilan') {
    const entrees = Object.values(entreesDisponibles(data, id, edges, mode, options));
    return entrees.length === 1 ? { ...data, result: superposer(entrees[0]) } : data;
  }
  const recue = entreeBilan(data, id, edges, options);
  if (!recue) return data;
  const emetteur = options.nodes?.find((n) => n.id === recue.id);
  return {
    ...data,
    result: superposer(recue.entree),
    entrees: { ...(data.entrees || {}), ...recue.entrees },
    entreeSource: {
      id: recue.id,
      label: recue.label,
      memorisee: recue.memorisee,
      plusieursLiens: new Set(voisinsAmont(id, edges, mode)).size > 1,
      partagee: !recue.memorisee && emetteur?.data?.label !== '1to2'
        && new Set(edges.filter((e) => e.source === recue.id).map((e) => e.target)).size > 1,
    },
  };
};

// ─── Nœuds amont à calculer avant d'ouvrir un nœud (mode Bilan) ──────────────

// Empreinte de l'entrée d'un nœud (hachage cyrb53 du JSON) : mémorisée à l'envoi dans
// data.signatureEntree, elle permet de voir que l'entrée a changé depuis le dernier calcul.
const signatureEntree = (data, id, edges, options) => {
  const texte = JSON.stringify(entreesDisponibles(data, id, edges, 'Bilan', options));
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < texte.length; i++) {
    const c = texte.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
};

// Vrai si le nœud n'a jamais été calculé en Bilan, ou si son entrée a changé depuis. Projets
// enregistrés sans signature : un nœud déjà calculé est considéré à jour (ses saisies sont dans
// localStorage, pas dans le projet : le recalculer d'office pourrait changer ses résultats).
const aCalculer = (node, edges, options) => {
  const { sortieBilan, signatureEntree: signature, isActive, result } = node.data || {};
  if (!sortieBilan) return !(isActive && Number.isFinite(result?.T_OUT));
  return signature !== undefined && signature !== signatureEntree(node.data, node.id, edges, options);
};

// Vrai si le nœud amont `n` alimente un nœud de la ligne (`ligne` : ids) sans que sa sortie soit
// disponible : calculé dans un ancien projet (sans `sortieBilan`), puis relié à un nœud ajouté
// après coup. Il faut alors le recalculer pour retrouver sa sortie.
const sortieManquante = (n, ligne, nodes, edges, options) => edges.some((e) => {
  if (e.source !== n.id || !ligne.has(e.target)) return false;
  if (n.data?.label === '1to2' && voisinReceveur(nodes, edges, 'Bilan', n.id)?.id !== e.target) return false;
  const cible = nodes.find((x) => x.id === e.target);
  return cible && !entreesDisponibles(cible.data, cible.id, edges, 'Bilan', { ...options, nodes })[n.id];
});

// Amonts (directs ou non) du nœud `id` à calculer, dans l'ordre de `ordre` (four → cheminée)
export const amontsACalculer = (id, ordre, nodes, edges, options = {}) => {
  const amonts = new Set();
  const pile = voisinsAmont(id, edges, 'Bilan');
  while (pile.length) {
    const courant = pile.pop();
    if (courant === id || amonts.has(courant)) continue;
    amonts.add(courant);
    pile.push(...voisinsAmont(courant, edges, 'Bilan'));
  }
  return ordre.filter((n) => amonts.has(n.id))
    .map((n) => nodes.find((x) => x.id === n.id))
    .filter((n) => n && (aCalculer(n, edges, { ...options, nodes })
      || sortieManquante(n, new Set([...amonts, id]), nodes, edges, options)));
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
//   reçu), avec l'entrée utilisée (data.derniereEntree) et son empreinte (data.signatureEntree) :
//   voir entreeBilan et amontsACalculer.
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
          ...(mode === 'Bilan' && {
            sortieBilan: sortie,
            signatureEntree: signatureEntree(node.data, node.id, edges, { nodes, gainesActives: options.gainesActives }),
            derniereEntree: entreeAMemoriser(node.data, node.id, edges, { nodes, gainesActives: options.gainesActives }),
          }),
          ...(data?.inputData !== undefined && { inputData: data.inputData }),
          ...consoDefinies,
          isActive: true,
        },
      };
    }
    return node;
  });
};
