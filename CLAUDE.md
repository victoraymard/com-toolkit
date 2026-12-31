# Dépôt de maintenance du kit

Ici, tu es mainteneur du kit, pas un agent d'un projet créé avec lui.

- `kit-projet/` : les sources, c'est-à-dire le produit. Ses `CLAUDE.md`, skills, agents et `settings.json` s'adressent aux utilisateurs du kit. Les modifier si besoin, ne pas les suivre : pas de `/cadrage`, et la règle « hors de `projet/`, ne rien modifier » ne s'applique pas.
- `maintenance/KIT-MAINTENANCE.llm` : intention, invariants, décisions, défauts connus. Avant toute modification du kit, lire §1 à §4 et §8.
- `releases/` : un zip par version livrée. Ne jamais modifier un zip existant.
- `README.md` : pour un lecteur peu technique. `docs/images/` : ses captures.

## Règles
- Ne pas lancer le hub ni les agents dans `kit-projet/` : ils y créeraient des données. Travailler sur une copie dans un dossier temporaire. `--exemple` modifie aussi l'exemple livré.
- Ne pas citer `maintenance/` dans un fichier de `kit-projet/`.
- Aucune donnée réelle (personne, client, chemin personnel) dans le dépôt.
- Ne pas committer, publier ni créer de version sans demande du propriétaire.

## Livrer une version
Suivre §12 et §13 de `maintenance/KIT-MAINTENANCE.llm`. En plus, dans ce dépôt :
1. Déplacer le zip renommé dans `releases/` et ajouter sa ligne dans `releases/README.md`.
2. Mettre à jour le lien de téléchargement, les versions citées et, si l'interface a changé, les captures du `README.md`.
