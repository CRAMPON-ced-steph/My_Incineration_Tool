// ─────────────────────────────────────────────────────────────────────────────
// Droits d'accès par module — deux environnements, un seul fichier compilé
//
// • Page servie par Google Apps Script (HtmlService, environnement professionnel) :
//   google.script.run existe. Identité = compte Google connecté, lue par la fonction
//   serveur checkUserAccess() ; statut et droits lus dans le Google Sheet « Users »
//   (Email, Role, Status, Date, RK, GF, FB, Bilan, RetroBilan). Demande d'accès :
//   requestAccess().
// • Page servie par Vercel (ou en local) : google.script.run n'existe pas.
//   Contrôle actuel par e-mail saisi (App.jsx) ; tous les modules sont ouverts.
// ─────────────────────────────────────────────────────────────────────────────
import { createContext } from 'react';

// Modules soumis à droits (colonnes E à I du Sheet)
export const MODULES = ['RK', 'GF', 'FB', 'Bilan', 'RetroBilan'];

// Nœud du schéma → module
export const MODULE_DU_NOEUD = { 'RK+SCC': 'RK', GF: 'GF', FB: 'FB' };

// Mode de calcul → module
export const MODULE_DU_MODE = { Bilan: 'Bilan', 'Retro bilan': 'RetroBilan' };

export const TOUS_LES_DROITS = Object.freeze(Object.fromEntries(MODULES.map((m) => [m, true])));

// Droits de l'utilisateur, fournis par App.jsx (tous ouverts par défaut, comme sous Vercel)
export const DroitsContext = createContext(TOUS_LES_DROITS);

// Vrai si la page est servie par Apps Script (google.script.run injecté par HtmlService)
export const estDansAppsScript = () =>
  typeof window !== 'undefined' && !!(window.google && window.google.script && window.google.script.run);

// Appel d'une fonction serveur Apps Script, sous forme de promesse
export const appelerAppsScript = (fonction, ...args) => new Promise((resolve, reject) => {
  window.google.script.run
    .withSuccessHandler(resolve)
    .withFailureHandler(reject)[fonction](...args);
});

// Réponse de checkUserAccess() → { status, role, email, sheetUrl, estAdmin, droits }
// L'Admin a tous les droits (comme dans Code.gs) ; une valeur absente vaut « refusé ».
export const lireAcces = (reponse) => {
  const role = String(reponse?.role || '');
  const estAdmin = role.trim().toLowerCase() === 'admin';
  const p = reponse?.permissions || {};
  return {
    status: String(reponse?.status || '').trim().toUpperCase(),
    role,
    email: String(reponse?.email || '').trim(),
    sheetUrl: reponse?.sheetUrl || '',
    estAdmin,
    droits: Object.fromEntries(MODULES.map((m) => [m, estAdmin || p[m] === true])),
  };
};

// Le nœud de ce type peut-il être ajouté / ouvert ? (les nœuds hors four sont toujours permis)
export const noeudAutorise = (label, droits) => {
  const module = MODULE_DU_NOEUD[label];
  return !module || droits?.[module] !== false;
};

export const modeAutorise = (mode, droits) => {
  const module = MODULE_DU_MODE[mode];
  return !module || droits?.[module] !== false;
};

// Mode à utiliser : celui demandé s'il est permis, sinon le premier permis (null si aucun)
export const modePermis = (mode, droits) => {
  if (modeAutorise(mode, droits)) return mode;
  return Object.keys(MODULE_DU_MODE).find((m) => modeAutorise(m, droits)) || null;
};
