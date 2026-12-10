import React from 'react';
import TableGeneric from './Tableau_generique';
import { fmt } from '../A_Transverse_fonction/formatNumber';
import { evacuationResidus } from '../A_Transverse_fonction/evacuation_residus';
import { makeEvacT } from './EvacuationCendres_traduction';

// ─── Évacuation des cendres volantes et résidus (onglets Design BHF, électrofiltre, réacteur) ──
// Lecture seule : tarif, camion et distance viennent du panneau OPEX (onglet Sous-produits).

// Lignes { text, value } du tableau ; `court` : débit, tarif et coût seulement.
export const lignesEvacuation = (debit_kg_h, currentLanguage, court = false) => {
  const e = evacuationResidus(debit_kg_h);
  const t = makeEvacT(currentLanguage, e.currency);
  const lignes = [
    { text: t('aEvacuer'), value: fmt(debit_kg_h || 0, 2) },
    { text: t('tarif'), value: fmt(e.tarif, 2) },
    { text: t('cout'), value: fmt(e.cout_h, 2) },
  ];
  if (court) return lignes;
  return [
    ...lignes,
    { text: t('camion'), value: fmt(e.camion_t, 0) },
    { text: t('distance'), value: fmt(e.distance_km, 0) },
    { text: t('co2'), value: fmt(e.co2_kg_h, 2) },
    { text: t('rotations'), value: fmt(e.rotations_an, 1) },
  ];
};

// Lignes du bilan des cendres (onglets Polluants et rapports) à partir de innerData.Residus
export const lignesBilanCendres = (residus = {}, currentLanguage) => {
  const t = makeEvacT(currentLanguage);
  return [
    { text: t('entrantes'), value: fmt(residus.PoussieresEntrantes_kg_h || 0, 2) },
    { text: t('captees'), value: fmt(residus.PoussieresCaptees_kg_h || 0, 2) },
    { text: t('restantes'), value: fmt(residus.FlyAsh_kg_h || 0, 3) },
    { text: t('reactifs'), value: fmt(residus.ResidusReactifs_kg_h || 0, 2) },
    { text: t('secs'), value: fmt(residus.DryBottomAsh_kg_h || 0, 2) },
    { text: t('humides'), value: fmt(residus.WetBottomAsh_kg_h || 0, 2) },
  ];
};

const EvacuationCendres = ({ debit_kg_h, currentLanguage = 'fr' }) => (
  <div>
    <TableGeneric elements={lignesEvacuation(debit_kg_h, currentLanguage)} />
    <p style={{ fontSize: 12, color: '#666', margin: '8px 0 0 0' }}>{makeEvacT(currentLanguage)('note')}</p>
  </div>
);

export default EvacuationCendres;
