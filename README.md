# Suivi pluriannuel des indicateurs – Enseignants-chercheurs (DISP)

Application web qui remplace le « Rapport d'activité individuel » au format Word.
Chaque membre saisit son rapport une fois par an, rubrique par rubrique. Ses publications
sont importées depuis HAL grâce à son idHal. La direction suit l'avancement de la campagne
et consulte les indicateurs du laboratoire d'une année sur l'autre.

## Démarrage rapide (poste local)

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/flask --app app run
```

Ouvrez ensuite http://localhost:5000. Au premier lancement, la page **Installation** crée le compte
administrateur et la campagne de l'année en cours.

## Fonctionnement

**Pour la direction ou le gestionnaire (administrateur)**
1. Dans **Années**, ouvrez la campagne (ex. 2026) et fixez une date limite.
2. Dans **Membres**, ajoutez les membres un par un ou en lot (`Prénom; Nom; e-mail; idHal`).
   Chaque membre reçoit un **lien d'accès personnel** à lui transmettre par e-mail : il y choisit son mot de passe.
3. La page **Campagne** suit l'avancement de chacun : état du rapport, % de rubriques complétées,
   nombre de publications HAL et dépôts hors collection DISP. Le bouton « Synchroniser HAL pour tous »
   met à jour toutes les publications.
4. La page **Indicateurs** présente les totaux par année, un filtre par axe, un graphique et le détail par membre.
   Exports disponibles : indicateurs CSV (compatible Excel), publications CSV, sauvegarde JSON.
5. Pour chaque rapport : version imprimable (fidèle au modèle papier, enregistrable en PDF), validation, réouverture.

**Pour le membre**
- Une carte par année, puis un formulaire découpé en 6 rubriques avec une barre d'avancement.
  L'enregistrement est automatique.
- Le bouton **« Reprendre de N-1 »** recopie les éléments récurrents : axes, réseaux, projets acceptés ou en cours,
  collaborations, responsabilités, heures d'enseignement, encadrements en cours.
- La case **« Néant cette année »** sur chaque item distingue « rien à déclarer » de « pas encore rempli ».
- La rubrique **Publications** importe les dépôts HAL de l'année (idHal + année de production) et les classe par type.
  Elle signale les dépôts absents de la collection `DISP`. On peut aussi écarter un dépôt mal attribué (homonymie).
- Le bouton **Soumettre** verrouille le rapport. Il reste possible de le rouvrir tant que la campagne est ouverte.
- La page **Mes rapports** affiche l'évolution pluriannuelle de ses propres indicateurs.

## Adapter l'outil

| Fichier | Rôle |
|---|---|
| `config.py` | nom du labo, code de la collection HAL, axes scientifiques, rubriques ajoutées |
| `form_config.py` | **structure du formulaire** : rubriques, colonnes des tableaux, listes déroulantes, éléments récurrents |
| `indicators.py` | liste et calcul des indicateurs agrégés |
| `hal.py` | requêtes à l'API HAL et regroupement des types de documents |

Les réponses sont stockées par identifiant d'item. On peut donc faire évoluer le formulaire d'une année
sur l'autre sans perdre les données des années précédentes.

## Version de démonstration statique (GitHub Pages)

Le dossier `docs/` contient une version 100 % navigateur, sans serveur, pour faire tester et valider le formulaire :
- formulaire par rubrique, reprise N-1, import HAL direct depuis le navigateur, version imprimable ;
- les saisies restent dans le navigateur de chaque testeur (localStorage), qui peut les **exporter en JSON** ;
- l'onglet **Vue direction** consolide les fichiers JSON reçus des membres : indicateurs par année, filtre par axe, export CSV.

Après toute modification de `form_config.py`, `config.py`, `indicators.py` ou des styles, régénérez la version statique :
```bash
python3 build_static.py
```

Publication : poussez le dépôt sur GitHub, puis **Settings → Pages → Build and deployment → Deploy from a branch**,
branche `main`, dossier `/docs`. Le site est en ligne après une à deux minutes, à l'adresse
`https://<compte>.github.io/<depot>/`. Test en local : `python3 -m http.server -d docs 8000`.

## Déploiement sur Render (proof of concept)

Le fichier `render.yaml` décrit tout le déploiement :
1. Poussez ce dépôt sur GitHub ou GitLab (privé de préférence).
2. Sur https://render.com : **New → Blueprint**, connectez le compte GitHub/GitLab et choisissez le dépôt.
   Render crée le service web, un disque de 1 Go pour la base et les secrets (`SECRET_KEY`, `SETUP_TOKEN`).
3. Dans le service, onglet **Environment**, copiez la valeur de `SETUP_TOKEN`.
4. Ouvrez l'URL `https://….onrender.com` : la page d'installation demande ce code, puis crée votre compte administrateur.

Coût : environ 7 $/mois (offre *Starter* + disque). L'offre gratuite ne convient pas, car elle efface les données
à chaque mise en veille de l'instance (après 15 min d'inactivité).

## Mise en production (recommandé)

- Hébergez l'application sur un serveur du labo ou de l'établissement, derrière un proxy HTTPS (nginx / Apache) :
  ```bash
  .venv/bin/pip install gunicorn
  .venv/bin/gunicorn -w 2 -b 127.0.0.1:8000 app:app
  ```
- Toutes les données tiennent dans **`instance/suivi.db`** (SQLite). Sauvegardez ce fichier régulièrement.
  Le fichier `instance/secret_key` signe les sessions : gardez-le privé.
- Administrateur sans accès (mot de passe oublié) : générez un lien de réinitialisation avec
  `.venv/bin/flask --app app reset-password prenom.nom@exemple.fr --url https://adresse-de-l-appli`.
  Pour les autres membres, l'administrateur utilise le bouton « Nouveau lien » de la page Membres.
- Variables d'environnement possibles : `SECRET_KEY` et `SUIVI_DB` (chemin de la base).
- Aucun serveur de mail n'est nécessaire : les liens d'accès sont générés et copiés par l'administrateur.
  Pour aller plus loin, on peut brancher le CAS / Shibboleth de l'établissement.
