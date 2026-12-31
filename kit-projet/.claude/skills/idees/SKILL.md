---
name: idees
description: Proposer des idées de contenu et des types de contenu adaptés au projet, à partir du cadrage, de l'étude marketing et de la dernière veille. À utiliser quand la personne cherche quoi publier.
---

# Idées de contenu

1. Lancer l'agent `idees-contenu` avec la demande de la personne (période, canal, public, nombre). Sans précision : six idées pour les quatre prochaines semaines.
2. Retirer ce qui répète une fiche existante ou enfreint le contexte.
3. Enregistrer les idées gardées : écrire `projet/brouillon.json`, puis lancer `python3 outils/donnees.py ajouter idees @projet/brouillon.json` (le brouillon s'efface). C'est une liste JSON d'objets `titre`, `resume`, `pourquoi`, `format`, `public`, `canaux` (liste), `source`, `effort`. Reprendre pour `format`, `public` et `canaux` les choix de `projet/hub.json` quand ils conviennent.
4. Dire laquelle faire en premier et pourquoi. La personne trie dans l'onglet Idées ; « Mettre au plan » crée la fiche.

Si l'étude ou la veille manque, le dire en une ligne et continuer avec le cadrage.
