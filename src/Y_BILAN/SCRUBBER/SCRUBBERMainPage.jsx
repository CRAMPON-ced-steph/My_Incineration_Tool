import React, { useState } from 'react';
import ContenuOnglets from '../../C_Components/ContenuOnglets';
import SCRUBBERFlueGasParameters from './2_SCRUBBER_Flue_gas_ML';
import SCRUBBERFlueGasPollutantEmission from './3_SCRUBBER_Pollutant_Emission_ML';
import TourLavageCalculator from './4_SCRUBBER_TourLavage';
import SCRUBBEROpex from './5_SCRUBBER_Opex';
import SCRUBBER_Report from './SCRUBBER_Report';
import { getLanguageCode } from '../../F_Gestion_Langues/Fonction_Traduction';
import { translations } from './SCRUBBER_traduction';
import { tlTranslations } from './TourLavage_traduction';
import '../../index.css';
import { useEnvoiAuto } from '../../C_Components/envoiAuto';
import { fumeesSortantes } from '../../C_Components/sortieFumees';

// Données de saturation (FG_quench_out_kg_h…) : elles restent dans le résultat du nœud quand le
// saturateur est retiré de la ligne ou remplacé. On ne les garde que si elles décrivent les fumées
// reçues (même eau, même température à 5 °C près : refroidissement dans une gaine) ; sinon la tour
// repartait de l'ancienne température de saturation.
const sansSaturationPerimee = (result) => {
  const { FG_quench_out_kg_h: Q, T_quench_out: Ts, T_OUT, FG_OUT_kg_h: FG } = result || {};
  if (!Q) return result;
  const eau = Q.H2O || 0;
  const valable = Math.abs(Ts - T_OUT) <= 5 && Math.abs(eau - (FG?.H2O || 0)) <= 0.01 * Math.max(1, eau);
  return valable ? result : {
    ...result, FG_quench_out_kg_h: null, T_quench_out: null, recup_Ts: null, RoEpuree: null, P_quench_out_mmCE: null,
  };
};

const SCRUBBERMainPage = ({ nodeData, title, onSendData, onClose, onGoBack, currentLanguage = 'fr', nodeId }) => {
  const languageCode = getLanguageCode(currentLanguage);
  const t = (key) => {
    return (
      tlTranslations[languageCode]?.[key] ||
      tlTranslations['fr']?.[key] ||
      translations[languageCode]?.[key] ||
      translations['fr']?.[key] ||
      key
    );
  };

  const [innerData, setInnerData] = useState(() => sansSaturationPerimee(nodeData.result));
  const [activeTab, setActiveTab] = useState(0);

  const tabs = [
    {
      name: t('Flue gases'),
      content: <SCRUBBERFlueGasParameters innerData={innerData} setInnerData={setInnerData} currentLanguage={currentLanguage} nodeId={nodeId} />
    },
    {
      name: t('Pollutant Emissions'),
      content: <SCRUBBERFlueGasPollutantEmission innerData={innerData} setInnerData={setInnerData} currentLanguage={currentLanguage} nodeId={nodeId} />
    },
    {
      // Remplace les anciens onglets « Scrubber acide » + « Scrubber basique »
      name: t('TL_report_section'),
      content: <TourLavageCalculator innerData={innerData} setInnerData={setInnerData} currentLanguage={currentLanguage} nodeId={nodeId} />
    },
    {
      affichage: true, name: t('Opex'),
      content: <SCRUBBEROpex innerData={innerData} setInnerData={setInnerData} currentLanguage={currentLanguage} nodeId={nodeId} />
    },
    {
      affichage: true, name: t('rapport'),
      content: <SCRUBBER_Report innerData={{ ...innerData, ...fumeesSortantes(innerData?.T_scrubber_out, innerData?.FG_scrubber_out_kg_h) }} currentLanguage={currentLanguage} nodeId={nodeId} />
    },
  ];


  const sendAllData = () => {
    onSendData({
      result: {
        ...innerData,
        // Fumées épurées et T° de sortie de la tour de lavage (l'amont est dans innerData.T_OUT / FG_OUT_kg_h)
        ...fumeesSortantes(innerData?.T_scrubber_out, innerData?.FG_scrubber_out_kg_h),
        PollutantInput: innerData['PInput'] || innerData['PollutantInput'] || {},
        PollutantOutput: innerData['Poutput'] || innerData['PollutantOutput'] || {},
        ResidusOutput: innerData['Residus'] || innerData['ResidusOutput'] || {},
        MasseDechet: innerData['masse'],
        // Pression de sortie = P entrée − perte de charge de la tour (onglet Tour de lavage)
        P_OUT: innerData['P_out_mmCE'] ?? innerData['P_OUT'],
        // Fumées épurées par la tour de lavage (vers le node aval)
        FG_scrubber_out_kg_h: innerData['FG_scrubber_out_kg_h'],
        T_scrubber_out: innerData['T_scrubber_out'],
        activeNodes_Elec: innerData['activeNodes_Elec'],
        activeNodes_Eau: innerData['activeNodes_Eau'],
        activeNodes_Reactifs: innerData['activeNodes_Reactifs'],
        activeNodes_Energie: innerData['activeNodes_Energie'],
        activeNodes_CO2: innerData['activeNodes_CO2'],
        activeNodes_cout: innerData['activeNodes_cout']
      }
    });
  };

  // Calc. All du mode Bilan : envoi déclenché sans ouvrir le nœud (C_Components/envoiAuto.js)
  useEnvoiAuto(sendAllData);

  return (
    <div className="cadre_pour_onglet_principal">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
        }}
      >
        <h1>{t('SCRUBBER Configuration')}</h1>
        <button
          onClick={() => {
            onGoBack(null);
            sendAllData();
          }}
          style={{
            padding: '8px 16px',
            background: '#4a90e2',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: 'bold',
          }}
        >
          {t('Back to Flow')}
        </button>
      </div>

      <div
        style={{
          display: 'flex',
          borderBottom: '2px solid #ddd',
          marginBottom: '20px',
          overflowX: 'auto',
        }}
      >
        {tabs.map((tab, index) => (
          <button
            key={index}
            onClick={() => setActiveTab(index)}
            style={{
              padding: '10px 20px',
              background: activeTab === index ? '#4a90e2' : 'white',
              color: activeTab === index ? 'white' : '#333',
              border: 'none',
              borderBottom:
                activeTab === index
                  ? '2px solid #4a90e2'
                  : '2px solid transparent',
              cursor: 'pointer',
              fontWeight: activeTab === index ? 'bold' : 'normal',
              whiteSpace: 'nowrap',
              minWidth: 'fit-content',
            }}
          >
            {tab.name}
          </button>
        ))}
      </div>

      <div
        style={{ padding: '20px', background: '#f9f9f9', borderRadius: '8px' }}
      >
        <ContenuOnglets tabs={tabs} actif={tabs[activeTab]?.name} />
      </div>
    </div>
  );
};

export default SCRUBBERMainPage;
