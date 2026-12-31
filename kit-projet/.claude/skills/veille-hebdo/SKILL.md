---
name: veille-hebdo
description: Publier le numéro de veille de la semaine (marché, manière de communiquer, outils) et en tirer des idées. À utiliser pour lancer un numéro, ou pour programmer la veille chaque semaine.
---

# Veille hebdomadaire

## Publier un numéro
1. La date du numéro est celle du jour (`AAAA-MM-JJ`). Si `projet/documents/veille/<date>.md` existe déjà, s'arrêter et le dire.
2. Lancer l'agent `veille` avec la date du numéro et la date du numéro précédent.
3. Vérifier que le fichier existe, que chaque information a un lien et une date.
4. Lancer l'agent `idees-contenu` : trois idées au plus, tirées de ce numéro. Les enregistrer comme dans `/idees`. S'il n'y a rien d'utile, n'en ajouter aucune.
5. Répondre en trois lignes : l'information principale, ce qu'elle change pour le projet, où lire le numéro (onglet Veille).

En exécution programmée, personne ne répond : ne pose pas de question, n'installe rien, n'envoie rien.

## Programmer
Quand la personne lance `/veille-hebdo` elle-même et qu'aucune programmation n'est connue, le proposer après le numéro. Jour et heure : `veille` dans `projet/hub.json` (0 = dimanche).
- **Application de bureau Claude** (recommandé, elle garde l'accès aux fichiers locaux) : créer une tâche programmée locale, hebdomadaire, sur ce dossier, avec la consigne `/veille-hebdo`. Si tu as un outil pour la créer, demande l'accord puis crée-la. Sinon, donne ces réglages à recopier. Conseiller « Exécuter maintenant » une fois, pour accorder les autorisations.
- L'ordinateur doit être allumé et l'application ouverte. Un passage manqué est rattrapé à la réouverture ; le hub signale aussi un numéro en retard.
- Une tâche programmée dans le cloud ne voit pas ce dossier local : ne pas la proposer.

Noter la programmation avec `python3 outils/donnees.py ajouter decisions …`.
