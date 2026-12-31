---
name: relire
description: Faire relire un livrable par un agent indépendant qui n'a pas participé à sa production. À utiliser avant toute validation.
---

# Relecture indépendante

1. Lancer l'agent `relecteur` avec, pour seule consigne, l'identifiant de la fiche. Ne pas lui résumer la conversation, ne pas défendre le travail. Ne pas utiliser un agent qui hérite de la conversation.
2. Présenter son verdict tel quel, avec le lien vers `projet/livrables/<id>/relecture.md`.
3. Publiable : demander la validation au valideur. À corriger : corriger, puis relancer une relecture si le fond a changé.
4. Passer à l'étape de rôle `valide` seulement après un accord explicite du valideur.
