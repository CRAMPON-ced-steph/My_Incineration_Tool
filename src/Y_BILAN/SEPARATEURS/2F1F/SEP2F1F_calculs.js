// ─── Nœud « 2f to 1f » : réunion des fumées de deux lignes d'incinération (mode Bilan) ───
//
// Seul nœud à deux entrées et une sortie. Les deux entrées sont les poignées `in1` (flux 1)
// et `in2` (flux 2) du nœud (CustomNode). La sortie de chaque ligne est lue dans
// data.entrees[<id du dernier équipement de la ligne>], mémorisée par appliquerEnvoi
// (C_Components/entreeNoeud.js) à chaque « Retour au schéma » ou Calc. All.
//
// Calculs (fonctions pures) :
// - gaz (CO2, H2O, O2, N2), polluants, résidus, débits de déchets : sommes des deux flux ;
// - température : mélange adiabatique, bilan enthalpique h_fumee (NIST + Lv), inversé par TEMP_FUMEE ;
// - pression : la plus basse des deux (la ligne la moins en dépression est réglée par son registre) ;
// - O2 sur sec : moyenne des O2_calcule des deux flux pondérée par leurs débits secs (Nm³/h),
//   rendue dans la convention du flux 1 (ratio 0–1 pour FB / GF, % sinon) ;
// - autres clés (caractéristiques de la boue, du four…) : celles du flux 1.

import { h_fumee, TEMP_FUMEE } from '../../../A_Transverse_fonction/enthalpy_mix_gas';
import { CO2_kg_m3, H2O_kg_m3, O2_kg_m3, N2_kg_m3 } from '../../../A_Transverse_fonction/conv_calculation';

export const LABEL_2F1F = '2f to 1f';
export const ENTREE_FLUX_1 = 'in1';
export const ENTREE_FLUX_2 = 'in2';

const FOURS = ['RK+SCC', 'GF', 'FB'];
const GAZ = ['CO2', 'H2O', 'O2', 'N2'];

// Débits additionnés tels quels (nombre ou objet plat de nombres)
const CLES_SOMMEES = [
  'masse', 'MasseDechet', 'masse_dechets', 'MasseBoueBrute', 'BoueBrute_kg_h',
  'MS_kg_h', 'MV_kg_h', 'MM_kg_h', 'Inertmass', 'EauExtraite_kg_h',
  'REFIDIS', 'Residus', 'ResidusOutput', 'masse_pollutant_metallique_kg_h', 'FG_pollutant_OUT_kg_h',
];

const nombre = (v) => {
  const x = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(x) ? x : 0;
};
const estNombre = (v) => Number.isFinite(typeof v === 'number' ? v : parseFloat(v));
const estObjet = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Somme de deux valeurs : nombres, ou objets plats de nombres (clé par clé). Sinon, la première.
const sommer = (a, b) => {
  if (a === undefined || a === null) return b;
  if (b === undefined || b === null) return a;
  if (estNombre(a) && estNombre(b)) return nombre(a) + nombre(b);
  if (estObjet(a) && estObjet(b)) {
    const res = { ...a };
    for (const [cle, v] of Object.entries(b)) {
      if (estNombre(v) && (res[cle] === undefined || estNombre(res[cle]))) res[cle] = nombre(res[cle]) + nombre(v);
      else if (res[cle] === undefined) res[cle] = v;
    }
    return res;
  }
  return a;
};

const debitsNm3 = (gaz) => {
  const nm3 = {
    CO2: CO2_kg_m3(gaz.CO2),
    H2O: H2O_kg_m3(gaz.H2O),
    O2: O2_kg_m3(gaz.O2),
    N2: N2_kg_m3(gaz.N2),
  };
  nm3.dry = nm3.CO2 + nm3.O2 + nm3.N2;
  nm3.wet = nm3.dry + nm3.H2O;
  return nm3;
};

// O2_calcule : ratio 0–1 (FB, GF) ou % (RK, WHB…). Renvoie des %.
const o2EnPourcent = (o2) => (o2 > 0 ? (o2 <= 0.21 ? o2 * 100 : o2) : null);

// ─── Liens entrants → flux 1 / flux 2 ────────────────────────────────────────
// Un lien sans poignée (créé automatiquement à l'ajout du nœud) arrive sur la première
// poignée (in1), comme React Flow le dessine. Si l'emplacement est déjà pris, le lien
// va dans l'autre. Au-delà de deux liens, les suivants sont ignorés (`enTrop`).
export const liensEntrants = (nodeId, edges = []) => {
  const liens = (edges || []).filter((e) => e.target === nodeId);
  const slots = [null, null];
  let enTrop = 0;
  for (const lien of liens) {
    const voulu = lien.targetHandle === ENTREE_FLUX_2 ? 1 : 0;
    if (!slots[voulu]) slots[voulu] = lien;
    else if (!slots[1 - voulu]) slots[1 - voulu] = lien;
    else enTrop += 1;
  }
  return { slots, enTrop };
};

// Nom de la ligne d'un flux : lineName du four en amont (sinon « FB (3) »)
export const ligneAmont = (sourceId, nodes = [], edges = []) => {
  const vus = new Set();
  const file = [sourceId];
  while (file.length) {
    const id = file.shift();
    if (vus.has(id)) continue;
    vus.add(id);
    const n = nodes.find((x) => x.id === id);
    if (n && FOURS.includes(n.data?.label)) return n.data?.lineName || `${n.data.label} (${n.id})`;
    for (const e of edges || []) if (e.target === id) file.push(e.source);
  }
  return null;
};

