#!/usr/bin/env python3
"""Préparer un zip à partager, après une recherche de données privées.

  python3 outils/partager.py                      le kit seul, sans ton projet
  python3 outils/partager.py --avec-projet        le kit et le projet (corbeille exclue)
  python3 outils/partager.py --mots "Dupont,Acme" cherche aussi ces mots
  python3 outils/partager.py --quand-meme         crée le zip malgré les alertes, après lecture
"""
import argparse
import datetime
import os
import re
import sys
import zipfile

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KIT = ["CLAUDE.md", "LISEZMOI.md", "LICENSE", "VERSION", ".gitignore", "lancer.command", "lancer.bat", ".claude", "hub", "outils", "modeles", "exemple"]
SAUTE = {"__pycache__", ".git", ".DS_Store", "settings.local.json", "_corbeille", ".verrou"}
MOTIFS = {
    "adresse e-mail": r"[\w.+-]+@[\w-]+\.[a-zA-Z]{2,}",
    "numéro de téléphone": r"(?<![\w.])(?:\+\d{2}|0)[ .]?[1-9](?:[ .]?\d{2}){4}(?!\w)",
    "clé ou jeton": r"\b(?:sk-[\w-]{16,}|gh[pousr]_\w{20,}|xox[abp]-[\w-]{10,}|AKIA[0-9A-Z]{16}|ntn_\w{20,}|figd_[\w-]{20,}|AIza[\w-]{30,})|(?i:api[_-]?key|token|mot de passe|password)\s*[:=]\s*[\"']?[\w-]{12,}",
    "chemin personnel": r"(?:/Users/|/home/|[A-Z]:\\Users\\)[\w.-]+",
    "lien vers un service privé": r"https?://(?:www\.)?(?:notion\.so|[\w-]+\.notion\.site|docs\.google\.com|drive\.google\.com|figma\.com/(?:file|design)|app\.slack\.com)/\S+",
}


def fichiers(noms):
    for n in noms:
        c = os.path.join(RACINE, n)
        if os.path.isfile(c):
            yield c
        for d, sous, fs in os.walk(c):
            sous[:] = sorted(x for x in sous if x not in SAUTE)
            for f in sorted(fs):
                if f not in SAUTE and not os.path.islink(os.path.join(d, f)):
                    yield os.path.join(d, f)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--avec-projet", action="store_true")
    p.add_argument("--quand-meme", action="store_true")
    p.add_argument("--mots", default="")
    a = p.parse_args()
    motifs = dict(MOTIFS)
    for m in filter(None, (x.strip() for x in a.mots.split(","))):
        motifs[f"mot « {m} »"] = r"(?i)(?<!\w)" + re.escape(m) + r"(?!\w)"
    liste = [(c, os.path.relpath(c, RACINE)) for c in fichiers(KIT + (["projet"] if a.avec_projet else []))]
    alertes, opaques = 0, []
    for c, rel in liste:
        try:
            with open(c, encoding="utf-8") as f:
                texte = f.read()
        except UnicodeDecodeError:
            if not rel.startswith("hub" + os.sep):
                opaques.append(rel)
            continue
        for i, ligne in enumerate(texte.splitlines(), 1):
            for nom, m in motifs.items():
                if rel != os.path.join("outils", "partager.py") and re.search(m, ligne):
                    alertes += 1
                    print(f"À relire : {nom}, {rel}, ligne {i}")
    if opaques:
        print("Images, sons et documents non lus par ce contrôle, à regarder toi-même :")
        for o in opaques:
            print("  " + o)
    if alertes and not a.quand_meme:
        sys.exit(f"{alertes} alerte(s). Corrige, ou relance avec --quand-meme après lecture. Aucun zip créé.")
    nom = f"kit-projet-{datetime.date.today().isoformat()}{'-avec-projet' if a.avec_projet else ''}.zip"
    with zipfile.ZipFile(os.path.join(RACINE, nom), "w", zipfile.ZIP_DEFLATED) as z:
        for c, rel in liste:
            z.write(c, os.path.join("kit-projet", rel))
        if not a.avec_projet:
            z.writestr("kit-projet/projet/.gitkeep", "")
    print(f"{nom} : {len(liste)} fichiers. Ce contrôle repère des formes connues, pas les noms de personnes : utilise --mots.")


if __name__ == "__main__":
    main()
