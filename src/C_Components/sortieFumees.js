// ─── Sortie des fumées envoyée à l'aval (mode Bilan) ─────────────────────────
//
// Modèle commun (BHF, électrofiltre, cyclone, réacteur, tour de refroidissement) : dans la page,
// innerData.T_OUT / FG_OUT_kg_h restent les conditions d'ENTRÉE (reçues de l'amont), lues par
// tous les onglets. L'onglet Fumées écrit la sortie dans innerData.T_sortie et
// innerData.FG_sortie_kg_h ; la MainPage l'envoie à l'aval avec `sortieFumees(innerData)`.
// Avant (10/12/2026), elle renvoyait T_OUT et FG_OUT_kg_h tels que reçus : l'équipement suivant
// prenait comme entrée la température d'entrée de celui-ci.
import { CO2_kg_m3, H2O_kg_m3, O2_kg_m3, N2_kg_m3 } from '../A_Transverse_fonction/conv_calculation';

export const CLE_T_SORTIE = 'Flue gas temperature outlet [°C]';

// Température de sortie : valeur saisie, ou température d'entrée si le champ est vide (défaut).
export const temperatureSortie = (saisie, T_entree) => {
  const T = parseFloat(saisie);
  return Number.isFinite(T) ? T : T_entree;
};

// Saisie du formulaire : seule la température de sortie peut être vidée (= température d'entrée)
export const lireSaisie = (cle, texte) => (cle === CLE_T_SORTIE && texte === '' ? '' : parseFloat(texte) || 0);

// Paramètres enregistrés de l'onglet Fumées (localStorage).
// Version 2 (10/12/2026) : température de sortie vide par défaut. Avant, la valeur par défaut était
// enregistrée dès l'ouverture : `ancienDefaut` (400 °C…) ou la température d'entrée du premier
// passage (nombre non arrondi, ex. 572,0653), ou 0 si le champ avait été vidé → remises à vide ;
// une valeur saisie est gardée. `ancienDefaut` : valeur, ou fonction (T) => vrai si T est à vider.
const VERSION = 2;
export const lireParametres = (cle, defaut, ancienDefaut) => {
  try {
    const { _version, ...params } = JSON.parse(localStorage.getItem(cle) || 'null') || {};
    if (Object.keys(params).length === 0) return defaut;
    const T = params[CLE_T_SORTIE];
    const estAncienDefaut = typeof ancienDefaut === 'function' ? ancienDefaut(T) : T === ancienDefaut;
    const automatique = !(T > 0) || estAncienDefaut || Math.abs(T * 10 - Math.round(T * 10)) > 1e-9;
    if (!(_version >= VERSION) && automatique) params[CLE_T_SORTIE] = '';
    return params;
  } catch { return defaut; }
};
export const ecrireParametres = (cle, params) =>
  localStorage.setItem(cle, JSON.stringify({ ...params, _version: VERSION }));

// Clés standard envoyées à l'aval (et affichées dans le rapport) pour des fumées à T [°C] et de
// composition `gaz` [kg/h]. {} si elles ne sont pas calculées (absentes, NaN, infinies) : les
// valeurs reçues de l'amont sont gardées.
export const fumeesSortantes = (T, gaz) => {
  const { CO2 = 0, H2O = 0, O2 = 0, N2 = 0 } = gaz || {};
  if (!gaz || ![T, CO2, H2O, O2, N2].every(Number.isFinite)) return {};
  const sec = CO2_kg_m3(CO2) + O2_kg_m3(O2) + N2_kg_m3(N2);
  return {
    T_OUT: T,
    FG_OUT_kg_h: { CO2, H2O, O2, N2, dry: CO2 + O2 + N2, wet: CO2 + H2O + O2 + N2 },
    FG_OUT_Nm3_h: {
      CO2: CO2_kg_m3(CO2), H2O: H2O_kg_m3(H2O), O2: O2_kg_m3(O2), N2: N2_kg_m3(N2),
      dry: sec, wet: sec + H2O_kg_m3(H2O),
    },
  };
};

// Sortie du modèle commun (écrite par l'onglet Fumées)
export const sortieFumees = (innerData) => fumeesSortantes(innerData?.T_sortie, innerData?.FG_sortie_kg_h);
