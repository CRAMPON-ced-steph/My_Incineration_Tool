// ─── Gaines de fumées entre équipements (mode Bilan) ─────────────────────────
//
// Une gaine est portée par un lien du schéma (edge.data.gaine) : ce n'est pas un nœud.
// Seules les valeurs imposées par l'utilisateur sont stockées dans edge.data.gaine ; les
// autres prennent les valeurs par défaut ci-dessous.
//
// Entrée de la gaine = sortie de l'équipement amont (data.result du nœud source) :
//   T_OUT [°C], P_OUT [mmCE relatifs], FG_OUT_kg_h { CO2, H2O, O2, N2, wet }, FG_OUT_Nm3_h { wet }.
// Calcul en une passe aux conditions d'entrée (sur une gaine, ΔT ≈ quelques °C et
// ΔP ≈ quelques mbar : la masse volumique varie de 1 à 2 %, pas d'itération).
//
//   ρ = ρN × 273,15 / T[K] × P_abs / 101 325      (ρN = kg/h ÷ Nm³/h humides)
//   D = √(4 Q / (π v_cible)), arrondi au diamètre supérieur, ou D imposé
//   ΔP = (λ L / D + Σζ) ρ v² / 2                    λ : Haaland (Darcy), rugosité 0,2 mm
//   pertes = q [W/m²] × π D L ;  ΔT = pertes / (ṁ cp)  (cp NIST du mélange à T entrée)
//
// Fonctions pures : utilisées par la fenêtre Gaines, le rapport global et appliquerEnvoi.

import { fh_CO2, fh_N2, fh_O2, fh_H2O } from './enthalpy_gas';

export const G_MMCE_PA = 9.80665;      // 1 mmCE = 9,80665 Pa
export const P_ATM_PA = 101325;
const V_MOLAIRE = 22.414;               // Nm³/kmol
const MOLAIRE = { CO2: 44.0095, H2O: 18.0153, O2: 31.9988, N2: 28.0134 };
const ENTHALPIE = { CO2: fh_CO2, H2O: fh_H2O, O2: fh_O2, N2: fh_N2 };
const CP_REPLI = 1.15;                  // kJ/kg/K si la composition est inconnue

// Valeurs par défaut d'une gaine (modifiables ligne par ligne dans la fenêtre Gaines)
export const GAINE_DEFAUTS = {
  L: 10,                 // longueur droite [m]
  nCoudes: 2,            // coudes à 90°
  typeCoude: 'grandRayon',
  sigmaZeta: 0,          // autres singularités (registre, convergent, entrée/sortie…)
  modeDim: 'vitesse',    // 'vitesse' : D calculé à la vitesse cible ; 'DN' : D imposé
  vCibleCharge: 15,      // [m/s] gaz chargés en poussières
  vCibleDepoussiere: 20, // [m/s] après dépoussiérage
  uParoi: 0.6,           // [W/m²/K] paroi calorifugée, pertes = U (T gaz − T ambiante)
  tAmbiante: 20,         // [°C]
  rugosite_mm: 0.2,
};

// ζ d'un coude à 90°
export const ZETA_COUDE = { grandRayon: 0.20, segments: 0.40 };

// Équipements après lesquels les fumées sont dépoussiérées (vitesse cible plus élevée)
export const LABELS_DEPOUSSIERAGE = ['BHF', 'ELECTROFILTER', 'SCRUBBER'];

// Seuils d'alerte sur la vitesse [m/s]
export const SEUILS_VITESSE = { depot: 10, erosion: 20, bruit: 25 };

// Champs saisissables (stockés dans edge.data.gaine quand ils sont imposés)
export const CHAMPS_GAINE = ['L', 'nCoudes', 'typeCoude', 'sigmaZeta', 'modeDim', 'vCible', 'DN', 'q'];

const nombre = (v) => (v === null || v === undefined || v === '' ? NaN : Number(v));
const defini = (v) => Number.isFinite(nombre(v));

// Diamètre retenu : arrondi au 50 mm supérieur sous 1 m, 100 mm jusqu'à 2 m, 200 mm au-delà
export const arrondiDiametre = (d_mm) => {
  if (!(d_mm > 0)) return NaN;
  const pas = d_mm <= 1000 ? 50 : d_mm <= 2000 ? 100 : 200;
  return Math.ceil(d_mm / pas - 1e-9) * pas;
};

