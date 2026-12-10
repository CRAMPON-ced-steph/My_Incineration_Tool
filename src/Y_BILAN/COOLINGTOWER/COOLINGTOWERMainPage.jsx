import React, { useState } from 'react';
import ContenuOnglets from '../../C_Components/ContenuOnglets';
//import COOLINGTOWER_Parameters from './1_COOLINGTOWER_Parameters';
import COOLINGTOWERFlueGasParameters from './2_COOLINGTOWER_Flue_gas_ML';
import COOLINGTOWERFlueGasPollutantEmission  from './3_COOLINGTOWER_Pollutant_Emission_ML';
import COOLINGTOWERDesign from './4_COOLINGTOWER_Design_ML';
import COOLINGTOWEROpex from './5_COOLINGTOWER_Opex';
import COOLINGTOWER_Report from './COOLINGTOWER_Report';

import '../../index.css';

import { getLanguageCode } from '../../F_Gestion_Langues/Fonction_Traduction';
import { translations } from './COOLINGTOWER_traduction';
import { useEnvoiAuto } from '../../C_Components/envoiAuto';
import { sortieFumees } from '../../C_Components/sortieFumees';



const COOLINGTOWERMainPage = ({ nodeData, title, onSendData, onClose, onGoBack, currentLanguage = 'fr', nodeId }) => {

  const languageCode = getLanguageCode(currentLanguage);
  const t = (key) => {
    return translations[languageCode]?.[key] || translations['fr']?.[key] || key;
  };
  const [innerData, setInnerData] = useState(nodeData.result);
  const tabs = [
  //{name: 'Steam Parameters',content: (<COOLINGTOWER_Parameters innerData={innerData} />),},
  {name: 'Flue gases', content: < COOLINGTOWERFlueGasParameters innerData={innerData}setInnerData={setInnerData}currentLanguage={currentLanguage} nodeId={nodeId} /> },
  {name: 'Pollutant Emissions', content: <COOLINGTOWERFlueGasPollutantEmission  innerData={innerData}setInnerData={setInnerData}currentLanguage={currentLanguage} nodeId={nodeId} />,},
  {name: 'Design', content: < COOLINGTOWERDesign innerData={innerData}setInnerData={setInnerData}currentLanguage={currentLanguage} nodeId={nodeId} /> },
  {affichage: true, name: 'Opex', content: < COOLINGTOWEROpex innerData={innerData}setInnerData={setInnerData}currentLanguage={currentLanguage} nodeId={nodeId} /> },
  {affichage: true, name: 'Rapport', content: <COOLINGTOWER_Report innerData={{ ...innerData, ...sortieFumees(innerData) }} currentLanguage={currentLanguage} nodeId={nodeId} />},
  ];

  const [activeTab, setActiveTab] = useState(tabs[0].name); // Onglet actif par défaut





  const sendAllData = () => {
    onSendData({
      result: {
        ...innerData,
        // T, débits et composition des fumées en sortie (l'amont est dans innerData.T_OUT / FG_OUT_kg_h)
        ...sortieFumees(innerData),
        PollutantInput : innerData['PInput'] || innerData['PollutantInput'] || {},
        PollutantOutput : innerData['PollutantOutput'] || innerData['Poutput'] || {},
        ResidusOutput : innerData['Residus'] || innerData['ResidusOutput'] || {},
        MasseDechet : innerData['masse'],
        P_OUT: innerData['P_out_mmCE'],
        
        activeNodes_Elec: innerData['activeNodes_Elec'],
        activeNodes_Eau: innerData['activeNodes_Eau'],
        activeNodes_Reactifs: innerData['activeNodes_Reactifs'],
        activeNodes_Energie: innerData['activeNodes_Energie'],
        activeNodes_CO2: innerData['activeNodes_CO2'],
        activeNodes_cout: innerData['activeNodes_cout']



      }
    })
};


//  const TEST = nodeData.innerData.FG_CO2_kg_h;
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
        <h1>COOLINGTOWER Configuration</h1>
        <button
          onClick={() =>{onGoBack(null); sendAllData()}}
          style={{
            padding: '8px 16px',
            background: '#4a90e2',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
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
              width: '2000px', 
            }}
          >
            {t(tab.name)}
          </button>
        ))}
      </div>

      <div
        style={{ padding: '20px', background: '#f9f9f9', borderRadius: '8px' }}
      >
        <ContenuOnglets tabs={tabs} actif={activeTab} />
      </div>
    </div>
  );
};

export default COOLINGTOWERMainPage;
