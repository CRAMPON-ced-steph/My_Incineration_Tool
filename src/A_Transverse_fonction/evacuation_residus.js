// ─── Cendres captées et évacuation des résidus (filtre à manches, électrofiltre, réacteur) ──
//
// Bilan (onglet Polluants) :
//   poussières captées = poussières entrantes (DustFlyAsh de l'amont) × rendement de capture ;
//   résidus secs = poussières captées + résidus de réactifs ; résidus humides = secs / siccité.
// Un réacteur ne capte pas de poussières (rendement 0) : seulement ses résidus de réactifs.
//
// Évacuation (onglets Design et OPEX) : tarif « transport + traitement » du panneau OPEX
// (onglet Sous-produits, devise/t), qui remplace le coût de camion seul ; CO2 = transport
// aller-retour avec le camion et la distance de la même ligne.

import { getOpexData, co2TransportReactif_kg_t } from './opexDataService';

const num = (v) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

// ─── Sous-produits du panneau OPEX ────────────────────────────────────────────
const MOTIFS = { machefers: /incineration ash/i, chaudiere: /boiler ash/i, volantes: /fly ash/i };
const RANGS = { machefers: 0, chaudiere: 1, volantes: 2 };

export const sousProduitOpex = (type, byproducts = getOpexData()?.byproducts) => {
  const liste = byproducts || [];
  return liste.find((b) => MOTIFS[type].test(b?.name || '')) || liste[RANGS[type]] || {};
};

export const evacuationResidus = (debit_kg_h, type = 'volantes') => {
  const opex = getOpexData() || {};
  const sp = sousProduitOpex(type, opex.byproducts);
  const t_h = Math.max(0, num(debit_kg_h)) / 1000;
  const camion_t = num(sp.truckType);
  return {
    tarif: num(sp.cost),
    cout_h: t_h * num(sp.cost),
    co2_kg_h: t_h * co2TransportReactif_kg_t(sp),
    camion_t,
    distance_km: num(sp.distance),
    rotations_an: camion_t > 0 ? (t_h / camion_t) * (opex.availability ?? 8760) : 0,
    currency: opex.currency || '€',
  };
};

// ─── Bilan des cendres ────────────────────────────────────────────────────────
export const bilanCendres = ({ poussieres_kg_h, rendement_pct = 0, residus_reactifs_kg_h = 0, siccite_pct = 100 }) => {
  const entrantes = Math.max(0, num(poussieres_kg_h));
  const captees = entrantes * Math.max(0, Math.min(100, num(rendement_pct))) / 100;
  const secs = captees + Math.max(0, num(residus_reactifs_kg_h));
  const siccite = num(siccite_pct);
  return {
    entrantes,
    captees,
    restantes: entrantes - captees,
    residusReactifs: Math.max(0, num(residus_reactifs_kg_h)),
    secs,
    humides: siccite > 0 ? secs / (siccite / 100) : secs,
  };
};

// Objet `Residus` enregistré dans innerData (onglets, rapports, nœud aval)
export const residusDepuisBilan = (b) => ({
  DryBottomAsh_kg_h: b.secs,
  WetBottomAsh_kg_h: b.humides,
  FlyAsh_kg_h: b.restantes, // poussières restant dans les fumées
  PoussieresEntrantes_kg_h: b.entrantes,
  PoussieresCaptees_kg_h: b.captees,
  ResidusReactifs_kg_h: b.residusReactifs,
});

// ─── Rendement de capture : saisi dans l'onglet Design, lu par l'onglet Polluants ──
// Gardé par nœud dans localStorage (jamais celui d'un filtre amont, contrairement à innerData).
export const RENDEMENT_CAPTURE_DEFAUT = 99.9;
const cleRendement = (equipement, nodeId) => `Rendement_capture_${equipement}_${nodeId}`;

export const lireRendementCapture = (equipement, nodeId) => {
  try {
    const brut = localStorage.getItem(cleRendement(equipement, nodeId));
    const n = brut === null || brut === '' ? NaN : Number(brut);
    return Number.isFinite(n) ? n : RENDEMENT_CAPTURE_DEFAUT;
  } catch {
    return RENDEMENT_CAPTURE_DEFAUT;
  }
};

export const ecrireRendementCapture = (equipement, nodeId, valeur) => {
  try {
    localStorage.setItem(cleRendement(equipement, nodeId), String(valeur));
  } catch {
    // stockage indisponible : la valeur reste celle de l'onglet
  }
};
