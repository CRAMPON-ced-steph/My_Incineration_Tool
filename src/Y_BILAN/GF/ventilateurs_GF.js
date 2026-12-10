// ─── Ventilateurs d'air de combustion du four à grille (onglet Voûte → OPEX) ──
//
// Deux ventilateurs :
//   - air primaire : air de combustion des déchets et du brûleur d'appoint + air de balayage ;
//   - air secondaire et tertiaire.
// Puissance électrique [kW] = débit aspiré [m³/h] / 3600 × pression [mmCE] × 9,81 / rendement / 1000.
// Débit aspiré = débit d'air humide [Nm³/h] ramené à la température d'aspiration et à la pression
// atmosphérique (le réchauffage éventuel de l'air est en aval du ventilateur).
//
// Pressions par défaut (600 et 1 000 mmCE) : ordre de grandeur d'un jeu de ventilateurs livré pour des
// usines d'incinération (6 200 Pa en primaire, 10 500 Pa en secondaire, barkerbille.com, 2026).
// À remplacer par les valeurs du fournisseur de la grille.

import { calculDebitPT } from '../../A_Transverse_fonction/bilan_fct_FB';

export const VENTILATEURS_GF_DEFAUT = {
  T_aspiration_C: 20,
  P_primaire_mmCE: 600,
  rdt_primaire_pct: 70,
  P_secondaire_mmCE: 1000,
  rdt_secondaire_pct: 70,
};

// Champ vidé ou illisible → valeur par défaut
const lire = (params, cle) => {
  const brut = params?.[cle];
  const n = brut === '' || brut === null || brut === undefined ? NaN : Number(brut);
  return Number.isFinite(n) ? n : VENTILATEURS_GF_DEFAUT[cle];
};

const positif = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0);

export const puissanceVentilateur_kW = (debit_m3_h, pression_mmCE, rendement_pct) =>
  (rendement_pct > 0 ? ((debit_m3_h / 3600) * pression_mmCE * 9.81) / (rendement_pct / 100) / 1000 : 0);

const ventilateur = (Q_Nm3_h, T_C, pression_mmCE, rendement_pct) => {
  const Q_m3_h = calculDebitPT(Q_Nm3_h, 0, T_C);
  return { Q_Nm3_h, Q_m3_h, pression_mmCE, rendement_pct, P_kW: puissanceVentilateur_kW(Q_m3_h, pression_mmCE, rendement_pct) };
};

// Débits humides [Nm³/h] écrits dans innerData par l'onglet Combustion
export const calculVentilateursGF = (innerData = {}, params = {}) => {
  const T = lire(params, 'T_aspiration_C');
  const primaire = ventilateur(
    positif(innerData.Q_air_comb_tot_Nm3_h) + positif(innerData.Vair_instru_tot_Nm3_h),
    T, positif(lire(params, 'P_primaire_mmCE')), lire(params, 'rdt_primaire_pct'),
  );
  const secondaire = ventilateur(
    positif(innerData.Vair_sec_tot_Nm3_h) + positif(innerData.Vair_tert_tot_Nm3_h),
    T, positif(lire(params, 'P_secondaire_mmCE')), lire(params, 'rdt_secondaire_pct'),
  );
  return { T_aspiration_C: T, primaire, secondaire, P_totale_kW: primaire.P_kW + secondaire.P_kW };
};
