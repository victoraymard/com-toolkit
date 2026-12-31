# Kit de projet

**Un dossier prêt à l'emploi pour organiser ta communication sur les réseaux sociaux, avec l'aide de Claude.**

Tu expliques ton projet une fois. Le kit t'aide ensuite à trouver des idées, à planifier tes publications, à les écrire et à les faire relire. Tu suis tout dans une page qui s'ouvre dans ton navigateur : le **hub**.

![La page Idées du hub, avec des propositions de publications à mettre au plan ou à écarter](docs/images/hub-idees.png)

- **Tes fichiers restent dans un dossier sur ton ordinateur.** Le hub n'envoie rien sur Internet. Quand tu fais travailler Claude, il lit les fichiers utiles à ta demande.
- **Rien n'est publié à ta place.** Les agents proposent, tu décides et tu publies toi-même.
- **Tu peux regarder avant de te lancer.** Un exemple rempli, avec une entreprise fictive, est fourni.

## Ce qu'il te faut

| | Pourquoi |
|---|---|
| Un ordinateur Mac ou Windows | Le kit s'utilise sur ordinateur, pas sur téléphone |
| [Python 3](https://www.python.org/downloads/), gratuit | Il fait fonctionner le hub. Tu l'installes une fois, puis tu n'y touches plus |
| [L'application Claude](https://claude.com/download), avec un compte qui donne accès à Claude Code | C'est là que tu parles aux agents. Le hub s'ouvre aussi sans elle |

## Installer le kit

1. Ouvre **[kit-projet-1.0.1.zip](releases/kit-projet-1.0.1.zip)**, puis clique sur le bouton de téléchargement (la flèche vers le bas).
2. Décompresse le fichier et donne au dossier le nom de ton projet. Garde un dossier par projet.
3. Ouvre le hub :
   - **Mac** : double-clique sur `lancer.command`.
   - **Windows** : double-clique sur `lancer.bat`.

Une fenêtre de texte s'ouvre, puis le hub apparaît dans ton navigateur. Laisse cette fenêtre ouverte tant que tu utilises le hub.

> **Ton Mac refuse d'ouvrir le fichier ?** C'est normal la première fois, car il vient d'Internet. Ouvre **Réglages Système**, puis **Confidentialité et sécurité**, descends jusqu'au message qui parle de `lancer.command` et clique sur **Ouvrir quand même**.

## Tes premiers pas

**1. Présente ton projet.** Le hub s'ouvre sur la page Cadrage. Réponds à ce que tu sais et coche « Je ne sais pas encore » pour le reste.

![La page Cadrage du hub, avec les premières questions sur le projet](docs/images/hub-cadrage.png)

**2. Passe le relais à Claude.** Dans l'application Claude, ouvre l'onglet **Code**, choisis le dossier de ton projet, puis écris `/cadrage`. L'agent lit tes réponses et pose les questions qui manquent.

**3. Demande des idées.** Écris `/etude` pour étudier ton domaine, puis `/idees`. Les propositions apparaissent dans le hub : tu gardes celles qui te plaisent.

## Ce que tu peux demander

Chaque commande s'écrit dans Claude, comme un message.

| Tu veux… | Écris |
|---|---|
| Expliquer ton projet | `/cadrage` |
| Mieux connaître ton domaine et ton public | `/etude` |
| Trouver des idées de publications | `/idees` |
| Recevoir des lectures utiles sur ton secteur | `/veille-hebdo` |
| Décider quoi publier et quand | `/planifier` |
| Préparer une publication | `/produire` |
| La faire relire par un œil neuf | `/relire` |
| Tirer les leçons des résultats | `/mesurer` |
| Garder une trace des décisions | `/noter` |

Pas besoin de tout utiliser : `/cadrage` puis `/idees` suffisent pour commencer.

## Questions fréquentes

**Où sont mes données ?**
Dans le sous-dossier `projet/` de ton dossier. C'est le seul à sauvegarder.

**Comment voir l'exemple ?**
Dans l'application Claude, ouvre le dossier du kit dans l'onglet Code et demande : « Ouvre le hub avec l'exemple ». Les chiffres et les liens de cet exemple n'ont pas été vérifiés : ne les réutilise pas.

**Le hub ne s'ouvre pas.**
Vérifie que Python 3 est installé, puis relance le fichier. Si le hub est déjà ouvert, va à l'adresse http://localhost:8790.

**Est-ce que les agents peuvent se tromper ?**
Oui. Relis ce qu'ils écrivent et ouvre les sources avant une décision importante.

**Je peux partager mon projet ?**
Oui, mais ton dossier contient tes informations. Le fichier `LISEZMOI.md`, dans le kit, explique comment préparer un zip à partager.

**Le kit a-t-il été testé partout ?**
Pas encore : la 1.0.1 est une pré-version. Le kit a été essayé sur Linux, et le hub s'ouvre sur Mac. Windows n'a pas été essayé.

## Pour faire évoluer le kit

Cette partie s'adresse à la personne qui maintient le kit. Pour t'en servir, tu n'en as pas besoin.

| Dossier | Contenu |
|---|---|
| [`releases/`](releases/) | Les versions prêtes à télécharger |
| [`kit-projet/`](kit-projet/) | Le code source du kit |
| [`maintenance/`](maintenance/) | Les raisons des choix, les défauts connus, la marche à suivre pour livrer une version |

Ouvre la racine de ce dépôt dans Claude Code et décris le changement voulu : `CLAUDE.md` lui indique comment travailler.

## Licence

Le kit est sous [licence MIT](LICENSE) : tu peux l'utiliser, le modifier et le partager, à condition de garder le fichier de licence. Ce que tu écris dans ton projet reste à toi.

Les polices Barlow et Barlow Condensed sont distribuées sous [licence OFL](kit-projet/hub/polices/LICENCE-Barlow-OFL.txt).
