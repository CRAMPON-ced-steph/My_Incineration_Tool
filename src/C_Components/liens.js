// ─── Liens du schéma : liens valides et numérotation ─────────────────────────
//
// Lien invisible : un lien dont une extrémité n'a pas de poignée (sortie d'une cheminée, entrée
// d'un four) ou n'existe plus n'est pas dessiné par React Flow, mais compte dans le calcul. Cas
// type : équipement ajouté après la cheminée (lien STACK → équipement), puis inséré dans la ligne :
// le lien invisible ferme une boucle et tous les nœuds de la boucle étaient ignorés par Calc. All.
const SANS_SORTIE = ['STACK'];
const SANS_ENTREE = ['RK+SCC', 'GF', 'FB'];

// Retire les liens invisibles. Renvoie la liste d'origine s'il n'y en a pas.
export const liensValides = (nodes, edges) => {
  const labels = new Map(nodes.map((n) => [n.id, n.data?.label]));
  const valides = edges.filter((e) => labels.has(e.source) && labels.has(e.target)
    && e.source !== e.target
    && !SANS_SORTIE.includes(labels.get(e.source)) && !SANS_ENTREE.includes(labels.get(e.target)));
  return valides.length === edges.length ? edges : valides;
};

// Numérote chaque lien selon son rang dans la ligne (four → cheminée) : 1 pour le premier lien,
// puis +1 à chaque équipement. Réunion de deux lignes : on continue la plus longue.
// Renvoie la liste d'origine si les numéros sont déjà à jour.
export const numeroterLiens = (edges) => {
  const entrants = new Map();
  for (const e of edges) entrants.set(e.target, [...(entrants.get(e.target) || []), e.source]);
  const rangs = new Map();
  // rang du nœud = nombre de liens depuis le début de la ligne (chemin le plus long)
  const rang = (id, chemin = new Set()) => {
    if (rangs.has(id)) return rangs.get(id);
    if (chemin.has(id)) return 0; // boucle tracée par l'utilisateur
    const suivant = new Set(chemin).add(id);
    const r = Math.max(0, ...(entrants.get(id) || []).map((s) => rang(s, suivant) + 1));
    rangs.set(id, r);
    return r;
  };
  let change = false;
  const numerotes = edges.map((e) => {
    const label = String(rang(e.source) + 1);
    if (e.label === label) return e;
    change = true;
    return { ...e, label };
  });
  return change ? numerotes : edges;
};
