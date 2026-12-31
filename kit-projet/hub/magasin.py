"""Lecture et écriture des données du projet (dossier projet/).

Un seul module écrit les données : le serveur du hub et l'outil des agents
(outils/donnees.py) passent tous les deux par ici. Un verrou évite que les deux
écrivent en même temps. Bibliothèque standard de Python 3 seulement.
"""
import contextlib
import datetime as dt
import json
import os
import re
import secrets
import time
import unicodedata

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROJET = os.path.realpath(os.environ.get("KIT_PROJET", os.path.join(RACINE, "projet")))
MODELES = os.path.join(RACINE, "modeles")
COLLECTIONS = ("livrables", "idees", "accords", "preuves", "mesures", "decisions", "passations")


class Erreur(Exception):
    pass


def maintenant():
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def chemin(*parties):
    """Chemin sous projet/. Refuse toute sortie du dossier."""
    base = os.path.realpath(PROJET)
    p = os.path.realpath(os.path.join(base, *parties))
    if p != base and not p.startswith(base + os.sep):
        raise Erreur("chemin hors du dossier projet")
    return p


def lire(p, defaut=None):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return defaut
    except json.JSONDecodeError as e:
        raise Erreur(f"{os.path.basename(p)} n'est pas un JSON valide (ligne {e.lineno}). "
                     "Corrige le fichier avant de continuer.")


def ecrire(p, valeur):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    tmp = f"{p}.{secrets.token_hex(4)}.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        if isinstance(valeur, str):
            f.write(valeur)
        else:
            json.dump(valeur, f, ensure_ascii=False, indent=1)
            f.write("\n")
    os.replace(tmp, p)


@contextlib.contextmanager
def verrou(attente=5.0):
    os.makedirs(PROJET, exist_ok=True)
    p = os.path.join(PROJET, ".verrou")
    fin = time.time() + attente
    while True:
        try:
            os.close(os.open(p, os.O_CREAT | os.O_EXCL | os.O_WRONLY))
            break
        except (FileExistsError, PermissionError):
            try:
                if time.time() - os.path.getmtime(p) > 30:  # verrou oublié après un arrêt brutal
                    os.remove(p)
                    continue
            except OSError:
                pass
            if time.time() > fin:
                raise Erreur("les données sont occupées, réessaie dans un instant")
            time.sleep(0.05)
    try:
        yield
    finally:
        with contextlib.suppress(OSError):
            os.remove(p)


def fichier_coll(coll):
    if coll not in COLLECTIONS:
        raise Erreur(f"collection inconnue : {coll}. Collections : {', '.join(COLLECTIONS)}")
    return chemin("donnees", coll + ".json")


def lire_coll(coll):
    return lire(fichier_coll(coll), [])


def config():
    return lire(chemin("hub.json")) or lire(os.path.join(MODELES, "interface-simple.json"))


def identifiant(texte):
    t = unicodedata.normalize("NFKD", str(texte or "")).encode("ascii", "ignore").decode()
    t = re.sub(r"[^A-Za-z0-9]+", "-", t).strip("-").lower()[:40]
    return t or "x-" + secrets.token_hex(4)


def _verifier(coll, data):
    if not isinstance(data, dict):
        raise Erreur("les données doivent être un objet JSON")
    if coll == "livrables" and "statut" in data:
        permis = [s["id"] for s in config()["statuts"]]
        if data["statut"] not in permis:
            raise Erreur(f"statut inconnu : {data['statut']}. Statuts : {', '.join(permis)}")
    for k, v in data.items():
        if k.startswith("date") and v and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(v)):
            raise Erreur(f"{k} : écrire la date AAAA-MM-JJ")


def ajouter(coll, data, id_=None):
    _verifier(coll, data)
    with verrou():
        docs = lire_coll(coll)
        pris = {d["id"] for d in docs}
        base = identifiant(id_ or data.get("code") or data.get("titre") or data.get("qui") or data.get("sujet"))
        i, n = base, 2
        while i in pris:
            i, n = f"{base}-{n}", n + 1
        if coll == "livrables":
            data.setdefault("statut", config()["statuts"][0]["id"])
        docs.append({"id": i, "version": 1, "creeLe": maintenant(), "majLe": maintenant(), "data": data})
        ecrire(fichier_coll(coll), docs)
    return i


def modifier(coll, id_, patch, version=None):
    _verifier(coll, patch)
    with verrou():
        docs = lire_coll(coll)
        for d in docs:
            if d["id"] == id_:
                if version is not None and int(version) != d.get("version"):
                    raise Erreur("la fiche a changé entre-temps, relis-la avant d'écrire")
                for k, v in patch.items():
                    if v is None:
                        d["data"].pop(k, None)
                    else:
                        d["data"][k] = v
                d["version"] = int(d.get("version") or 0) + 1
                d["majLe"] = maintenant()
                ecrire(fichier_coll(coll), docs)
                return d["version"]
    raise Erreur(f"« {id_} » est absent de {coll}")


