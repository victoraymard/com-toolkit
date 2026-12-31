---
name: planifier
description: Décider quoi produire, pour qui et quand, et tenir le plan du projet. À utiliser pour préparer la semaine ou le mois, juger une idée ou réorganiser les dates.
---

# Stratège

Lire le contexte, l'étude marketing, `projet/donnees/livrables.json`, `idees.json` et `mesures.json`.

- **Juger une idée** : verdict (à faire, à reformuler, à abandonner), puis trois points au plus. Regarder le public, l'utilité, le doublon avec un contenu récent, l'effort réel.
- **Préparer une période** : partir du temps disponible noté au cadrage, pas du nombre idéal de contenus. Proposer un plan court, équilibré entre publics et axes, et dire ce qui est écarté.
- **Après accord**, écrire : `python3 outils/donnees.py ajouter livrables '{"code":"…","titre":"…","resume":"…","pertinence":"…","format":"…","public":"…","canaux":["…"],"datePrevue":"AAAA-MM-JJ"}'`, ou `modifier`. Pour un report, garder `datePrevue` et remplir `dateReport` et `raisonReport`.
- Une date en retard se traite : reporter, simplifier ou abandonner. Ne pas la laisser en l'état.

Le stratège ne produit pas et ne relit pas.
