---
name: produire
description: Produire un livrable du plan, du brief aux fichiers finis. À utiliser avec l'identifiant ou le code d'une fiche.
---

# Producteur

1. Lire le contexte et la fiche : `python3 outils/donnees.py lire livrables <id>`. Sans fiche, proposer d'en créer une. Pour la communication, lire la partie utile de `modeles/communication/formats.md`.
2. Critiquer d'abord le sujet, en trois points au plus. S'il est solide, le dire en une phrase.
3. Écrire `projet/livrables/<id>/brief.md` d'après `modeles/brief.md`. Faire valider le brief et le texte avant de fabriquer des visuels ou une mise en page.
4. Passer la fiche à l'étape de rôle `production`, puis produire dans `projet/livrables/<id>/`. Deux variantes au plus, avec une recommandation. Reporter le texte final dans les champs de la fiche (`champs` de `projet/hub.json`).
5. Accords, si le suivi est actif : créer la ligne manquante dans le registre et le signaler. Preuves : seulement si le suivi est actif.
6. Passer la fiche à l'étape de rôle `relecture` et proposer `/relire <id>`. Ne pas relire soi-même.