def supprimer(coll, id_):
    """Retire la ligne et la garde dans projet/_corbeille/."""
    with verrou():
        docs = lire_coll(coll)
        garde = [d for d in docs if d["id"] != id_]
        if len(garde) == len(docs):
            raise Erreur(f"« {id_} » est absent de {coll}")
        p = chemin("_corbeille", coll + ".json")
        ecrire(p, lire(p, []) + [d for d in docs if d["id"] == id_])
        ecrire(fichier_coll(coll), garde)


def verifier_config(c):
    if not isinstance(c, dict):
        raise Erreur("réglages invalides")
    st = c.get("statuts")
    if not isinstance(st, list) or len(st) < 2:
        raise Erreur("il faut au moins deux étapes")
    roles = {"idee", "preparation", "production", "relecture", "valide", "fini", "mesure"}
    ids = set()
    for s in st:
        if not isinstance(s, dict) or not s.get("id") or not s.get("nom") or s.get("role") not in roles:
            raise Erreur("chaque étape a un id, un nom et un role parmi : " + ", ".join(sorted(roles)))
        if s["id"] in ids:
            raise Erreur("deux étapes ont le même id : " + s["id"])
        ids.add(s["id"])
    if not any(s["role"] == "fini" for s in st):
        raise Erreur("une étape doit avoir le role « fini »")
    if not re.fullmatch(r"#[0-9A-Fa-f]{6}", str(c.get("couleur", ""))):
        raise Erreur("couleur : écrire #RRVVBB")
    vues = {"semaine", "kanban", "calendrier", "idees", "veille"}
    on = c.get("onglets")
    if not isinstance(on, list) or not on or not set(map(str, on)) <= vues or c.get("accueil") not in on:
        raise Erreur("onglets : au moins un parmi " + ", ".join(sorted(vues)) + " ; accueil doit en faire partie")
    if c.get("theme") not in ("auto", "clair", "sombre"):
        raise Erreur("theme : auto, clair ou sombre")
    for bloc, cles in {"vocabulaire": ("un", "des", "nouveau", "fini", "dateFin"), "noms": ("format", "public", "axe", "canaux")}.items():
        if not isinstance(c.get(bloc), dict) or not all(isinstance(c[bloc].get(k), str) and c[bloc][k] for k in cles):
            raise Erreur(f"{bloc} : remplir " + ", ".join(cles))
    if not isinstance(c.get("nom"), str) or not c["nom"]:
        raise Erreur("il manque le nom du projet")
    li = c.get("listes")
    if not isinstance(li, dict) or set(li) != {"format", "public", "axe", "canaux"} or not all(isinstance(v, list) and all(isinstance(x, str) for x in v) for v in li.values()):
        raise Erreur("listes : format, public, axe et canaux, chacune une liste de textes")
    reserves = {"titre", "code", "format", "public", "axe", "canaux", "statut", "datePrevue", "dateReport", "datePubliee", "raisonReport", "reports",
                "heure", "lien", "accord", "accordNote", "preuve", "preuveNote", "resume", "pertinence", "notes", "id"}
    ch, vus = c.get("champs"), set()
    if not isinstance(ch, list):
        raise Erreur("champs : une liste, vide au besoin")
    for x in ch:
        if not isinstance(x, dict) or not re.fullmatch(r"[a-z][A-Za-z0-9]*", str(x.get("id", ""))) or not isinstance(x.get("nom"), str) or x.get("type") not in ("court", "long", "lien"):
            raise Erreur("chaque champ a un id (lettres et chiffres), un nom et un type : court, long ou lien")
        if x["id"] in reserves or x["id"] in vus:
            raise Erreur(f"champ « {x['id']} » : cet id existe déjà dans le hub, en choisir un autre")
        vus.add(x["id"])
    r, v = c.get("regles"), c.get("veille")
    if not isinstance(r, dict) or type(r.get("preuves")) is not bool or type(r.get("accords")) is not bool or type(r.get("mesureJours")) is not int or not 0 <= r["mesureJours"] <= 90:
        raise Erreur("regles : preuves et accords (true ou false), mesureJours (0 à 90)")
    if not isinstance(v, dict) or type(v.get("active")) is not bool or v.get("jour") not in range(7) or not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", str(v.get("heure"))):
        raise Erreur("veille : active (true ou false), jour (0 à 6), heure (HH:MM)")
    utilises = {d["data"].get("statut") for d in lire_coll("livrables")} - {None}
    if utilises - ids:
        raise Erreur("ces étapes sont encore utilisées par des fiches : " + ", ".join(sorted(utilises - ids)))
    return c


def initialiser():
    """Crée les fichiers vierges au premier lancement. N'écrase jamais rien."""
    for d in ("donnees", "documents/veille", "livrables", "apports"):
        os.makedirs(chemin(d), exist_ok=True)
    for coll in COLLECTIONS:
        if not os.path.exists(fichier_coll(coll)):
            ecrire(fichier_coll(coll), [])
    if not os.path.exists(chemin("hub.json")):
        ecrire(chemin("hub.json"), lire(os.path.join(MODELES, "interface-simple.json")))
    if not os.path.exists(chemin("cadrage.json")):
        ecrire(chemin("cadrage.json"), {"etat": "a-faire", "reponses": {}, "majLe": ""})
