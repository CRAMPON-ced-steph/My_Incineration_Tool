import React, { useState, useEffect, useRef } from 'react';
import TableGeneric from '../../C_Components/Tableau_generique';
import { coeff_Nm3_to_m3 } from '../../A_Transverse_fonction/conv_calculation';
import { getOpexData } from '../../A_Transverse_fonction/opexDataService';
import ReverseAirBaghouse from '../../B_Images/BHF_img.jsx';
import { getLanguageCode } from '../../F_Gestion_Langues/Fonction_Traduction';
import { translations } from './BHF_traduction';

import { fmt } from '../../A_Transverse_fonction/formatNumber';
import EvacuationCendres, { lignesEvacuation } from '../../C_Components/EvacuationCendres';
import { lireRendementCapture, ecrireRendementCapture } from '../../A_Transverse_fonction/evacuation_residus';

// ─── Composants UI au niveau module (références stables → pas de perte de focus) ───
const Section = ({ title, results, children, t }) => (
  <div style={{ marginBottom: '30px', padding: '20px', backgroundColor: '#f9f9f9', borderRadius: '8px' }}>
    <h3 style={{ marginTop: 0, borderBottom: '2px solid #4a90e2', paddingBottom: '10px' }}>
      {title}
    </h3>
    <div style={{ display: 'grid', gap: '15px' }}>
      {children}
      {results && results.length > 0 && (
        <>
          <h4 style={{ marginTop: '15px', marginBottom: '10px' }}>{t('Résultats')}</h4>
          <TableGeneric elements={results} />
        </>
      )}
    </div>
  </div>
);

const ParameterInput = ({ translationKey, value, onChange, type = 'number', options = null, disabled = false, t }) => {
  const [display, setDisplay] = useState(() => value !== undefined && value !== null ? String(value) : '');
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) {
      setDisplay(value !== undefined && value !== null ? String(value) : '');
    }
  }, [value]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
      <label style={{ flex: 1, minWidth: '200px', textAlign: 'right', fontWeight: '500', color: '#333' }}>
        {t(translationKey)}:
      </label>
      {options ? (
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{ flex: '0 0 150px', padding: '8px', border: '1px solid #ddd', borderRadius: '4px' }}
        >
          {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
        </select>
      ) : (
        <input
          type={type}
          value={display}
          onChange={(e) => { setDisplay(e.target.value); onChange(e.target.value); }}
          onFocus={() => { focused.current = true; }}
          onBlur={() => {
            focused.current = false;
            const n = parseFloat(display);
            setDisplay(isNaN(n) ? (value !== undefined && value !== null ? String(value) : '0') : String(n));
          }}
          disabled={disabled}
          style={{ flex: '0 0 150px', padding: '8px', border: '1px solid #ddd', borderRadius: '4px' }}
        />
      )}
    </div>
  );
};


