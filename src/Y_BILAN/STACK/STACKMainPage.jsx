import React, { useState } from 'react';
import ContenuOnglets from '../../C_Components/ContenuOnglets';
import STACKFlueGasParameters from './1_STACK_Flue_gas_ML';
import STACKFlueGasPollutantEmission from './2_STACK_Pollutant_Emission_ML';
// Ancien onglet Design conservé dans './3_STACK_Design2_ML' (plus utilisé) — remplacé par le portage Pyrofluid V4.5
import STACKDesign from './3_STACK_Design3_ML';
import STACKOpex from './4_STACK_Opex_ML';
import STACK_Report from './STACK_Report';

import { getLanguageCode } from '../../F_Gestion_Langues/Fonction_Traduction';
import { translations } from './STACK_traduction';
import { useEnvoiAuto } from '../../C_Components/envoiAuto';


const STACKMainPage = ({
  nodeData,
  title,
  onSendData,
  onClose,
  onGoBack,
  currentLanguage = 'fr',
  nodeId
}) => {



  const languageCode = getLanguageCode(currentLanguage);
  const t = (key) => {
    return translations[languageCode]?.[key] || translations['fr']?.[key] || key;
  };

  // State management
  const [innerData, setInnerData] = useState(nodeData.result);

  // Tab configuration with translated names
  const tabs = [
    {
      name: t('flueGases'),
      content: (
        <STACKFlueGasParameters
          innerData={innerData}
          setInnerData={setInnerData}
          currentLanguage={currentLanguage}
          nodeId={nodeId}
        />
      )
    },
    {
      name: t('pollutantEmissions'),
      content: (
        <STACKFlueGasPollutantEmission
          innerData={innerData}
          setInnerData={setInnerData}
          currentLanguage={currentLanguage}
          nodeId={nodeId}
        />
      )
    },
    {
      name: t('design'),
      content: (
        <STACKDesign
          innerData={innerData}
          setInnerData={setInnerData}
          currentLanguage={currentLanguage}
          nodeId={nodeId}
        />
      )
    },
    {
      affichage: true, name: t('opex'),
      content: (
        <STACKOpex
          innerData={innerData}
          setInnerData={setInnerData}
          currentLanguage={currentLanguage}
          nodeId={nodeId}
        />
      )
    },
    {
      affichage: true, name: t('rapport'),
      content: <STACK_Report innerData={innerData} currentLanguage={currentLanguage} nodeId={nodeId} />
    }
  ];

  const [activeTab, setActiveTab] = useState(tabs[0].name);

  // Send data and navigate back
  const sendAllData = () => {
    onSendData({
      result: {
        ...innerData,
        FG_OUT_kg_h: innerData['FG_OUT_kg_h'],
        PollutantInput: innerData['PInput'] || innerData['PollutantInput'] || {},
        T_OUT: innerData['T_OUT'],
        PollutantOutput: innerData['PollutantOutput'] || innerData['Poutput'] || {},
        ResidusOutput: innerData['Residus'] || innerData['ResidusOutput'] || {},
        MasseDechet: innerData['masse'],
        activeNodes_Elec: innerData['activeNodes_Elec'],
        activeNodes_Eau: innerData['activeNodes_Eau'],
        activeNodes_Reactifs: innerData['activeNodes_Reactifs'],
        activeNodes_Energie: innerData['activeNodes_Energie'],
        activeNodes_CO2: innerData['activeNodes_CO2'],
        activeNodes_cout: innerData['activeNodes_cout']
      }
    });
  };

  // Handle back button click
  const handleBackClick = () => {
    onGoBack(null);
    sendAllData();
  };

  // Calc. All du mode Bilan : envoi déclenché sans ouvrir le nœud (C_Components/envoiAuto.js)
  useEnvoiAuto(sendAllData);

  return (
    <div className="cadre_pour_onglet_principal" style={{ maxWidth: 'min(calc(100vw - 200px), 1560px)', boxSizing: 'border-box' }}>
      {/* Header Section */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
        }}
      >
        <h1>{t('stackConfiguration')}</h1>
        <button
          onClick={handleBackClick}
          style={{
            padding: '8px 16px',
            background: '#4a90e2',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: '500',
          }}
        >
          {t('backToFlow')}
        </button>
      </div>

      {/* Tabs Navigation */}
      <div
        style={{
          display: 'flex',
          borderBottom: '2px solid #ddd',
          marginBottom: '20px',
          overflowX: 'auto',
        }}
      >
        {tabs.map((tab) => (
          <button
            key={tab.name}
            onClick={() => setActiveTab(tab.name)}
            style={{
              padding: '10px 20px',
              background: activeTab === tab.name ? '#4a90e2' : 'white',
              color: activeTab === tab.name ? 'white' : '#333',
              border: 'none',
              borderBottom:
                activeTab === tab.name
                  ? '2px solid #4a90e2'
                  : '2px solid transparent',
              cursor: 'pointer',
              fontWeight: activeTab === tab.name ? 'bold' : 'normal',
              whiteSpace: 'nowrap',
              transition: 'all 0.3s',
            }}
          >
            {tab.name}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div
        style={{
          padding: '20px',
          background: '#f9f9f9',
          borderRadius: '8px',
          minHeight: '400px',
        }}
      >
        <ContenuOnglets tabs={tabs} actif={activeTab} />
      </div>
    </div>
  );
};

export default STACKMainPage;