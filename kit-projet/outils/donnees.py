#!/usr/bin/env python3
"""Lire et écrire les données du hub depuis un agent, sans abîmer les fichiers.

  python3 outils/donnees.py lire livrables [id]
  python3 outils/donnees.py ajouter idees '{"titre": "…"}'
  python3 outils/donnees.py modifier livrables ID '{"statut": "relecture"}'   (null retire un champ)
  python3 outils/donnees.py proposer-interface chemin.json      {"raisons": ["…"], "config": {…}}
  python3 outils/donnees.py cadrage-fait
  python3 outils/donnees.py verifier

Texte long, apostrophes ou plusieurs fiches : écrire le JSON (un objet ou une liste) dans
projet/brouillon.json, puis mettre @projet/brouillon.json à la place du JSON. Le brouillon est
effacé une fois enregistré. L'entrée standard marche aussi, avec -.
"""
import json
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "hub"))
import magasin as m  # noqa: E402


def objet(t):
    if t.startswith("@"):
        with open(t[1:], encoding="utf-8") as f:
            t = f.read()
    try:
        return json.loads(sys.stdin.read() if t == "-" else t)
    except json.JSONDecodeError as e:
        raise m.Erreur(f"JSON invalide : {e}")


def ranger(a):
    """Efface les brouillons du dossier projet/ une fois enregistrés."""
    for x in a:
        c = os.path.realpath(x.lstrip("@"))
        if os.path.dirname(c) == m.PROJET and "brouillon" in os.path.basename(c) and os.path.isfile(c):
            os.remove(c)


def main(a):
    if not a or a[0] in ("-h", "--help"):
        return print(__doc__)
    m.initialiser()
    if a[0] == "lire":
        docs = m.lire_coll(a[1])
        if len(a) > 2:
            docs = [d for d in docs if d["id"] == a[2]]
            if not docs:
                raise m.Erreur(f"« {a[2]} » est absent de {a[1]}")
        print(json.dumps(docs, ensure_ascii=False, indent=1))
    elif a[0] == "ajouter":
        d = objet(a[2])
        for x in d if isinstance(d, list) else [d]:
            print("ajouté :", m.ajouter(a[1], x))
    elif a[0] == "modifier":
        print("version", m.modifier(a[1], a[2], objet(a[3])))
    elif a[0] == "proposer-interface":
        p = objet(a[1] if a[1] == "-" or a[1].startswith("@") else "@" + a[1])
        m.verifier_config(p.get("config"))
        m.ecrire(m.chemin("hub-propose.json"), {"raisons": p.get("raisons") or [], "config": p["config"]})
        print("Proposition visible dans le hub : Projet > Interface.")
    elif a[0] == "cadrage-fait":
        with m.verrou():
            c = m.lire(m.chemin("cadrage.json"), {})
            c.update(etat="fait", valideLe=m.maintenant()[:10])
            m.ecrire(m.chemin("cadrage.json"), c)
        print("Cadrage marqué comme validé.")
    elif a[0] == "verifier":
        m.verifier_config(m.config())
        for c in m.COLLECTIONS:
            print(f"{c} : {len(m.lire_coll(c))}")
    else:
        raise m.Erreur("commande inconnue, voir --help")


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
        ranger(sys.argv[2:])
    except (m.Erreur, OSError) as e:
        sys.exit(f"Erreur : {e}")
    except IndexError:
        sys.exit("Erreur : il manque un argument, voir --help")