// Viscosité dynamique des fumées [Pa·s] : loi de Sutherland (air)
export const viscosite = (T_C) => {
  const T = T_C + 273.15;
  return 1.716e-5 * Math.pow(T / 273.15, 1.5) * (273.15 + 110.4) / (T + 110.4);
};

// Coefficient de frottement de Darcy : Haaland (turbulent), 64/Re (laminaire)
export const lambdaDarcy = (Re, rugositeRelative) => {
  if (!(Re > 0)) return NaN;
  if (Re < 2300) return 64 / Re;
  const x = -1.8 * Math.log10(Math.pow(rugositeRelative / 3.7, 1.11) + 6.9 / Re);
  return 1 / (x * x);
};

// Fumées à l'entrée de la gaine, lues dans la sortie de l'équipement amont (null si absentes)
export const fluxEntree = (resultat) => {
  const fg = resultat?.FG_OUT_kg_h;
  if (!fg || typeof fg !== 'object') return null;
  const compo = {};
  let mCompo = 0;
  for (const k of Object.keys(MOLAIRE)) {
    compo[k] = Math.max(0, Number(fg[k]) || 0);
    mCompo += compo[k];
  }
  const m = mCompo > 0 ? mCompo : Number(fg.wet) || 0;
  if (!(m > 0)) return null;

  const nm3 = resultat?.FG_OUT_Nm3_h;
  let Nm3 = nm3 && typeof nm3 === 'object' ? Number(nm3.wet) || 0 : 0;
  if (!(Nm3 > 0) && mCompo > 0) {
    Nm3 = Object.keys(MOLAIRE).reduce((s, k) => s + (compo[k] / MOLAIRE[k]) * V_MOLAIRE, 0);
  }
  if (!(Nm3 > 0)) return null;

  const T = nombre(resultat?.T_OUT);
  if (!Number.isFinite(T)) return null;
  const P = nombre(resultat?.P_OUT ?? resultat?.P_out_mmCE);

  return { T, P_mmCE: Number.isFinite(P) ? P : 0, m, Nm3, compo: mCompo > 0 ? compo : null };
};

// Chaleur massique du mélange [kJ/kg/K] à T (dérivée des enthalpies NIST)
export const cpMelange = (compo, T) => {
  if (!compo) return CP_REPLI;
  let m = 0, dh = 0;
  for (const k of Object.keys(ENTHALPIE)) {
    const mi = compo[k] || 0;
    if (!mi) continue;
    m += mi;
    dh += mi * (ENTHALPIE[k](T + 0.5) - ENTHALPIE[k](T - 0.5));
  }
  return m > 0 && dh > 0 ? dh / m : CP_REPLI;
};

// Paramètres effectifs d'une gaine : valeur imposée sinon valeur par défaut
export const parametresGaine = (gaine = {}, contexte = {}, flux = null) => {
  const g = gaine || {};
  const vDefaut = contexte.depoussiere ? GAINE_DEFAUTS.vCibleDepoussiere : GAINE_DEFAUTS.vCibleCharge;
  const qDefaut = flux ? Math.max(0, GAINE_DEFAUTS.uParoi * (flux.T - GAINE_DEFAUTS.tAmbiante)) : NaN;
  return {
    L: defini(g.L) && nombre(g.L) >= 0 ? nombre(g.L) : GAINE_DEFAUTS.L,
    nCoudes: defini(g.nCoudes) && nombre(g.nCoudes) >= 0 ? Math.round(nombre(g.nCoudes)) : GAINE_DEFAUTS.nCoudes,
    typeCoude: ZETA_COUDE[g.typeCoude] !== undefined ? g.typeCoude : GAINE_DEFAUTS.typeCoude,
    sigmaZeta: defini(g.sigmaZeta) && nombre(g.sigmaZeta) >= 0 ? nombre(g.sigmaZeta) : GAINE_DEFAUTS.sigmaZeta,
    modeDim: g.modeDim === 'DN' ? 'DN' : 'vitesse',
    vCible: defini(g.vCible) && nombre(g.vCible) > 0 ? nombre(g.vCible) : vDefaut,
    DN: defini(g.DN) && nombre(g.DN) > 0 ? nombre(g.DN) : undefined,
    q: defini(g.q) && nombre(g.q) >= 0 ? nombre(g.q) : qDefaut,
    // pour l'affichage gris / gras
    defauts: { vCible: vDefaut, q: qDefaut },
  };
};

