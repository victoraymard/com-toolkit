# Kit de projet

Un dossier pour lancer un projet avec une squad d'agents Claude et un hub qui montre tout. Les fichiers restent sur ton ordinateur.

## Démarrer
1. Copie ce dossier et donne-lui le nom du projet. Un dossier par projet.
2. Ouvre le hub : double-clic sur `lancer.command` (Mac) ou `lancer.bat` (Windows). Il s'ouvre sur la page de cadrage. Il faut Python 3. Si ton Mac bloque le premier lancement, ouvre Réglages Système, puis Confidentialité et sécurité, et clique sur « Ouvrir quand même ».
3. Réponds à ce que tu sais, et dépose tes documents.
4. Ouvre le même dossier dans Claude Code et tape `/cadrage`. L'agent pose ses questions, écrit la fiche de contexte et te propose une interface adaptée au projet. Tu l'essaies dans le hub avant de l'adopter.
5. Continue avec `/etude`, puis `/idees`.

Pour voir un projet rempli : `python3 hub/serveur.py --exemple --ouvrir`. L'entreprise de l'exemple est fictive.

## La squad
| Commande | Agent | Ce qu'il fait |
|---|---|---|
| `/cadrage` | Cadrage | Comprend le projet, pose les questions, règle le projet et propose l'interface |
| `/etude` | Étude marketing | Étudie le domaine selon l'état du projet, avec ses sources |
| `/idees` | Idées de contenu | Propose des sujets et des types de contenu |
| `/veille-hebdo` | Veille | Écrit le numéro de la semaine : marché, manière de communiquer, outils |
| `/planifier` | Stratège | Choisit quoi faire et quand |
| `/produire` | Producteur | Écrit le brief et fabrique le livrable |
| `/relire` | Relecteur | Relit sans avoir vu la conversation |
| `/mesurer` | Analyste | Relève les chiffres et propose une décision |
| `/noter` | Greffier | Note les décisions après ton accord |

Rien n'est publié par un agent. La personne nommée au cadrage valide.

## La veille chaque semaine
Dans l'application de bureau Claude, crée une tâche programmée **locale**, hebdomadaire, sur ce dossier, avec la consigne `/veille-hebdo`. Lance-la une fois avec « Exécuter maintenant » pour accorder les autorisations. L'application doit être ouverte et l'ordinateur allumé ; un passage manqué est rattrapé à la réouverture. L'onglet Veille signale un numéro en retard.

Documentation : https://code.claude.com/docs/en/desktop-scheduled-tasks

## Preuves et accords
Le suivi des preuves est **facultatif** et désactivé au départ. Tu l'actives dans Projet, puis Interface. Même actif, il signale sans bloquer. Le suivi des accords fonctionne pareil ; il est actif dans le modèle communication.

## Partager
- **Zip du kit vierge** : `python3 outils/partager.py`. Le contenu de `projet/` n'est pas inclus.
- **Zip avec le projet** : `python3 outils/partager.py --avec-projet --mots "nom1,nom2"`. L'outil cherche les e-mails, téléphones, clés et chemins personnels, plus tes mots. Il ne lit pas les images et ne remplace pas ta relecture.
- **Git, le kit seul** : le dossier est prêt, `projet/` est exclu par `.gitignore`.
- **Git, avec le projet** : retire les deux lignes `/projet/` de `.gitignore`, et choisis un dépôt privé. Ajoute-y `/projet/apports/` et `/projet/_corbeille/`. Deux personnes ne modifient pas la même fiche en même temps : Git ne sait pas fusionner ces fichiers proprement.

## Ce que contient le dossier
| Dossier | Rôle |
|---|---|
| `projet/` | Tout ce qui est propre au projet. C'est le dossier à sauvegarder |
| `hub/` | Le hub, sans dépendance ni appel à Internet |
| `.claude/` | Les agents, leurs commandes et les autorisations |
| `modeles/` | Modèles de documents, questions du cadrage, interfaces de départ |
| `outils/` | Lecture et écriture des données, partage |
| `exemple/` | Un projet fictif |

## Limites
- Le hub s'ouvre seulement sur ton ordinateur : http://localhost:8790. Il n'a pas de compte ni de mot de passe.
- Le hub fonctionne sans Claude. Les agents ont besoin de Claude Code et d'une connexion.
- Les autorisations fournies laissent les agents écrire dans `projet/`, chercher et lire sur le web. Tu peux les changer dans `.claude/settings.json`.
- Une étude ou une veille écrite par un agent peut se tromper : ouvre les sources avant une décision importante.

## Licence
Le kit est sous licence MIT (fichier `LICENSE`) : tu peux l'utiliser, le modifier et le partager, à condition de garder ce fichier. Elle porte sur le kit, pas sur ce que tu écris dans `projet/`. Polices Barlow et Barlow Condensed sous licence OFL, jointe dans `hub/polices/`.