// ─── Résumé d'un flux (sortie d'une ligne) ───────────────────────────────────
export const resumeFlux = (r) => {
  if (!r || !estObjet(r)) return null;
  const fg = r.FG_OUT_kg_h || {};
  const gaz = Object.fromEntries(GAZ.map((g) => [g, Math.max(0, nombre(fg[g]))]));
  const m_humide = GAZ.reduce((s, g) => s + gaz[g], 0);
  const nm3 = debitsNm3(gaz);
  const o2Compo = nm3.dry > 0 ? (nm3.O2 / nm3.dry) * 100 : 0;
  return {
    T: nombre(r.T_OUT),
    P: nombre(r.P_OUT ?? r.P_out_mmCE),
    gaz,
    m_humide,
    m_sec: m_humide - gaz.H2O,
    nm3,
    O2_sec_pct: o2EnPourcent(nombre(r.O2_calcule)) ?? o2Compo,
    H2O_vol_pct: nm3.wet > 0 ? (nm3.H2O / nm3.wet) * 100 : 0,
    // Débit de déchets : la clé dépend du four (masse, MasseDechet ; FB : masse_dechets = boue brute)
    masse: [r.masse, r.MasseDechet, r.masse_dechets, r.MasseBoueBrute].map(nombre).find((v) => v > 0) || 0,
    polluants: r.PollutantOutput || r.Poutput || {},
  };
};

// ─── Mélange des deux flux ───────────────────────────────────────────────────
// r1, r2 : sorties reçues des deux lignes (data.entrees), l'une ou l'autre peut manquer.
// Renvoie { result, flux: [résumé 1, résumé 2], sortie: résumé, ecartP, ligneRegistre }
// ou null si aucun flux n'est disponible.
export const melangerFlux = (r1, r2) => {
  const f1 = resumeFlux(r1);
  const f2 = resumeFlux(r2);
  const presents = [f1, f2].filter(Boolean);
  if (presents.length === 0) return null;

  const base = { ...(r1 || r2) };
  const autre = r1 ? r2 : null;

  // Gaz
  const gaz = Object.fromEntries(GAZ.map((g) => [g, presents.reduce((s, f) => s + f.gaz[g], 0)]));
  const m_humide = GAZ.reduce((s, g) => s + gaz[g], 0);
  const nm3 = debitsNm3(gaz);

  // Température : mélange adiabatique (enthalpies des fumées en kJ/h)
  let T;
  if (presents.length === 1) {
    T = presents[0].T;
  } else if (m_humide > 0) {
    const H = presents.reduce((s, f) => s + h_fumee(f.T, f.gaz.CO2, f.gaz.H2O, f.gaz.N2, f.gaz.O2), 0);
    T = TEMP_FUMEE(H, gaz.CO2, gaz.H2O, gaz.N2, gaz.O2);
  } else {
    T = (f1?.T + f2?.T) / 2;
  }

  // Pression : la plus basse des deux entrées
  const P = Math.min(...presents.map((f) => f.P));
  const ecartP = presents.length === 2 ? Math.abs(f1.P - f2.P) : 0;
  const ligneRegistre = presents.length === 2 && ecartP > 0 ? (f1.P > f2.P ? 1 : 2) : null;

  // O2 sur sec : moyenne pondérée par les débits secs
  const nm3SecTot = presents.reduce((s, f) => s + f.nm3.dry, 0);
  const O2_pct = nm3SecTot > 0
    ? presents.reduce((s, f) => s + f.O2_sec_pct * f.nm3.dry, 0) / nm3SecTot
    : presents[0].O2_sec_pct;
  const o2Base = nombre(base.O2_calcule);
  const O2_calcule = o2Base > 0 && o2Base <= 0.21 ? O2_pct / 100 : O2_pct;

  // Polluants : sommes clé par clé
  const polluants = presents.reduce((acc, f) => {
    for (const [cle, v] of Object.entries(f.polluants || {})) {
      if (estNombre(v)) acc[cle] = nombre(acc[cle]) + nombre(v);
    }
    return acc;
  }, {});

  // Débits additionnés (déchets, résidus…)
  const sommes = {};
  for (const cle of CLES_SOMMEES) {
    const v = autre ? sommer(base[cle], autre[cle]) : base[cle];
    if (v !== undefined) sommes[cle] = v;
  }

  const sortie = {
    T,
    P,
    gaz,
    m_humide,
    m_sec: m_humide - gaz.H2O,
    nm3,
    O2_sec_pct: O2_pct,
    H2O_vol_pct: nm3.wet > 0 ? (nm3.H2O / nm3.wet) * 100 : 0,
    masse: presents.reduce((s, f) => s + f.masse, 0),
    polluants,
  };

  const result = {
    ...base,
    ...sommes,
    FG_OUT_kg_h: { ...gaz, dry: sortie.m_sec, wet: m_humide },
    FG_OUT_Nm3_h: nm3,
    FG_RK_OUT_Nm3_h: nm3,
    FG_humide_tot: nm3.wet,
    FG_sec_tot: nm3.dry,
    T_OUT: T,
    T_sortie: T,
    P_OUT: P,
    P_out_mmCE: P,
    Pin_mmCE: P,
    O2_calcule,
    PollutantInput: polluants,
    PollutantOutput: polluants,
    PInput: polluants,
    Poutput: polluants,
  };

  return { result, flux: [f1, f2], sortie, ecartP, ligneRegistre };
};