// Calcul d'une gaine. `resultatAmont` = data.result du nœud source du lien.
// Renvoie { ok: false, raison } si l'amont n'a pas encore de fumées calculées.
export const calculGaine = (resultatAmont, gaine, contexte = {}) => {
  const flux = fluxEntree(resultatAmont);
  if (!flux) return { ok: false, raison: 'pasDeDonnees' };
  const p = parametresGaine(gaine, contexte, flux);

  const Tk = flux.T + 273.15;
  const Pabs = P_ATM_PA + flux.P_mmCE * G_MMCE_PA;
  const rhoN = flux.m / flux.Nm3;
  const rho = rhoN * (273.15 / Tk) * (Pabs / P_ATM_PA);
  const Q_m3_h = flux.m / rho;
  const Q_m3_s = Q_m3_h / 3600;

  const D_calc_mm = Math.sqrt((4 * Q_m3_s) / (Math.PI * p.vCible)) * 1000;
  const D_mm = p.modeDim === 'DN' && p.DN ? p.DN : arrondiDiametre(D_calc_mm);
  const D = D_mm / 1000;
  const A = (Math.PI * D * D) / 4;
  const v = Q_m3_s / A;

  const mu = viscosite(flux.T);
  const Re = (rho * v * D) / mu;
  const lambda = lambdaDarcy(Re, GAINE_DEFAUTS.rugosite_mm / D_mm);
  const zeta = p.nCoudes * ZETA_COUDE[p.typeCoude] + p.sigmaZeta;
  const pdyn = (rho * v * v) / 2;
  const dP_Pa = ((lambda * p.L) / D + zeta) * pdyn;
  const dP_mmCE = dP_Pa / G_MMCE_PA;

  const q = Number.isFinite(p.q) ? p.q : 0;
  const pertes_kW = (q * Math.PI * D * p.L) / 1000;
  const cp = cpMelange(flux.compo, flux.T);
  const dT = (pertes_kW * 3600) / (flux.m * cp);

  const alertes = [];
  if (v < SEUILS_VITESSE.depot) alertes.push('depot');
  if (!contexte.depoussiere && v > SEUILS_VITESSE.erosion) alertes.push('erosion');
  if (v > SEUILS_VITESSE.bruit) alertes.push('bruit');

  return {
    ok: true,
    parametres: p,
    depoussiere: !!contexte.depoussiere,
    T_in: flux.T, P_in: flux.P_mmCE, m_kg_h: flux.m, Nm3_h: flux.Nm3,
    rho, Q_m3_h, D_calc_mm, D_mm, v, Re, lambda, zeta, pdyn_Pa: pdyn,
    dP_Pa, dP_mmCE, q, pertes_kW, cp, dT,
    T_out: flux.T - dT,
    P_out: flux.P_mmCE - dP_mmCE,
    alertes,
  };
};

// ─── Contexte d'un lien dans le schéma ───────────────────────────────────────

// Vrai si le nœud `id` ou l'un de ses amonts (sens Bilan) est un équipement de dépoussiérage
export const estDepoussiere = (id, nodes = [], edges = []) => {
  const vus = new Set();
  const pile = [id];
  while (pile.length) {
    const courant = pile.pop();
    if (vus.has(courant)) continue;
    vus.add(courant);
    const noeud = nodes.find((n) => n.id === courant);
    if (noeud && LABELS_DEPOUSSIERAGE.includes(noeud.data?.label)) return true;
    for (const e of edges) if (e.target === courant) pile.push(e.source);
  }
  return false;
};

export const contexteLien = (lien, nodes, edges) => ({
  depoussiere: estDepoussiere(lien.source, nodes, edges),
});

// Calcul de la gaine portée par un lien
export const calculLien = (lien, nodes, edges) => {
  const source = nodes.find((n) => n.id === lien.source);
  return calculGaine(source?.data?.result, lien.data?.gaine, contexteLien(lien, nodes, edges));
};

// Sortie de l'amont corrigée par la gaine (T et P à l'entrée de l'équipement aval).
// Renvoie `amont` inchangé si la gaine ne peut pas être calculée.
export const appliquerGaine = (amont, lien, nodes, edges) => {
  if (!lien) return amont;
  const calc = calculGaine(amont, lien.data?.gaine, contexteLien(lien, nodes, edges));
  if (!calc.ok) return amont;
  return {
    ...amont,
    T_OUT: calc.T_out,
    P_OUT: calc.P_out,
    ...(amont.P_out_mmCE !== undefined ? { P_out_mmCE: calc.P_out } : {}),
  };
};
