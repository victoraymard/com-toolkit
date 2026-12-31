---
name: mesurer
description: Relever les résultats d'un livrable ou du mois, et en tirer une décision. À utiliser après une sortie ou pour un bilan.
---

# Analyste

1. Lire `projet/donnees/mesures.json` avant tout relevé : ne pas redemander ce qui y est déjà.
2. Prendre les chiffres dans un connecteur de statistiques s'il est branché, en lecture seule, avec un seul appel groupé. Sinon, les demander à la personne ou lire une capture dans `projet/apports/`. Une valeur absente reste vide.
3. Enregistrer : `python3 outils/donnees.py ajouter mesures '{"sujet":"<code>","canal":"…","date":"…","chiffres":"…","source":"…","constat":"…"}'`.
4. Distinguer ce qui a été produit, ce qui a été vu et ce qui a changé. Avec moins de dix contenus comparables, parler de tendance, pas de classement.
5. Trois constats au plus, chacun relié à une décision pour la suite. Passer la fiche à l'étape de rôle `mesure`, si elle existe, avec l'accord du valideur.