const CONSO_REACTIFS_VIDE = {
  CaCO3: 0, CaO: 0, CaOH2wet: 0, CaOH2dry: 0, NaOH: 0, NaOHCO3: 0,
  Ammonia: 0, NaBrCaBr2: 0, CAP: 0, cout: 0, CO2_transport: 0,
};
const BHFDesign = ({ innerData, setInnerData, currentLanguage = 'fr', nodeId }) => {
  const getInitialValue = (paramName, defaultValue) => {
    return innerData?.[paramName] !== undefined ? innerData[paramName] : defaultValue;
  };

  const languageCode = getLanguageCode(currentLanguage);
  const t = (key) => {
    return translations[languageCode]?.[key] || translations['fr']?.[key] || key;
  };

  const opexData = getOpexData() || {};
  const {
    powerRatio = 0.1,
  } = opexData;

  const Debit_fumees_sec_Nm3_h = innerData?.FG_RK_OUT_Nm3_h?.dry || 28666;
  const Debit_fumees_humide_Nm3_h = innerData?.FG_RK_OUT_Nm3_h?.wet || 28666;

  // PDC calcul
  const [PDC_calcul, setPDC_calcul] = useState({
    'Pression aéraulique [mmCE]': getInitialValue('P_OUT', 0),
    'PDC [mmCE]': getInitialValue('PDC_mmCE', 200),
  });

  const P_in_mmCE = innerData?.P_OUT || PDC_calcul['Pression aéraulique [mmCE]'];
  const PDC_mmCE = PDC_calcul['PDC [mmCE]'];
  const P_out_mmCE = P_in_mmCE - PDC_mmCE;
  const T_IN = innerData?.T_OUT || 200;
  const Qv_humide_m3_h = coeff_Nm3_to_m3(P_in_mmCE, T_IN) * Debit_fumees_humide_Nm3_h;

  // Dimensionnement FAM
  const [DimensionnementFAM, setDimensionnementFAM] = useState({
    'Rendement de capture [%]': lireRendementCapture('BHF', nodeId),
    'Vitesse de filtration [m/h]': getInitialValue('Vitesse_filtration', 60),
  });

  const Rdt_capture = DimensionnementFAM['Rendement de capture [%]'];
  // Lu par l'onglet Polluants (poussières captées et restantes) ; gardé par nœud
  useEffect(() => { ecrireRendementCapture('BHF', nodeId, Rdt_capture); }, [Rdt_capture, nodeId]);
  const Vitesse_filtration_m_h = DimensionnementFAM['Vitesse de filtration [m/h]'];
  const surfaceManches = Math.abs(Qv_humide_m3_h / Vitesse_filtration_m_h);

  // Consommation électrique
  const [Parametres_conso_Elec, setParametres_conso_Elec] = useState({
    'conso elec vis de transport [kW]': getInitialValue('Vis_de_transport', 4),
  });

  const Conso_elec_vis_transport_kW = Parametres_conso_Elec['conso elec vis de transport [kW]'];

  // Consommation air comprimé
  const [conso_air_comprime, setConso_air_comprime] = useState({
    'Nombre de cycles [Nb]': getInitialValue('Nombre_cycles', 60),
    'Pression air comprimé [Bar]': getInitialValue('Pression_air_comprime', '7'),
    'Air comprime par cycle [Nm3/cycle]': getInitialValue('Air_comprime_cycle', 28),
  });

  const nombre_cycle_nb = conso_air_comprime['Nombre de cycles [Nb]'];
  const pression_air_comprime_bar = parseFloat(conso_air_comprime['Pression air comprimé [Bar]'] || '7');
  const air_comprime_par_cycle = conso_air_comprime['Air comprime par cycle [Nm3/cycle]'];
  const conso_air_co_Nm3_h = air_comprime_par_cycle * nombre_cycle_nb;
  const Conso_elec_air_co_kW = conso_air_co_Nm3_h * powerRatio;

  // Résidus évacués (onglet Polluants) : poussières captées + résidus de réactifs, humides.
  // Coût et CO2 : onglet OPEX, au tarif « Fly ashes disposal » du panneau OPEX.
  const cendres_kg_h = innerData?.Residus?.WetBottomAsh_kg_h || 0;

  const elementsGeneric = [
    { text: t('Surface des manches [m²]'), value: fmt(surfaceManches, 2) },
    { text: t('Consommation air comprimé [Nm3/h]'), value: fmt(conso_air_co_Nm3_h, 2) },
    { text: t('Pression air comprimé [Bar]'), value: fmt(pression_air_comprime_bar, 1) },
    ...lignesEvacuation(cendres_kg_h, currentLanguage, true),
  ];

  const handleParametresChange = (name, value) => {
    const numericValue = parseFloat(value) || 0;

    if (name === 'Rendement de capture [%]') {
      const validatedValue = Math.max(0, Math.min(100, numericValue));
      setDimensionnementFAM(prev => ({ ...prev, [name]: validatedValue }));
      return;
    }
    if (name === 'Vitesse de filtration [m/h]') {
      const validatedValue = Math.max(30, Math.min(100, numericValue));
      setDimensionnementFAM(prev => ({ ...prev, [name]: validatedValue }));
      return;
    }
    if (name in PDC_calcul) {
      setPDC_calcul(prev => ({ ...prev, [name]: numericValue }));
    } else if (name in Parametres_conso_Elec) {
      setParametres_conso_Elec(prev => ({ ...prev, [name]: numericValue }));
    } else if (name in conso_air_comprime) {
      setConso_air_comprime(prev => ({ ...prev, [name]: value }));
    }
  };

  // Repli constant (module) : un nouvel objet à chaque rendu relançait l'effet
  // ci-dessous en boucle quand l'onglet Polluants n'avait pas encore été ouvert.
  const consommation_reactifs = innerData?.Conso_reactifs || CONSO_REACTIFS_VIDE;

  // Garde lastSync : l'onglet Polluants (monté en même temps) réécrit Conso_reactifs à chaque
  // rendu (nouvel objet) ; sans comparaison du contenu, l'effet se relançait en boucle.
  const lastSync = useRef('');
  useEffect(() => {
    if (setInnerData && typeof setInnerData === 'function') {
      const toSignificantFigures = (value, figures = 2) => {
        if (value === 0 || value === null || value === undefined || !isFinite(value)) return 0;
        return parseFloat(value.toPrecision(figures));
      };

      const payload = {
        P_out_mmCE,
        consoElec1: toSignificantFigures(Conso_elec_vis_transport_kW),
        consoElec2: toSignificantFigures(Conso_elec_air_co_kW),
        labelElec1: 'vis transport',
        labelElec2: 'Air comprimé',
        conso_air_co_N_m3: conso_air_co_Nm3_h,
        pression_air_comprime_bar,
        Conso_CaCO3_kg: toSignificantFigures(consommation_reactifs.CaCO3),
        Conso_CaO_kg: toSignificantFigures(consommation_reactifs.CaO),
        Conso_CaOH2_dry_kg: toSignificantFigures(consommation_reactifs.CaOH2dry),
        Conso_CaOH2_wet_kg: toSignificantFigures(consommation_reactifs.CaOH2wet),
        Conso_NaOH_kg: toSignificantFigures(consommation_reactifs.NaOH),
        Conso_NaOHCO3_kg: toSignificantFigures(consommation_reactifs.NaOHCO3),
        Conso_Ammonia_kg: toSignificantFigures(consommation_reactifs.Ammonia),
        Conso_NaBrCaBr2_kg: toSignificantFigures(consommation_reactifs.NaBrCaBr2),
        Conso_CAP_kg: toSignificantFigures(consommation_reactifs.CAP),
        Rendement_capture_pct: Rdt_capture,
        conso_fly_ash_kg_h: cendres_kg_h,
        // Transport compris dans le tarif d'évacuation (ligne « cendres volantes et résidus » de l'OPEX)
        CO2_transport_fly_ash: 0,
        cout_transport_fly_ash: 0,
      };
      const json = JSON.stringify(payload);
      if (json === lastSync.current) return;
      lastSync.current = json;
      setInnerData(prevData => ({ ...prevData, ...payload }));
    }
  }, [Conso_elec_vis_transport_kW, Conso_elec_air_co_kW, conso_air_co_Nm3_h,
      pression_air_comprime_bar, Rdt_capture,
      cendres_kg_h, P_out_mmCE, consommation_reactifs, setInnerData]);

  return (
    <div className="cadre_pour_onglet">
      {/* Pertes de charge aéraulique */}
      <Section title={t('Pertes de charge aéraulique')} results={[{ text: t('Pression de sortie [mmCE]'), value: fmt(P_out_mmCE, 2) }]} t={t}>
        <ParameterInput translationKey="Pression aéraulique [mmCE]" value={PDC_calcul['Pression aéraulique [mmCE]']}
          onChange={(v) => handleParametresChange('Pression aéraulique [mmCE]', v)} t={t} />
        <ParameterInput translationKey="PDC [mmCE]" value={PDC_calcul['PDC [mmCE]']}
          onChange={(v) => handleParametresChange('PDC [mmCE]', v)} t={t} />
      </Section>

      {/* Dimensionnement du FAM */}
      <Section
        title={t('Dimensionnement du FAM')}
        results={[
          { text: t('Surface des manches [m²]'), value: fmt(surfaceManches, 2) },
          { text: t('Pression de sortie [mmCE]'), value: fmt(P_out_mmCE, 2) },
        ]}
        t={t}
      >
        <div style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
          <div style={{ flex: 1 }}>
            <div style={{ width: '100%' }}><ReverseAirBaghouse /></div>
          </div>
          <div style={{ flex: 1, display: 'grid', gap: '15px' }}>
            <ParameterInput translationKey="Rendement de capture [%]" value={Rdt_capture}
              onChange={(v) => handleParametresChange('Rendement de capture [%]', v)} t={t} />
            <ParameterInput translationKey="Vitesse de filtration [m/h]" value={Vitesse_filtration_m_h}
              onChange={(v) => handleParametresChange('Vitesse de filtration [m/h]', v)} t={t} />
          </div>
        </div>
      </Section>

      {/* Consommation électrique vis */}
      <Section title={t('Consommation électrique de la vis sans fin')} results={[
        { text: t('conso elec vis de transport [kW]'), value: fmt(Conso_elec_vis_transport_kW, 2) },
      ]} t={t}>
        <ParameterInput translationKey="conso elec vis de transport [kW]" value={Conso_elec_vis_transport_kW}
          onChange={(v) => handleParametresChange('conso elec vis de transport [kW]', v)} t={t} />
      </Section>

      {/* Consommation air comprimé */}
      <Section title={t('Consommation d\'air comprimé')} results={[
        { text: t('Consommation air comprimé [Nm3/h]'), value: fmt(conso_air_co_Nm3_h, 2) },
        { text: t('Conso élec air comprimé [kW]'), value: fmt(Conso_elec_air_co_kW, 2) },
      ]} t={t}>
        <ParameterInput translationKey="Nombre de cycles [Nb]" value={nombre_cycle_nb}
          onChange={(v) => handleParametresChange('Nombre de cycles [Nb]', v)} t={t} />
        <ParameterInput translationKey="Pression air comprimé [Bar]" value={pression_air_comprime_bar}
          onChange={(v) => handleParametresChange('Pression air comprimé [Bar]', v)}
          options={['7', '10', '13', '15']} t={t} />
        <ParameterInput translationKey="Air comprime par cycle [Nm3/cycle]" value={air_comprime_par_cycle}
          onChange={(v) => handleParametresChange('Air comprime par cycle [Nm3/cycle]', v)} t={t} />
      </Section>

      {/* Évacuation résidus */}
      <Section title={t('Évacuation des residus BHF')} t={t}>
        <EvacuationCendres debit_kg_h={cendres_kg_h} currentLanguage={currentLanguage} />
      </Section>

      {/* Résumé */}
      <div style={{ padding: '20px', maxWidth: '1000px', margin: '0 auto', backgroundColor: '#e8f4f8', borderRadius: '8px' }}>
        <h3>{t('Résumé des paramètres principaux')}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '20px' }}>
          <p><strong>{t('Surface des manches [m²]')}:</strong> {fmt(surfaceManches, 2)} m²</p>
          <p><strong>{t('Rendement de capture [%]')}:</strong> {Rdt_capture}%</p>
          <p><strong>{t('Vitesse de filtration [m/h]')}:</strong> {Vitesse_filtration_m_h} m/h</p>
          <p><strong>{t('Pression air comprimé [Bar]')}:</strong> {pression_air_comprime_bar} Bar</p>
          <p><strong>{t('Consommation air comprimé [Nm3/h]')}:</strong> {fmt(conso_air_co_Nm3_h, 2)} Nm³/h</p>
          <p><strong>{t('Conso élec air comprimé [kW]')}:</strong> {fmt(Conso_elec_air_co_kW, 2)} kW</p>
          <p><strong>{t('Residus du BHF [kg/h]')}:</strong> {fmt(cendres_kg_h, 2)} kg/h</p>
        </div>
        <h4>{t('Paramètres calculés détaillés')}</h4>
        <TableGeneric elements={elementsGeneric} />
      </div>
    </div>
  );
};

export default BHFDesign;
