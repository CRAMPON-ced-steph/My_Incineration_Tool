# Déploiement dans Google Apps Script

Le même fichier compilé (`dist/index.html`, produit par `npm run build`) sert à Vercel et à Apps Script.
L'outil détecte où il tourne :

| Environnement | Détection | Identité | Droits |
|---|---|---|---|
| Vercel | pas de `google.script.run` | e-mail saisi, liste JSONP (comme avant) | tous les modules |
| Apps Script | `google.script.run` présent (page servie par HtmlService) | compte Google connecté (`checkUserAccess()`) | colonnes RK, GF, FB, Bilan, RetroBilan du Google Sheet |

Code côté outil : `src/E_Gestion_acces/droits.js` (détection, lecture de la réponse, droits), `AccesGoogle.jsx` (écrans d'accès), `App.jsx`.

## Script (Code.gs)

Le script du document « Gestion des Accès et Permissions - React & Google Apps Script » convient tel quel :

- `checkUserAccess()` → `{ status, role, email, sheetUrl, permissions }` ; statuts gérés : `APPROVED`, `PENDING`, `REJECTED`, `NOT_FOUND`, `UNAUTHENTICATED`.
- `requestAccess(email)` → `{ success, message }` ; l'outil l'appelle avec l'e-mail renvoyé par `checkUserAccess()`.
- Feuille `Users` : Email, Role, Status, Date, RK, GF, FB, Bilan, RetroBilan (cases à cocher). Le rôle `Admin` a tous les droits.

## Mettre le fichier HTML dans le projet

Le fichier fait environ 7,8 Mo. Deux façons :

1. **Fichier `index` du projet** (comme dans le document) : coller le contenu de `dist/index.html` dans un fichier HTML nommé `index` (ou `clasp push`). Une mise à jour = recoller le fichier et créer une nouvelle version du déploiement. Limite de taille d'un projet Apps Script : environ 10 Mo (non documentée), à vérifier.
2. **Fichier sur Drive** (à préférer si l'éditeur refuse le collage) : déposer `index.html` sur Drive et remplacer `doGet` par :

```js
const HTML_FILE_ID = 'ID_DU_FICHIER_INDEX_HTML';
function doGet() {
  const html = DriveApp.getFileById(HTML_FILE_ID).getBlob().getDataAsString('UTF-8');
  return HtmlService.createHtmlOutput(html)
    .setTitle('Incineration Tool')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
```

Une mise à jour = remplacer le fichier sur Drive (même ID), sans redéployer.

## Paramètres du déploiement (Déployer > Nouveau déploiement > Application Web)

- Exécuter en tant que : **Moi** (le script lit le Sheet avec tes droits).
- Qui a accès : **tous les utilisateurs du domaine**.
- `Session.getActiveUser().getEmail()` ne renvoie l'e-mail que pour un utilisateur du même domaine Google Workspace que toi ; sinon l'outil affiche « compte non identifié ».

## Ce que l'utilisateur voit

- Statut `Approved` : l'outil. Fours non autorisés absents de la barre latérale ; un four non autorisé d'un projet chargé ne s'ouvre pas et n'est pas calculé (Calc. All le compte comme non calculé) ; mode Bilan ou Retro non autorisé inaccessible (le menu ne propose plus la bascule). Pas de bouton Déconnexion.
- Admin : « Gérer Utilisateurs » ouvre le Google Sheet (nouvel onglet).
- `Pending`, `Rejected`, compte inconnu (bouton « Demander l'accès »), compte non identifié, erreur (bouton « Réessayer »), aucun mode autorisé : écran d'accès, en 10 langues.

## À vérifier au premier déploiement

Testé avec un `google.script.run` simulé, pas encore dans Apps Script. La page tourne dans un iframe isolé (`*.googleusercontent.com`) ; vérifier :

- enregistrement du projet (téléchargement JSON) et rapport PDF ;
- boutons qui rechargent la page (réinitialisation OPEX, FB, GF) et fenêtres de confirmation (Reset) ;
- conservation des saisies entre deux visites (localStorage).
