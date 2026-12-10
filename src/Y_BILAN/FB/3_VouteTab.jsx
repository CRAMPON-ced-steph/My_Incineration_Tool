import React, { useState, useEffect, useMemo } from 'react';

import { Calcul_DH_Voute, calculDebitPT, PFreeBoard } from '../../A_Transverse_fonction/bilan_fct_FB';

import { getLanguageCode } from '../../F_Gestion_Langues/Fonction_Traduction';
import { translations } from './FB_traduction';

import { fmt } from '../../A_Transverse_fonction/formatNumber';

const REACTEURS = {
  R90: { DiametreFreeboard: 9.0 },
  R85: { DiametreFreeboard: 8.5 },
  R80: { DiametreFreeboard: 8.0 },
  R72: { DiametreFreeboard: 7.2 },
  R67: { DiametreFreeboard: 6.7 },
  R63: { DiametreFreeboard: 6.2 },
  R56: { DiametreFreeboard: 5.6 },
  R50: { DiametreFreeboard: 5.0 },
  R43: { DiametreFreeboard: 4.3 },
  R36: { DiametreFreeboard: 3.6 },
  R28:   { DiametreFreeboard: 2.85 },
  Pilot: { DiametreFreeboard: 0.2116 },
};

const REACTEUR_DEFAULT_VOUTE = {
  R90: '6.196',
  R85: '5.836',
  R80: '5.476',
  R72: '4.9',
  R67: '4.54',
  R63: '3.97',
  R56: '3.58',
  R50: '3.15',
  R43: '2.714',
  R36: '2.258',
  R28: '1.802',
};

const VOUTES = {
  '6.196': { DiametreVoute: 6.196, NrTuyere: 638 },
  '5.836': { DiametreVoute: 5.836, NrTuyere: 566 },
  '5.476': { DiametreVoute: 5.476, NrTuyere: 498 },
  '4.9':   { DiametreVoute: 4.9,   NrTuyere: 407 },
  '4.54':  { DiametreVoute: 4.54,  NrTuyere: 335 },
  '3.97':  { DiametreVoute: 3.97,  NrTuyere: 276 },
  '3.58':  { DiametreVoute: 3.58,  NrTuyere: 217 },
  '3.15':  { DiametreVoute: 3.15,  NrTuyere: 171 },
  '2.714': { DiametreVoute: 2.714, NrTuyere: 126 },
  '2.258': { DiametreVoute: 2.258, NrTuyere: 91  },
  '1.802':   { DiametreVoute: 1.802,   NrTuyere: 59 },
  '0.16147': { DiametreVoute: 0.16147, NrTuyere: 1  },
};

// Dimensions hors standard (saisie libre du Ø freeboard, du Ø voûte et du nombre de tuyères)
const HORS_STD = 'HORS_STD';
// Plage de vitesse de fluidisation à la voûte [m/s] (alerte + recherche automatique)
const VITESSE_VOUTE_MIN = 0.9;
const VITESSE_VOUTE_MAX = 1.1;
// Vitesse tronquée à une décimale avant comparaison (recherche automatique et alerte du résumé)
const vitesseTronquee = (v) => Math.floor(v * 10) / 10;
const CHARGE_EAU_MAX = 540; // [kg eau/h/m² de voûte]
const NB_TROUS_MAX = 30; // plafond Pyrofluid (ClassDimFourVoute.CalculNbretrous, saisie refusée au-delà)
const NB_TROUS_DEFAUT = 22; // valeur par défaut Pyrofluid (ClassDimFourVoute.remplissagge : NbreDeTrous = 22)
// Comme Pyrofluid (TailleFourVoute : ListeDiametreVoute_SelectedIndexChanged, NbreFours_LostFocus),
// changer la voûte ou le nombre de fours recalcule le nombre de trous par tuyère (CalculNbretrous).
const CLES_RECALCUL_TROUS = ['DiametreVouteKey', 'DiametreVouteCustom_m', 'NombreFour'];

// Order from smallest to largest for auto-size search
const REACTEUR_AUTO_ORDER = ['R28', 'R36', 'R43', 'R50', 'R56', 'R63', 'R67', 'R72', 'R80', 'R85', 'R90'];

// Réglages de l'onglet gardés par nœud (localStorage), comme les autres onglets FB.
// Les débits et températures reçus de la combustion n'y sont pas : ils sont relus à chaque calcul.
const PARAMS_ENREGISTRES = [
  'NombreFour', 'Modele', 'DiametreVouteKey', 'DiametreTrous_mm', 'NbTrousImpose', 'TempNiveauVoute_C',
  'NeutralisationCentre', 'DiametreFreeboardCustom_m', 'DiametreVouteCustom_m', 'NrTuyereCustom',
  'PressionVouteDefaut_mmCe', 'VitesseReelleTuyere_ms',
];
const cleReglages = (nodeId) => `voute_FB${nodeId ? `_${nodeId}` : ''}`;
const lireReglages = (nodeId) => {
  try {
    return JSON.parse(localStorage.getItem(cleReglages(nodeId))) || {};
  } catch {
    return {};
  }
};

