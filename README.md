# Saisie IK

Application web pour préparer la **demande d'indemnités kilométriques** de la CPTS des Coteaux Rhodaniens : on saisit les déplacements, l'application calcule les kilomètres et le montant, puis produit le document au même format que la demande habituelle (en-tête vert et orange, tableau, totaux, mention « Transmis au Trésorier de la CPTS »).

C'est un site statique : pas de serveur, pas de compte, aucune dépendance externe. Les données restent dans le navigateur.

## Utilisation

1. **Choisir la personne** : Ludovic VERRIER (5 CV) ou Vanessa POTACSEK (7 CV et +). Les deux véhicules sont 100 % électriques.
2. **Saisir un déplacement** : date, destination, distance aller, puis *Aller simple* ou *Aller-retour*. Les kilomètres comptés sont doublés pour un aller-retour.
3. **Après chaque saisie**, deux choix : *Ajouter un autre déplacement* ou *Éditer le document*.
4. **Éditer le document** : l'aperçu A4 s'affiche, la date de signature est modifiable, puis *Imprimer / enregistrer en PDF*. Dans la fenêtre d'impression, choisir « Enregistrer au format PDF », format A4, marges « Aucune », sans en-têtes ni pieds de page. Le nom de fichier proposé est du type `Demande IK - CPTS Coteaux - L.Verrier Janv-Juin 2026`.
5. **Nouvelle demande** vide la liste en cours et garde les déplacements dans l'historique.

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

Les tests (`tests/calc.test.js`) couvrent le barème, les tranches, les kilomètres aller simple / aller-retour, la normalisation des destinations et la distance par défaut.

## Déploiement

Site statique à la racine du dépôt : activer GitHub Pages (*Settings → Pages → Deploy from a branch → `main` / root*), ou le publier sur Cloudflare Pages avec le dossier racine comme sortie, sans commande de build.

## Structure

```
index.html        page unique et politique CSP
css/style.css     styles de l'écran et de l'impression A4
js/calc.js        calculs purs : barème, distance par défaut (testés)
js/app.js         interface, stockage local, aperçu et impression
assets/logo.jpg   logo de la CPTS
tests/            tests unitaires de calc.js
```

## Limites connues

- Le PDF passe par l'impression du navigateur : pas de fichier généré côté serveur.
- Le barème est saisi en dur et doit être mis à jour à la main.
- Le montant ne tient pas compte des demandes déjà remboursées plus tôt dans l'année (voir l'avertissement au-delà de 5 000 km).
- L'adresse et le nom du destinataire (« Trésorier de la CPTS ») sont fixés dans `js/app.js`.
