# Saisie IK

Application web pour préparer la **demande d'indemnités kilométriques** de la CPTS des Coteaux Rhodaniens : on saisit les déplacements, l'application calcule les kilomètres et le montant, puis produit le document au même format que la demande habituelle (en-tête vert et orange, tableau, totaux, mention « Transmis au Trésorier de la CPTS »).

C'est un site statique : pas de serveur, pas de compte, aucune dépendance externe. Les données restent dans le navigateur.

## Utilisation

1. **Choisir la personne** : Ludovic VERRIER (5 CV) ou Vanessa POTACSEK (7 CV et +). Les deux véhicules sont 100 % électriques.
2. **Saisir un déplacement** : date, destination, distance aller, puis *Aller simple* ou *Aller-retour*. Les kilomètres comptés sont doublés pour un aller-retour.
3. **Après chaque saisie**, deux choix : *Ajouter un autre déplacement* ou *Éditer le document*.
4. **Éditer le document** : l'aperçu A4 s'affiche, la date de signature est modifiable, puis *Télécharger le PDF* : le fichier A4 est généré dans le navigateur, sans passer par la fenêtre d'impression. Le nom de fichier est du type `Demande IK - CPTS Coteaux - L.Verrier Janv-Juin 2026.pdf`. Le bouton *Imprimer* reste disponible (choisir « Enregistrer au format PDF », format A4, marges « Aucune », sans en-têtes ni pieds de page).
5. **Nouvelle demande** vide la liste en cours et garde les déplacements dans l'historique.

## Contrôle des dates

La date d'un déplacement doit être au format réel du calendrier (le 31/02 ou le mois 13 sont refusés), entre 2000 et 2100, et **ne peut pas être postérieure à aujourd'hui** : on ne demande que des déplacements effectués. Le sélecteur de date est borné en conséquence, et le même contrôle s'applique à l'import d'un fichier JSON. La date de signature, elle, peut être ultérieure ; si elle est invalide, la date du jour est utilisée.

## Distance aller par défaut

Quand on saisit une destination, la distance aller est préremplie dans cet ordre :

1. **Historique de la personne** (déplacements en cours et anciennes demandes) : la valeur la plus fréquente pour cette destination ; à égalité, la plus récente.
2. **Valeurs de départ** intégrées pour Ludovic VERRIER, depuis Mornant (Quai Célestins 28 km, URPS Lyon 6 30 km, Givors 10 km, Saint-Étienne 45 km, etc.), tant que la destination n'a jamais été saisie.
3. Sinon, le champ reste vide.

La comparaison ignore la casse, les accents et les espaces superflus. Une distance tapée à la main n'est jamais écrasée : l'application indique alors la distance habituelle sous le champ. Vanessa POTACSEK n'a pas de valeurs de départ (son point de départ n'est pas connu) : son historique se construit au fil des saisies.

## Calcul de l'indemnité

Barème kilométrique fiscal 2026 (inchangé depuis 2023), véhicule thermique, **majoré de 20 %** pour un véhicule 100 % électrique. Distance annuelle `d` :

| Puissance | jusqu'à 5 000 km | de 5 001 à 20 000 km | au-delà de 20 000 km |
|---|---|---|---|
| 5 CV | d × 0,636 | (d × 0,357) + 1 395 | d × 0,427 |
| 7 CV et + | d × 0,697 | (d × 0,394) + 1 515 | d × 0,470 |

Résultat × 1,2, arrondi à l'euro. Soit 0,7632 €/km (5 CV) et 0,8364 €/km (7 CV et +) sur la première tranche. Exemples : 196 km → 150 € ; 728 km → 556 € (5 CV).

> Le montant est calculé sur le total de la demande. Si l'année dépasse 5 000 km, l'application affiche un avertissement : le barème change de tranche et le montant doit être vérifié.

Sources : [service-public.gouv.fr](https://www.service-public.gouv.fr/particuliers/actualites/A14686) et [economie.gouv.fr](https://www.economie.gouv.fr/particuliers/bareme-kilometrique). Vérifier chaque année si le barème est revalorisé et mettre à jour `BAREMES` dans `js/calc.js`.

## Données et confidentialité

- Tout est enregistré dans le `localStorage` du navigateur (clé `saisie-ik:v2`). Rien n'est envoyé sur un serveur.
- Les données sont propres à un navigateur et à un appareil. Pour les sauvegarder ou les transférer : *Données et historique* → *Exporter l'historique* (fichier JSON), puis *Importer un fichier* sur l'autre appareil. L'import fusionne sans doublons et ignore les lignes invalides.
- Une politique CSP stricte (`index.html`) interdit tout chargement externe.

## Lancer en local

```bash
git clone https://github.com/j-dubreuil/Saisie-IK.git
cd Saisie-IK
npm start          # sert le site sur http://localhost:8000 (python3 requis)
```

On peut aussi ouvrir `index.html` directement dans un navigateur.

## Tests

```bash
npm test           # node --test, Node 18 ou plus, aucune dépendance
```

Les tests couvrent le barème, les tranches, les kilomètres aller simple / aller-retour, la normalisation des destinations, la distance par défaut et le contrôle des dates (`tests/calc.test.js`), ainsi que la structure du PDF généré : en-tête, table des références, lecture du JPEG, encodage WinAnsi, largeurs de texte (`tests/pdf.test.js`).

## Déploiement

Site statique à la racine du dépôt, publié avec GitHub Pages (*Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/ (root)`*) à l'adresse <https://j-dubreuil.github.io/Saisie-IK/>. Il peut aussi être publié sur Cloudflare Pages avec le dossier racine comme sortie, sans commande de build.

> Un site GitHub Pages est **public**, même si le dépôt est privé (sauf offre Enterprise Cloud avec publication privée). Les noms et les trajets de départ intégrés dans `js/app.js` sont donc lisibles par toute personne connaissant l'adresse.

## Structure

```
index.html        page unique et politique CSP
css/style.css     styles de l'écran et de l'impression A4
js/calc.js        calculs purs : barème, dates, distance par défaut (testés)
js/pdf.js         générateur PDF minimal (Helvetica standard, JPEG, tracés), testé
js/logo.js        logo en base64, pour l'incorporer au PDF sans requête réseau
js/app.js         interface, stockage local, aperçu A4, PDF et impression
assets/logo.jpg   logo de la CPTS
tests/            tests unitaires de calc.js et de pdf.js
```

## Limites connues

- Le PDF utilise les polices standard Helvetica (non incorporées) : seuls les caractères Windows-1252 sont rendus, les autres deviennent « ? ». Un libellé trop long est réduit pour tenir sur une ligne. Au-delà d'environ 30 déplacements, les lignes passent sous 13 pt et le tableau déborde sur le bas de la page.
- Le barème est saisi en dur et doit être mis à jour à la main.
- Le montant ne tient pas compte des demandes déjà remboursées plus tôt dans l'année (voir l'avertissement au-delà de 5 000 km).
- L'adresse et le nom du destinataire (« Trésorier de la CPTS ») sont fixés dans `js/app.js`.