function computeCalculs(params) {
  const NombreFour = Number(params.NombreFour) || 1;
  const DebitVolFumeesHumide_Nm3hFour = (Number(params.DebitVolFumeesHumide_Nm3hFour) || 0) / NombreFour;
  const VolTotalAirInstrumentation_Nm3h = Number(params.VolTotalAirInstrumentation_Nm3h) || 0;
  const TempFreeboard_C = Number(params.TempFreeboard_C) || 870;
  const PressionFreeboard_mmCe = 0;
  const DebitFumeesHumides_m3hFour = calculDebitPT(DebitVolFumeesHumide_Nm3hFour, PressionFreeboard_mmCe, TempFreeboard_C);
  // 20 % de l'air d'instrumentation est injecté en haut du four — ramené à un four
  const VolAirInstr20PctHautFour_Nm3h = calculDebitPT(0.2 * VolTotalAirInstrumentation_Nm3h / NombreFour, PressionFreeboard_mmCe, TempFreeboard_C);

  const Modele = params.Modele;
  const reacteur = Modele === HORS_STD
    ? { DiametreFreeboard: Number(params.DiametreFreeboardCustom_m) || 0 }
    : REACTEURS[Modele];
  if (!reacteur || !(reacteur.DiametreFreeboard > 0)) return null;

  const voute = params.DiametreVouteKey === HORS_STD
    ? { DiametreVoute: Number(params.DiametreVouteCustom_m) || 0, NrTuyere: Math.round(Number(params.NrTuyereCustom) || 0) }
    : VOUTES[params.DiametreVouteKey];
  if (!voute || !(voute.DiametreVoute > 0) || !(voute.NrTuyere > 0)) return null;

  const DiametreFreeboard_m = reacteur.DiametreFreeboard;
  const VitesseReelleFour_ms =
    (DebitFumeesHumides_m3hFour - VolAirInstr20PctHautFour_Nm3h) /
    (Math.PI * 0.25 * Math.pow(DiametreFreeboard_m, 2)) /
    3600;

  // Neutralisation du centre : 10 % des tuyères neutralisées et 10 % de surface de voûte inactive
  const NeutralisationCentre = params.NeutralisationCentre === true;
  const NbrTuyeresTotal = voute.NrTuyere;
  const NbrTuyeresNeutral = NeutralisationCentre ? Math.round(NbrTuyeresTotal * 0.1) : 0;
  const NbrTuyeres = NbrTuyeresTotal - NbrTuyeresNeutral;

  const PressionVouteDefaut_mmCe = Number(params.PressionVouteDefaut_mmCe) || 2000;
  const DiametreTrous_mm = Number(params.DiametreTrous_mm) || 5;
  // Nombre de trous par tuyère imposé (comme la saisie de Pyrofluid, 22 par défaut, 30 au plus) ;
  // vide ou 0 = calculé à partir de la vitesse tuyère cible. Imposé, il fixe la vitesse réelle des tuyères.
  const NbTrousImpose = Math.min(NB_TROUS_MAX, Math.max(0, Math.round(Number(
    params.NbTrousImpose === undefined ? NB_TROUS_DEFAUT : params.NbTrousImpose) || 0)));
  const nbTrous = (surfaceCible_m2) => (NbTrousImpose > 0
    ? NbTrousImpose
    : Math.min(NB_TROUS_MAX, Math.max(1, Math.round((4 * surfaceCible_m2) / (Math.PI * Math.pow(DiametreTrous_mm / 1000, 2))))));
  const DiametreVoute_m = voute.DiametreVoute;
  const TempEntreeBoiteVent_C = Number(params.TempEntreeBoiteVent_C);
  // Débit d'air ramené à un four (le débit reçu de la combustion est le total)
  const VolAirEntreeBoiteVent_Nm3h = (Number(params.VolAirEntreeBoiteVent_Nm3h) || 0) / NombreFour;
  const TempNiveauVoute_C = Number(params.TempNiveauVoute_C) || 720;
  const DebitAirReelBoiteVentM3h_init_m3h = calculDebitPT(VolAirEntreeBoiteVent_Nm3h, PressionVouteDefaut_mmCe, TempEntreeBoiteVent_C);

  const VitesseTuyereCible_ms = Number(params.VitesseReelleTuyere_ms) || 90;
  let VitesseReelleTuyere_ms = VitesseTuyereCible_ms;

  // Iteration 1
  let PDC_Voute_Iter1 = Calcul_DH_Voute(PressionVouteDefaut_mmCe, TempEntreeBoiteVent_C, VitesseReelleTuyere_ms);
  let PressionVoute_mmCe = PressionVouteDefaut_mmCe - PDC_Voute_Iter1 * 1000;
  let DebitAirReelBoiteVent_m3h = calculDebitPT(VolAirEntreeBoiteVent_Nm3h, PressionVoute_mmCe, TempNiveauVoute_C);

  const SurfaceVoute_m2 = (Math.PI * Math.pow(DiametreVoute_m, 2)) / 4;
  const SurfaceVouteActive_m2 = NeutralisationCentre ? SurfaceVoute_m2 * 0.9 : SurfaceVoute_m2;

  let DebitAirReelBoiteVentM3h_m3s = DebitAirReelBoiteVent_m3h / 3600;
  const DiametreVouteCalcule_m = Math.pow((4 * DebitAirReelBoiteVentM3h_m3s) / Math.PI, 0.5);

  let DebitReelTuyeres_m3s = DebitAirReelBoiteVentM3h_init_m3h / 3600 / NbrTuyeres;
  let SurfaceTuyeresReelle_m2 = DebitReelTuyeres_m3s / VitesseTuyereCible_ms;
  // Nombre de trous qu'on aurait sans imposition (affiché comme repère)
  // Arrondi au plus proche, au moins 1 (Pyrofluid : Math.Round, NTrous = 0 refusé)
  const NbTrousCalcule = Math.min(NB_TROUS_MAX, Math.max(1, Math.round((4 * SurfaceTuyeresReelle_m2) / (Math.PI * Math.pow(DiametreTrous_mm / 1000, 2)))));
  let nb_de_trous = nbTrous(SurfaceTuyeresReelle_m2);
  SurfaceTuyeresReelle_m2 = (nb_de_trous * Math.PI * Math.pow(DiametreTrous_mm / 1000, 2)) / 4;
  VitesseReelleTuyere_ms = SurfaceTuyeresReelle_m2 > 0 ? DebitReelTuyeres_m3s / SurfaceTuyeresReelle_m2 : 0;

  const PDC_Voute_Iter1_saved = PDC_Voute_Iter1;
  const PressionVoute_Iter1_mmCe = PressionVoute_mmCe;
  const DebitAirReelBoiteVentIter1_m3h = DebitAirReelBoiteVent_m3h;
  const DebitAirReelBoiteVentIter1_m3s = DebitAirReelBoiteVentIter1_m3h / 3600;
  const DebitReelTuyeresIter1_m3s = DebitReelTuyeres_m3s;
  const SurfaceTuyeresReelleIter1_m2 = SurfaceTuyeresReelle_m2;
  const NbTrousIter1 = nb_de_trous;
  const VitesseReelleTuyereIter1_ms = VitesseReelleTuyere_ms;

  // Iteration 2
  PDC_Voute_Iter1 = Calcul_DH_Voute(PressionVouteDefaut_mmCe, TempEntreeBoiteVent_C, VitesseReelleTuyere_ms);
  PressionVoute_mmCe = PressionVouteDefaut_mmCe - PDC_Voute_Iter1 * 1000;
  DebitAirReelBoiteVent_m3h = calculDebitPT(VolAirEntreeBoiteVent_Nm3h, PressionVoute_mmCe, TempNiveauVoute_C);
  DebitAirReelBoiteVentM3h_m3s = DebitAirReelBoiteVent_m3h / 3600;
  DebitReelTuyeres_m3s = DebitAirReelBoiteVentM3h_init_m3h / 3600 / NbrTuyeres;
  SurfaceTuyeresReelle_m2 = DebitReelTuyeres_m3s / VitesseTuyereCible_ms;
  nb_de_trous = nbTrous(SurfaceTuyeresReelle_m2);
  SurfaceTuyeresReelle_m2 = (nb_de_trous * Math.PI * Math.pow(DiametreTrous_mm / 1000, 2)) / 4;
  VitesseReelleTuyere_ms = SurfaceTuyeresReelle_m2 > 0 ? DebitReelTuyeres_m3s / SurfaceTuyeresReelle_m2 : 0;
  const PressionFreeboard = PFreeBoard(PressionVouteDefaut_mmCe, PDC_Voute_Iter1);
  const DebitAirReelBoiteVentIter2_m3s = DebitAirReelBoiteVent_m3h / 3600;
  const VitesseVoute2_ms = SurfaceVouteActive_m2 > 0 ? DebitAirReelBoiteVent_m3h / 3600 / SurfaceVouteActive_m2 : 0;

  return {
    NombreFour,
    DebitVolFumeesHumide_Nm3hFour,
    VolTotalAirInstrumentation_Nm3h,
    DiametreTrous_mm,
    NbTrousImpose: NbTrousImpose > 0 ? NbTrousImpose : '',
    NbTrousCalcule,
    TempNiveauVoute_C,
    NeutralisationCentre,
    TempFreeboard_C,
    PressionFreeboard_mmCe,
    PressionVouteDefaut_mmCe,
    TempEntreeBoiteVent_C,
    VolAirEntreeBoiteVent_Nm3h,
    Modele,
    DiametreVouteKey: params.DiametreVouteKey,
    DiametreFreeboard_m,
    DiametreVoute_m,
    DebitFumeesHumides_m3hFour,
    VolAirInstr20PctHautFour_Nm3h,
    VitesseReelleFour_ms,
    NbrTuyeresTotal,
    NbrTuyeresNeutral,
    NbrTuyeres,
    SurfaceVoute_m2,
    SurfaceVouteActive_m2,
    DiametreFreeboardCustom_m: params.DiametreFreeboardCustom_m,
    DiametreVouteCustom_m: params.DiametreVouteCustom_m,
    NrTuyereCustom: params.NrTuyereCustom,
    DiametreVouteCalcule_m,
    DebitAirReelBoiteVentM3h_init_m3h,
    PDC_Voute_Iter1: PDC_Voute_Iter1_saved,
    PressionVoute_Iter1_mmCe,
    DebitAirReelBoiteVentIter1_m3h,
    DebitAirReelBoiteVentIter1_m3s,
    DebitReelTuyeresIter1_m3s,
    SurfaceTuyeresReelleIter1_m2,
    NbTrousIter1,
    VitesseReelleTuyereIter1_ms,
    PDC_Voute_Iter2: PDC_Voute_Iter1,
    PressionVoute_Iter2_mmCe: PressionVoute_mmCe,
    DebitAirReelBoiteVentIter2_m3h: DebitAirReelBoiteVent_m3h,
    DebitAirReelBoiteVentIter2_m3s,
    VitesseVoute2_ms,
    DebitReelTuyeresIter2_m3s: DebitReelTuyeres_m3s,
    SurfaceTuyeresReelleIter2_m2: SurfaceTuyeresReelle_m2,
    NbTrousIter2: nb_de_trous,
    VitesseReelleTuyereIter2_ms: VitesseReelleTuyere_ms,
    VitesseTuyereCible_ms,
    PressionFreeboard,
  };
}

