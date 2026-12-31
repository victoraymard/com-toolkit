#!/bin/bash
# Mac : double-clic. S'il est bloqué la première fois : Réglages Système > Confidentialité et sécurité > Ouvrir quand même.
cd "$(dirname "$0")" && python3 hub/serveur.py --ouvrir