// Auto size : premier ensemble (nombre de fours croissant, puis taille croissante) dont la vitesse à la
// voûte et la charge en eau sont dans les plages. Si aucun ne convient (débit hors gamme ou entre deux
// tailles), la taille la plus proche de la plage est retenue, avec le moins de fours possible
// (`trouve: false`).
// Retourne null tant que la combustion n'a pas donné de débit d'air.
function dimensionnerAuto(params, EauExtraite_kg_h, maxModele, maxNombreFour) {
  if (!(Number(params.VolAirEntreeBoiteVent_Nm3h) > 0)) return null;
  const maxIdx = REACTEUR_AUTO_ORDER.indexOf(maxModele);
  const modeles = maxIdx >= 0 ? REACTEUR_AUTO_ORDER.slice(0, maxIdx + 1) : REACTEUR_AUTO_ORDER;
  const nMax = Math.max(1, parseInt(maxNombreFour, 10) || 20);

  const meilleur = (x, y) => {
    if (!x || !y) return x || y;
    if (x.eauOk !== y.eauOk) return x.eauOk ? x : y;
    return y.ecart < x.ecart ? y : x;
  };
  let repli = null;   // plus proche, avec le premier nombre de fours suffisant
  let proche = null;  // plus proche, tous nombres de fours confondus
  for (let n = 1; n <= nMax; n++) {
    let procheN = null;
    let suffisant = false;
    for (const Modele of modeles) {
      const DiametreVouteKey = REACTEUR_DEFAULT_VOUTE[Modele];
      // Nouvelle voûte / nouveau nombre de fours : nombre de trous recalculé (comme Pyrofluid)
      const r = computeCalculs({ ...params, NombreFour: String(n), Modele, DiametreVouteKey, NbTrousImpose: '' });
      const v = r?.VitesseVoute2_ms;
      // Four très sous-dimensionné : pression sous la voûte non physique, débit réel négatif
      if (!(v > 0) || !Number.isFinite(v)) continue;

      const eauOk = EauExtraite_kg_h / n / r.SurfaceVoute_m2 <= CHARGE_EAU_MAX;
      const vMaxOk = vitesseTronquee(v) <= VITESSE_VOUTE_MAX;
      const taille = { NombreFour: String(n), Modele, DiametreVouteKey, NbTrousImpose: String(r.NbTrousCalcule) };
      if (eauOk && vMaxOk && vitesseTronquee(v) >= VITESSE_VOUTE_MIN) return { ...taille, trouve: true };

      suffisant = suffisant || (eauOk && vMaxOk);
      const ecart = v < VITESSE_VOUTE_MIN ? Math.log(VITESSE_VOUTE_MIN / v) : Math.log(Math.max(1, v / VITESSE_VOUTE_MAX));
      procheN = meilleur(procheN, { taille, eauOk, ecart });
    }
    proche = meilleur(proche, procheN);
    if (suffisant && !repli) repli = procheN;
  }
  const retenu = repli || proche;
  return retenu ? { ...retenu.taille, trouve: false } : null;
}

const DimensionnementTab = ({ innerData = {}, innerDataTick, onDataChange, currentLanguage = 'fr', nodeId }) => {
  void innerDataTick;

  const languageCode = getLanguageCode(currentLanguage);
  const t = (key) => translations[languageCode]?.[key] || translations['fr']?.[key] || key;

  const [reglages] = useState(() => lireReglages(nodeId));

  // Valeurs saisies. `parametres` (plus bas) = valeurs utilisées : taille de l'Auto size s'il est actif.
  const [saisie, setSaisie] = useState({
    NombreFour: '1',
    Modele: 'R36',
    DiametreVouteKey: '2.258',
    DiametreTrous_mm: '5',
    // Jamais réglé → 22 (Pyrofluid) ; vidé par l'utilisateur ('') → calculé
    NbTrousImpose: String(NB_TROUS_DEFAUT),
    TempNiveauVoute_C: '720',
    NeutralisationCentre: false,
    DiametreFreeboardCustom_m: '3.8',
    DiametreVouteCustom_m: '2.34',
    NrTuyereCustom: '68',
    PressionVouteDefaut_mmCe: '2000',
    VitesseReelleTuyere_ms: '90',
    ...reglages.params,
    PressionFreeboard_mmCe: '0',
    DebitVolFumeesHumide_Nm3hFour: innerData?.FG_wet_Nm3_h ?? 0,
    VolTotalAirInstrumentation_Nm3h: innerData?.Volume_air_balayage ?? 0,
    TempFreeboard_C: innerData?.Temp_fumee_voute_C ?? 870,
    TempEntreeBoiteVent_C: innerData?.Tair_ap_prechauffe_C ?? 0,
    VolAirEntreeBoiteVent_Nm3h: innerData?.Q_air_comb_tot_Nm3_h ?? 0,
  });

  // Auto size : actif par défaut, reste actif (enregistré avec le nœud) jusqu'à ce qu'on le coupe
  // ou qu'on choisisse soi-même le four, la voûte ou le nombre de fours.
  const [autoSize, setAutoSize] = useState(reglages.autoSize !== false);
  const [maxModele, setMaxModele] = useState(reglages.maxModele ?? 'R90');
  const [maxNombreFour, setMaxNombreFour] = useState(reglages.maxNombreFour ?? '20');
  // Nombre de trous saisi pendant l'Auto size : gardé tant que la taille trouvée ne change pas
  const [trousSaisis, setTrousSaisis] = useState(reglages.trousSaisis ?? null);

  useEffect(() => {
    setSaisie((prev) => ({
      ...prev,
      DebitVolFumeesHumide_Nm3hFour: innerData?.FG_wet_Nm3_h ?? prev.DebitVolFumeesHumide_Nm3hFour,
      VolTotalAirInstrumentation_Nm3h: innerData?.Volume_air_balayage ?? prev.VolTotalAirInstrumentation_Nm3h,
      TempFreeboard_C: innerData?.Temp_fumee_voute_C ?? prev.TempFreeboard_C,
      // Entrées de boîte à vent : suivent la combustion (elles n'étaient lues qu'à l'ouverture de l'onglet)
      TempEntreeBoiteVent_C: innerData?.Tair_ap_prechauffe_C ?? prev.TempEntreeBoiteVent_C,
      VolAirEntreeBoiteVent_Nm3h: innerData?.Q_air_comb_tot_Nm3_h ?? prev.VolAirEntreeBoiteVent_Nm3h,
    }));
  }, [innerData?.FG_wet_Nm3_h, innerData?.Volume_air_balayage, innerData?.Temp_fumee_voute_C,
    innerData?.Tair_ap_prechauffe_C, innerData?.Q_air_comb_tot_Nm3_h]);

  // Calcul direct (au plus 11 tailles × max fours) : la taille suit le débit d'air et la charge en eau
  const EauExtraite_kg_h = Number(innerData?.EauExtraite_kg_h) || 0;
  const taille = useMemo(
    () => (autoSize ? dimensionnerAuto(saisie, EauExtraite_kg_h, maxModele, maxNombreFour) : null),
    [autoSize, saisie, EauExtraite_kg_h, maxModele, maxNombreFour],
  );
  const cleTaille = taille ? `${taille.NombreFour}|${taille.DiametreVouteKey}` : null;

  const parametres = useMemo(() => {
    if (!taille) return saisie;
    return {
      ...saisie,
      NombreFour: taille.NombreFour,
      Modele: taille.Modele,
      DiametreVouteKey: taille.DiametreVouteKey,
      NbTrousImpose: trousSaisis?.cle === cleTaille ? trousSaisis.valeur : taille.NbTrousImpose,
    };
  }, [saisie, taille, cleTaille, trousSaisis]);

  const calculsComplets = useMemo(() => computeCalculs(parametres), [parametres]);

  useEffect(() => {
    try {
      localStorage.setItem(cleReglages(nodeId), JSON.stringify({
        autoSize, maxModele, maxNombreFour, trousSaisis,
        params: Object.fromEntries(PARAMS_ENREGISTRES.map((k) => [k, saisie[k]])),
      }));
    } catch (e) {
      console.warn('Réglages de la voûte non enregistrés', e);
    }
  }, [nodeId, autoSize, maxModele, maxNombreFour, trousSaisis, saisie]);

  useEffect(() => {
    if (!calculsComplets || !onDataChange) return;
    onDataChange({
      ...calculsComplets,
      DiametreFreeboard: calculsComplets.DiametreFreeboard_m,
      DiametreVoute: calculsComplets.DiametreVoute_m,
      NrTuyereTotal: calculsComplets.NbrTuyeresTotal,
      Pression_Freeboard: calculsComplets.PressionFreeboard,
    });
  }, [calculsComplets, onDataChange]);

  const handleToggleAutoSize = () => {
    // Coupé : les dimensions trouvées restent affichées et deviennent modifiables
    if (autoSize) setSaisie(parametres);
    setTrousSaisis(null);
    setAutoSize(!autoSize);
  };

  const handleParametreChange = (key, value) => {
    if (key === 'NbTrousImpose' && taille) {
      setTrousSaisis({ cle: cleTaille, valeur: value });
      return;
    }
    const choixTaille = ['NombreFour', 'Modele', 'DiametreVouteKey'].includes(key);
    // En choisissant une dimension, on part des valeurs affichées ; sinon la saisie seule change
    const next = { ...(choixTaille ? parametres : saisie), [key]: value };
    if (CLES_RECALCUL_TROUS.includes(key)) {
      const r = computeCalculs({ ...next, NbTrousImpose: '' });
      if (r && r.NbTrousCalcule > 0) next.NbTrousImpose = String(r.NbTrousCalcule);
    }
    setSaisie(next);
    if (choixTaille) {
      setAutoSize(false);
      setTrousSaisis(null);
    }
  };

  const handleModeleChange = (modele) => {
    const voute = modele === HORS_STD ? HORS_STD : REACTEUR_DEFAULT_VOUTE[modele];
    setSaisie({ ...parametres, Modele: modele, ...(voute ? { DiametreVouteKey: voute } : {}) });
    setAutoSize(false);
    setTrousSaisis(null);
  };

  const inputStyle = {
    width: '100%',
    padding: '8px',
    border: '1px solid #ddd',
    borderRadius: '4px',
    fontSize: '13px',
  };
  const readOnlyStyle = {
    ...inputStyle,
    backgroundColor: '#f3f4f6',
    fontWeight: 'bold',
    color: '#374151',
  };
  const labelStyle = {
    display: 'block',
    color: '#374151',
    fontWeight: '600',
    fontSize: '13px',
    marginBottom: '6px',
  };

  const toggleBtnBase = {
    padding: '5px 14px',
    borderRadius: '20px',
    border: 'none',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    flexShrink: 0,
  };
  const toggleBtnOff      = { ...toggleBtnBase, background: '#e5e7eb', color: '#374151' };
  const toggleBtnOn       = { ...toggleBtnBase, background: '#10b981', color: 'white' };

  return (
    <div style={{ padding: '20px', maxWidth: '1400px', margin: '0 auto' }}>
      <h1 style={{ color: '#1a202c' }}>🔄 {t('Dimensionnement') || 'Dimensionnement'}</h1>

      <div
        style={{
          background: 'white',
          padding: '20px',
          borderRadius: '8px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
          marginBottom: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
          <h2 style={{ color: '#1a202c', fontSize: '20px', margin: 0 }}>
            🔥 {t('Paramètres du Four') || 'Paramètres du Four'}
          </h2>
          <button onClick={handleToggleAutoSize} style={autoSize ? toggleBtnOn : toggleBtnOff} aria-pressed={autoSize}>
            {autoSize ? '✓ Auto size' : 'Auto size'}
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '12px', color: '#6b7280', fontWeight: '600', whiteSpace: 'nowrap' }}>{t('max modèle')}</span>
            <select
              value={maxModele}
              onChange={(e) => setMaxModele(e.target.value)}
              style={{
                padding: '5px 8px',
                borderRadius: '20px',
                border: '1px solid #d1d5db',
                fontSize: '13px',
                fontWeight: '600',
                cursor: 'pointer',
                background: 'white',
                color: '#374151',
              }}
            >
              {REACTEUR_AUTO_ORDER.map((key) => (
                <option key={key} value={key}>{key}</option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '12px', color: '#6b7280', fontWeight: '600', whiteSpace: 'nowrap' }}>{t('max fours')}</span>
            <input
              type="number"
              min="1"
              max="99"
              value={maxNombreFour}
              onChange={(e) => setMaxNombreFour(e.target.value)}
              style={{
                width: '60px',
                padding: '5px 8px',
                borderRadius: '20px',
                border: '1px solid #d1d5db',
                fontSize: '13px',
                fontWeight: '600',
                textAlign: 'center',
                background: 'white',
                color: '#374151',
              }}
            />
          </div>
          {taille && (
            <span style={{ fontSize: '12px', color: taille.trouve ? '#059669' : '#dc2626', fontWeight: '600' }}>
              → <bdi dir="ltr">{taille.NombreFour} × {taille.Modele}</bdi>
              {!taille.trouve && <> ⚠ {t('Aucune taille standard dans les plages : la plus proche est retenue')}</>}
            </span>
          )}
        </div>
        {autoSize && (
          <div style={{ fontSize: '12px', color: '#6b7280', margin: '-12px 0 18px' }}>
            {t('Auto size actif : la taille du four suit le débit. Choisir le four, la voûte ou le nombre de fours le désactive.')}
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '25px 20px', alignItems: 'start' }}>
          <div>
            <label style={labelStyle}>{t('Nombre de four')}</label>
            <input
              type="number"
              min="1"
              value={parametres.NombreFour}
              onChange={(e) => handleParametreChange('NombreFour', e.target.value)}
              style={inputStyle}
            />
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <label style={labelStyle}>{t('Modèle et diamètre du réacteur') || 'Modèle et diamètre du réacteur'}</label>
            <select
              value={parametres.Modele}
              onChange={(e) => handleModeleChange(e.target.value)}
              style={{ ...inputStyle, cursor: 'pointer' }}
            >
              {Object.keys(REACTEURS).map((key) => (
                <option key={key} value={key}>
                  {key} — Ø freeboard {REACTEURS[key].DiametreFreeboard} m
                </option>
              ))}
              <option value={HORS_STD}>{t('Hors standard (saisie libre)')}</option>
            </select>
          </div>
          {parametres.Modele === HORS_STD && (
            <div>
              <label style={labelStyle}>{t('Ø freeboard hors standard [m]')}</label>
              <input type="number" min="0" step="0.01" value={parametres.DiametreFreeboardCustom_m}
                onChange={(e) => handleParametreChange('DiametreFreeboardCustom_m', e.target.value)} style={inputStyle} />
            </div>
          )}
          <div>
            <label style={labelStyle}>{t('Débit Fumées Humide') || 'Débit Fumées Humide'} [Nm³/h/Four]</label>
            <input
              type="text"
              value={Math.round(parametres.DebitVolFumeesHumide_Nm3hFour)}
              readOnly
              style={readOnlyStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>{t('Debit air sec instrumentation') || 'Debit air sec instrumentation'} [Nm³/h]</label>
            <input
              type="text"
              value={Math.round(parametres.VolTotalAirInstrumentation_Nm3h)}
              readOnly
              style={readOnlyStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>
              {t('Température Freeboard') || 'Température Freeboard'} [°C]
            </label>
            <input
              type="text"
              value={`${parametres.TempFreeboard_C} °C`}
              readOnly
              style={readOnlyStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>{t('Débit Fumées Humides') || 'Débit Fumées Humides'} [m³/h/Four]</label>
            <input
              type="text"
              value={calculsComplets ? fmt(calculsComplets.DebitFumeesHumides_m3hFour) : '-'}
              readOnly
              style={readOnlyStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>{t('Débit air instrumentation 20% haut du four [Nm³/h]')}</label>
            <input
              type="text"
              value={calculsComplets ? fmt(calculsComplets.VolAirInstr20PctHautFour_Nm3h) : '-'}
              readOnly
              style={readOnlyStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>{t('Vitesse réelle four [m/s]')}</label>
            <input
              type="text"
              value={calculsComplets ? fmt(calculsComplets.VitesseReelleFour_ms, 3) : '-'}
              readOnly
              style={readOnlyStyle}
            />
          </div>
        </div>
      </div>

      <div
        style={{
          background: 'white',
          padding: '20px',
          borderRadius: '8px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
          marginBottom: '20px',
        }}
      >
        <h2 style={{ color: '#1a202c', fontSize: '20px', marginBottom: '20px' }}>
          ⚙️ {t('Paramètres voute') || 'Paramètres voute'}
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '20px' }}>
          <div>
            <label style={labelStyle}>{t('Diamètre Voûte')}</label>
            <select
              value={parametres.DiametreVouteKey}
              onChange={(e) => handleParametreChange('DiametreVouteKey', e.target.value)}
              style={{ ...inputStyle, cursor: 'pointer' }}
            >
              {Object.keys(VOUTES).map((key) => (
                <option key={key} value={key}>
                  {t('Ø voûte')} {VOUTES[key].DiametreVoute} m — {VOUTES[key].NrTuyere} {t('tuyères')}
                </option>
              ))}
              <option value={HORS_STD}>{t('Hors standard (saisie libre)')}</option>
            </select>
          </div>
          {parametres.DiametreVouteKey === HORS_STD ? (
            <>
              <div>
                <label style={labelStyle}>{t('Ø voûte hors standard [m]')}</label>
                <input type="number" min="0" step="0.001" value={parametres.DiametreVouteCustom_m}
                  onChange={(e) => handleParametreChange('DiametreVouteCustom_m', e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>{t('Nombre de tuyères')}</label>
                <input type="number" min="1" step="1" value={parametres.NrTuyereCustom}
                  onChange={(e) => handleParametreChange('NrTuyereCustom', e.target.value)} style={inputStyle} />
              </div>
            </>
          ) : (
            <div>
              <label style={labelStyle}>{t('Nombre de tuyères')}</label>
              <input
                type="text"
                value={VOUTES[parametres.DiametreVouteKey]?.NrTuyere ?? '-'}
                readOnly
                style={readOnlyStyle}
              />
            </div>
          )}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '25px 20px', alignItems: 'start', marginTop: '20px' }}>
          <div>
            <label style={labelStyle}>{t('Neutralisation du centre')}</label>
            <select
              value={parametres.NeutralisationCentre ? 'true' : 'false'}
              onChange={(e) => handleParametreChange('NeutralisationCentre', e.target.value === 'true')}
              style={inputStyle}
            >
              <option value="true">{t('Oui')} (10 %)</option>
              <option value="false">{t('Non')}</option>
            </select>
          </div>
          <div>
            <label style={labelStyle}>{t('Diametre des trous [mm]')}</label>
            <input
              type="number"
              min="1"
              step="0.1"
              value={parametres.DiametreTrous_mm}
              onChange={(e) => handleParametreChange('DiametreTrous_mm', e.target.value)}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>{t('Nombre de trous par tuyère')}</label>
            <input
              type="number"
              min="0"
              max={NB_TROUS_MAX}
              step="1"
              value={parametres.NbTrousImpose}
              placeholder={calculsComplets ? `${t('Calculé')} : ${calculsComplets.NbTrousCalcule}` : t('Calculé')}
              onChange={(e) => handleParametreChange('NbTrousImpose', e.target.value)}
              style={inputStyle}
            />
            <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '4px' }}>
              {t('Vide : calculé à partir de la vitesse tuyère cible')} · {t('Pyrofluid : 22 par défaut, 30 au plus')} · {t('Recalculé quand on change la voûte ou le nombre de fours')}
            </div>
          </div>
          {[
            { label: t('Temperature Entree Boite à Vent [°C]'), key: 'TempEntreeBoiteVent_C', step: '10', readOnly: true },
            { label: 'Temperature Niveau Voute [°C]', key: 'TempNiveauVoute_C', step: '10' },
            { label: t('Pression niveau Voute par Defaut [mmCE]'), key: 'PressionVouteDefaut_mmCe', step: '100' },
            { label: t('Débit Air humide Entree Boite à Vent [Nm3/h]'), key: 'VolAirEntreeBoiteVent_Nm3h', step: '10', decimals: 2, readOnly: true },
            { label: 'Vitesse Reelle Tuyere [m/s]', key: 'VitesseReelleTuyere_ms', step: '1' },
          ].map(({ label, key, step, decimals, readOnly }) => (
            <div key={key}>
              <label style={labelStyle}>{t(label)}</label>
              <input
                type={readOnly ? 'text' : 'number'}
                min="0"
                step={step}
                value={decimals !== undefined ? Number(parametres[key]).toFixed(decimals) : parametres[key]}
                readOnly={readOnly}
                onChange={readOnly ? undefined : (e) => handleParametreChange(key, e.target.value)}
                style={readOnly ? readOnlyStyle : inputStyle}
              />
            </div>
          ))}
        </div>
      </div>

      {calculsComplets && (
        <div
          style={{
            background: 'white',
            padding: '20px',
            borderRadius: '8px',
            boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
            marginBottom: '20px',
          }}
        >
          <h2 style={{ color: '#1a202c', fontSize: '20px', marginBottom: '20px' }}>
            🔄 {t('Résultats') || 'Résultats'} - {t('PREMIÈRE ITÉRATION') || 'PREMIÈRE ITÉRATION'}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '25px 20px', alignItems: 'start' }}>
            {[
              { label: 'PDC Voute Iter1 [mmCE]', val: fmt(calculsComplets.PDC_Voute_Iter1, 4), bg: '#fef3c7' },
              {
                label: 'Pression Voute Iter1 [mmCE]',
                val: fmt(calculsComplets.PressionVoute_Iter1_mmCe),
                bg: '#fef3c7',
              },
              {
                label: t('Debit air reel boite à vent Iter1 [m3/h]'),
                val: fmt(calculsComplets.DebitAirReelBoiteVentIter1_m3h),
                bg: '#fef3c7',
              },
              {
                label: t('Debit air reel boite à vent Iter1 [m3/s]'),
                val: fmt(calculsComplets.DebitAirReelBoiteVentIter1_m3s, 4),
                bg: '#fef3c7',
              },
              {
                label: 'Debit reel tuyeres Iter 1 [m3/s]',
                val: fmt(calculsComplets.DebitReelTuyeresIter1_m3s, 4),
                bg: '#dcfce7',
              },
              { label: t('Nombre de trous iter 1'), val: calculsComplets.NbTrousIter1, bg: '#dcfce7' },
              {
                label: 'Surface Tuyeres Reelle Iter1 [m2]',
                val: fmt(calculsComplets.SurfaceTuyeresReelleIter1_m2, 6),
                bg: '#dcfce7',
              },
              {
                label: 'Vitesse reelle tuyere Iter1 [m/s]',
                val: fmt(calculsComplets.VitesseReelleTuyereIter1_ms),
                bg: '#e0e7ff',
              },
            ].map(({ label, val, bg }) => (
              <div key={label}>
                <label style={labelStyle}>{t(label)}</label>
                <input type="text" value={val} readOnly style={{ ...readOnlyStyle, backgroundColor: bg }} />
              </div>
            ))}
          </div>
        </div>
      )}

      {calculsComplets && (
        <div
          style={{
            background: 'white',
            padding: '20px',
            borderRadius: '8px',
            boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
            marginBottom: '20px',
          }}
        >
          <h2 style={{ color: '#1a202c', fontSize: '20px', marginBottom: '20px' }}>
            🔄 {t('Résultats') || 'Résultats'} - {t('DEUXIÈME ITÉRATION (CONVERGE)') || 'DEUXIÈME ITÉRATION (CONVERGE)'}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '25px 20px', alignItems: 'start' }}>
            {[
              { label: 'PDC Voute Iter2 [mmCE]', val: fmt(calculsComplets.PDC_Voute_Iter2, 4), bg: '#fed7aa' },
              {
                label: 'Pression Voute Iter2 [mmCE]',
                val: fmt(calculsComplets.PressionVoute_Iter2_mmCe),
                bg: '#fed7aa',
              },
              {
                label: t('Debit air reel boite à vent Iter2 [m3/h]'),
                val: fmt(calculsComplets.DebitAirReelBoiteVentIter2_m3h),
                bg: '#fed7aa',
              },
              {
                label: t('Debit air reel boite à vent Iter2 [m3/s]'),
                val: fmt(calculsComplets.DebitAirReelBoiteVentIter2_m3s, 4),
                bg: '#fed7aa',
              },
              {
                label: 'Debit reel tuyeres Iter 2 [m3/s]',
                val: fmt(calculsComplets.DebitReelTuyeresIter2_m3s, 4),
                bg: '#bbf7d0',
              },
              { label: t('Nombre de trous iter 2'), val: calculsComplets.NbTrousIter2, bg: '#bbf7d0' },
              {
                label: 'Surface Tuyeres Reelle Iter2 [m2]',
                val: fmt(calculsComplets.SurfaceTuyeresReelleIter2_m2, 6),
                bg: '#bbf7d0',
              },
              {
                label: 'Surface voute [m2]',
                val: fmt(calculsComplets.SurfaceVoute_m2, 4),
                bg: '#bbf7d0',
              },
              {
                label: 'Vitesse voute 2 [m/s]',
                val: fmt(calculsComplets.VitesseVoute2_ms, 4),
                bg: '#ddd6fe',
              },
              {
                label: 'Vitesse reelle tuyere Iter2 [m/s]',
                val: fmt(calculsComplets.VitesseReelleTuyereIter2_ms),
                bg: '#ddd6fe',
              },
            ].map(({ label, val, bg }) => (
              <div key={label}>
                <label style={labelStyle}>{t(label)}</label>
                <input type="text" value={val} readOnly style={{ ...readOnlyStyle, backgroundColor: bg }} />
              </div>
            ))}
            <div>
              <label style={labelStyle}>{t('Pression finale freeboard [mmCE]')}</label>
              <input
                type="text"
                value={fmt(calculsComplets.PressionFreeboard)}
                readOnly
                style={{ ...readOnlyStyle, backgroundColor: '#ddd6fe' }}
              />
            </div>
          </div>

          <div
            style={{
              marginTop: '20px',
              padding: '15px',
              background: 'linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)',
              border: '2px solid #3b82f6',
              borderRadius: '8px',
            }}
          >
            <h4 style={{ color: '#1e40af', marginBottom: '10px', fontSize: '15px', fontWeight: '600' }}>
              📊 {t('Résumé Final') || 'Résumé Final'} - {t('Dimensionnement Réacteur') || 'Dimensionnement Réacteur'}
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '15px', fontSize: '13px', color: '#1e40af' }}>
              {[
                { label: t('Modèle'), val: parametres.Modele },
                { label: 'NbrTuyeres Actives', val: calculsComplets.NbrTuyeres },
                { label: t('NbTrous/Tuyère'), val: calculsComplets.NbTrousIter2 },
                { label: 'VitesseReelleTuyere [m/s]', val: fmt(calculsComplets.VitesseReelleTuyereIter2_ms, 1) },
                { label: 'Pression finale freeboard [mmCE]', val: fmt(calculsComplets.PressionFreeboard, 2) },
                (() => {
                  const v = calculsComplets.VitesseVoute2_ms;
                  const v1dec = vitesseTronquee(v);
                  const alerte = v > 0 && (v1dec < VITESSE_VOUTE_MIN || v1dec > VITESSE_VOUTE_MAX) ? t('Hors plage [0.8 – 1.1 m/s]').replace('0.8', String(VITESSE_VOUTE_MIN)).replace('1.1', String(VITESSE_VOUTE_MAX)) : null;
                  return { label: 'Vitesse voute 2 [m/s]', val: fmt(v, 4), alerte };
                })(),
                {
                  label: t('Charge MS théorique du radier [kg MS/h/m²]'),
                  val: calculsComplets.SurfaceVoute_m2 > 0 ? fmt((innerData?.MS_kg_h ?? 0) / calculsComplets.NombreFour / calculsComplets.SurfaceVoute_m2) : '-',
                },
                {
                  label: t('Charge MV théorique [kg MV/h/m²]'),
                  val: calculsComplets.SurfaceVoute_m2 > 0 ? fmt((innerData?.MV_kg_h ?? 0) / calculsComplets.NombreFour / calculsComplets.SurfaceVoute_m2) : '-',
                },
                (() => {
                  const chargeEau = calculsComplets.SurfaceVoute_m2 > 0
                    ? (innerData?.EauExtraite_kg_h ?? 0) / calculsComplets.NombreFour / calculsComplets.SurfaceVoute_m2
                    : null;
                  const alerte = chargeEau !== null && chargeEau > CHARGE_EAU_MAX ? t('Charge eau > 540 kg/h/m²') : null;
                  return { label: t('Charge eau théorique [kg eau/h/m²]'), val: chargeEau !== null ? fmt(chargeEau) : '-', alerte };
                })(),
                {
                  label: t('Capacité thermique du four [kW]'),
                  val: (() => {
                    const H_in = innerData?.H_in_kW ?? 0;
                    const H_pertes = innerData?.H_pertes_kW ?? 0;
                    const H_imbrule = innerData?.H_imbrule_kW ?? 0;
                    const H_air_instr = innerData?.H_air_balayage_kW ?? 0;
                    return fmt((H_in - H_pertes - H_imbrule - H_air_instr) / calculsComplets.NombreFour, 1);
                  })(),
                },
                {
                  label: t('Densité thermique du four [kW/m²]'),
                  val: (() => {
                    const H_in = innerData?.H_in_kW ?? 0;
                    const H_pertes = innerData?.H_pertes_kW ?? 0;
                    const H_imbrule = innerData?.H_imbrule_kW ?? 0;
                    const H_air_instr = innerData?.H_air_balayage_kW ?? 0;
                    const capacite = (H_in - H_pertes - H_imbrule - H_air_instr) / calculsComplets.NombreFour;
                    const surface = calculsComplets.SurfaceVoute_m2;
                    return surface > 0 ? fmt((capacite / surface), 1) : '-';
                  })(),
                },
                {
                  label: t('Charge thermique du radier [Th/m²/h]'),
                  val: (() => {
                    const H_in = innerData?.H_in_kW ?? 0;
                    const H_pertes = innerData?.H_pertes_kW ?? 0;
                    const H_imbrule = innerData?.H_imbrule_kW ?? 0;
                    const H_air_instr = innerData?.H_air_balayage_kW ?? 0;
                    const capacite = (H_in - H_pertes - H_imbrule - H_air_instr) / calculsComplets.NombreFour;
                    const surface = calculsComplets.SurfaceVoute_m2;
                    // 1 kW = 860 kcal/h ; 1 Th = 1000 kcal
                    return surface > 0 ? fmt((capacite * 0.86 / surface), 0) : '-';
                  })(),
                },
              ].map(({ label, val, alerte }) => (
                <div key={label} style={{ background: alerte ? 'rgba(254,226,226,0.9)' : 'rgba(255,255,255,0.7)', padding: '10px', borderRadius: '6px', border: alerte ? '1px solid #f87171' : 'none' }}>
                  <div style={{ fontSize: '11px', opacity: 0.8, marginBottom: '5px' }}>{t(label)}</div>
                  <div style={{ fontSize: '18px', fontWeight: 'bold', color: alerte ? '#dc2626' : 'inherit' }}>{val}</div>
                  {alerte && <div style={{ fontSize: '11px', color: '#dc2626', marginTop: '4px', fontWeight: '600' }}>⚠ {alerte}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DimensionnementTab;
