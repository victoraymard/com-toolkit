#!/usr/bin/env python3
"""Hub du projet, en local.   python3 hub/serveur.py   puis http://localhost:8790

Bibliothèque standard seulement. N'écoute que sur cette machine (127.0.0.1).
Le hub n'appelle aucun service extérieur : il lit et écrit le dossier projet/.
"""
import argparse
import errno
import hashlib
import json
import mimetypes
import os
import re
import shutil
import sys
import time
import urllib.parse
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.dont_write_bytecode = True
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
if "--exemple" in sys.argv:
    os.environ["KIT_PROJET"] = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "exemple", "projet")
import magasin as m  # noqa: E402

MAX = 200 * 1024 * 1024
STATIQUES = {"/": "index.html", "/hub.css": "hub.css", "/hub.js": "hub.js"}
VISIBLES = ("documents", "livrables", "apports")  # seuls dossiers dont le hub sert les fichiers


def lister(dossier):
    base, out = m.chemin(dossier), []
    for d, sous, fics in os.walk(base):
        sous[:] = sorted(s for s in sous if not s.startswith((".", "_")))
        for f in sorted(fics):
            if f.startswith(".") or f.endswith(".tmp"):
                continue
            p = os.path.join(d, f)
            st = os.stat(p)
            out.append({"chemin": os.path.relpath(p, m.PROJET).replace(os.sep, "/"), "nom": f,
                        "taille": st.st_size, "le": time.strftime("%Y-%m-%d", time.localtime(st.st_mtime))})
    return out


def empreinte():
    h = hashlib.sha1()
    for d, sous, fics in os.walk(m.PROJET):
        sous.sort()
        for f in sorted(fics):
            if f == ".verrou" or f.endswith(".tmp"):
                continue
            try:
                st = os.stat(os.path.join(d, f))
            except OSError:
                continue
            h.update(f"{d}/{f}{st.st_mtime_ns}{st.st_size}".encode())
    return h.hexdigest()


def etat():
    e = empreinte()
    return {"empreinte": e, "config": m.config(),
            "proposition": m.lire(m.chemin("hub-propose.json")),
            "cadrage": m.lire(m.chemin("cadrage.json"), {}),
            "questions": m.lire(os.path.join(m.MODELES, "cadrage.json")),
            "donnees": {c: m.lire_coll(c) for c in m.COLLECTIONS},
            "fichiers": {d: lister(d) for d in VISIBLES}}


def nom_sur(nom):
    nom = os.path.basename(str(nom).replace("\\", "/")).strip()
    nom = re.sub(r'[\x00-\x1f<>:"|?*]', "_", nom).lstrip(".")
    if not nom:
        raise m.Erreur("nom de fichier vide")
    return nom


class Hub(BaseHTTPRequestHandler):
    server_version = "HubProjet/1"

    def log_message(self, *a):
        pass

    def repondre(self, code, corps, type_="application/json; charset=utf-8", plus=None):
        if isinstance(corps, (dict, list)):
            corps = json.dumps(corps, ensure_ascii=False)
        if isinstance(corps, str):
            corps = corps.encode("utf-8")
        self.send_response(code)
        for k, v in {"Content-Type": type_, "Content-Length": str(len(corps)), "Cache-Control": "no-store",
                     "X-Content-Type-Options": "nosniff", **(plus or {})}.items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(corps)

    def garde(self, ecriture=False):
        """Refuse les autres sites : seules les pages de ce hub lisent et écrivent."""
        port = self.server.server_address[1]
        hotes = {f"localhost:{port}", f"127.0.0.1:{port}"}
        if self.headers.get("Host", "") not in hotes:
            raise PermissionError("hôte refusé")
        o = self.headers.get("Origin")
        if (ecriture or o) and o not in {"http://" + h for h in hotes}:
            raise PermissionError("origine refusée")

    def traiter(self, f):
        try:
            f()
        except PermissionError as e:
            self.repondre(403, {"erreur": str(e)})
        except (m.Erreur, KeyError, ValueError, TypeError) as e:
            self.repondre(400, {"erreur": str(e)})
        except FileNotFoundError:
            self.repondre(404, {"erreur": "introuvable"})
        except (BrokenPipeError, ConnectionResetError):
            pass
        except OSError as e:
            self.repondre(500, {"erreur": f"fichier inaccessible : {e.strerror}"})

    def do_GET(self):
        self.traiter(self.lecture)

    def do_POST(self):
        self.traiter(self.ecriture)

    def lecture(self):
        self.garde()
        u = urllib.parse.urlsplit(self.path)
        c = urllib.parse.unquote(u.path)
        if c in STATIQUES:
            return self.fichier(os.path.join(ICI, STATIQUES[c]))
        if re.fullmatch(r"/polices/[A-Za-z0-9.-]+\.woff2", c):
            return self.fichier(os.path.join(ICI, c.lstrip("/")))
        if c == "/api/etat":
            return self.repondre(200, etat())
        if c == "/api/empreinte":
            return self.repondre(200, {"empreinte": empreinte()})
        if c.startswith("/f/"):
            p = m.chemin(c[3:])
            rel = os.path.relpath(p, os.path.realpath(m.PROJET)).split(os.sep)
            if rel[0] not in VISIBLES or any(x.startswith((".", "_")) for x in rel):
                raise PermissionError("dossier non visible")
            # un fichier du projet ne peut pas exécuter de script dans le hub
            return self.fichier(p, {"Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self' data:; "
                                    "style-src 'unsafe-inline'; media-src 'self'"} if not p.endswith(".pdf") else None)
        raise FileNotFoundError

    def fichier(self, p, plus=None):
        taille = os.path.getsize(p)
        t = mimetypes.guess_type(p)[0] or "application/octet-stream"
        if p.endswith(".md"):
            t = "text/plain"
        if t.startswith("text/") or t.endswith(("javascript", "json")):
            t += "; charset=utf-8"
        debut, fin, code = 0, taille - 1, 200
        r = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
        entetes = {"Accept-Ranges": "bytes", **(plus or {})}
        if r and taille and (r[1] or r[2]):  # lecture vidéo dans le navigateur
            debut = int(r[1]) if r[1] else max(0, taille - int(r[2]))
            fin = min(int(r[2]), taille - 1) if r[1] and r[2] else taille - 1
            if debut > fin:
                return self.repondre(416, "", plus={"Content-Range": f"bytes */{taille}"})
            code, entetes["Content-Range"] = 206, f"bytes {debut}-{fin}/{taille}"
        with open(p, "rb") as f:
            f.seek(debut)
            self.repondre(code, f.read(fin - debut + 1), t, entetes)

    def ecriture(self):
        self.garde(True)
        u = urllib.parse.urlsplit(self.path)
        n = int(self.headers.get("Content-Length") or 0)
        if u.path == "/api/depot":
            return self.depot(urllib.parse.parse_qs(u.query), n)
        if n > 5 * 1024 * 1024:
            raise m.Erreur("envoi trop gros")
        q = json.loads(self.rfile.read(n) or b"{}")
        r = {}
        if u.path == "/api/donnees":
            op = q["op"]
            if op == "ajouter":
                r["id"] = m.ajouter(q["coll"], q["data"], q.get("id"))
            elif op == "modifier":
                r["version"] = m.modifier(q["coll"], q["id"], q["data"])
            elif op == "supprimer":
                m.supprimer(q["coll"], q["id"])
            else:
                raise m.Erreur("opération inconnue")
        elif u.path == "/api/config":
            m.ecrire(m.chemin("hub.json"), m.verifier_config(q["config"]))
        elif u.path == "/api/proposition":
            p = m.chemin("hub-propose.json")
            if q["choix"] == "adopter":
                m.ecrire(m.chemin("hub.json"), m.verifier_config(m.lire(p)["config"]))
            elif q["choix"] != "refuser":
                raise m.Erreur("choix inconnu")
            os.remove(p)
        elif u.path == "/api/modele":
            if not re.fullmatch(r"[a-z-]+", q["nom"]):
                raise m.Erreur("modèle inconnu")
            r["config"] = m.lire(os.path.join(m.MODELES, f"interface-{q['nom']}.json"))
        elif u.path == "/api/cadrage":
            with m.verrou():
                p = m.chemin("cadrage.json")
                c = m.lire(p, {}) or {}
                c.setdefault("reponses", {}).update(q.get("reponses") or {})
                if q.get("etat") in ("a-faire", "en-cours", "a-analyser"):
                    c["etat"] = q["etat"]
                c["majLe"] = m.maintenant()
                m.ecrire(p, c)
        elif u.path == "/api/retirer":
            p = m.chemin(q["chemin"])
            rel = os.path.relpath(p, os.path.realpath(m.PROJET)).split(os.sep)
            if rel[0] not in ("livrables", "apports") or not os.path.isfile(p):
                raise m.Erreur("ce fichier ne se retire pas depuis le hub")
            d = m.chemin("_corbeille", time.strftime("%Y%m%d-%H%M%S-") + os.path.basename(p))
            os.makedirs(os.path.dirname(d), exist_ok=True)
            shutil.move(p, d)
        else:
            raise FileNotFoundError
        self.repondre(200, {"ok": True, **r})

    def depot(self, q, n):
        if not 0 < n <= MAX:
            raise m.Erreur("fichier vide ou trop gros (200 Mo au plus)")
        dossier = q["dossier"][0]
        if dossier != "apports" and not re.fullmatch(r"livrables/[a-z0-9-]+", dossier):
            raise m.Erreur("dossier refusé")
        nom = nom_sur(q["nom"][0])
        d = m.chemin(dossier)
        os.makedirs(d, exist_ok=True)
        base, ext = os.path.splitext(nom)
        i, p = 2, os.path.join(d, nom)
        while os.path.exists(p):
            p, i = os.path.join(d, f"{base}-{i}{ext}"), i + 1
        tmp, reste = p + ".tmp", n
        with open(tmp, "wb") as f:
            while reste:
                bloc = self.rfile.read(min(reste, 1 << 20))
                if not bloc:
                    break
                f.write(bloc)
                reste -= len(bloc)
        if reste:
            os.remove(tmp)
            raise m.Erreur("envoi interrompu")
        os.replace(tmp, p)
        self.repondre(200, {"ok": True, "nom": os.path.basename(p)})


def main():
    a = argparse.ArgumentParser(description="Hub du projet, en local")
    a.add_argument("--exemple", action="store_true", help="ouvrir le projet fictif, sur le port 8791")
    a.add_argument("--port", type=int, default=8791 if "--exemple" in sys.argv else 8790)
    a.add_argument("--ouvrir", action="store_true", help="ouvrir le navigateur")
    o = a.parse_args()
    m.initialiser()
    try:
        s = ThreadingHTTPServer(("127.0.0.1", o.port), Hub)
    except OSError as e:
        if e.errno != errno.EADDRINUSE:
            sys.exit(f"Impossible d'ouvrir le port {o.port} : {e.strerror or e}.\n"
                     "Le système ou un logiciel de sécurité bloque peut-être le hub.")
        sys.exit(f"Le port {o.port} est déjà pris. Le hub est peut-être déjà ouvert : http://localhost:{o.port}\n"
                 f"Sinon : python3 hub/serveur.py --port {o.port + 1}")
    print(f"Hub du projet : http://localhost:{o.port}  (Ctrl+C pour arrêter)", flush=True)
    if o.ouvrir:
        webbrowser.open(f"http://localhost:{o.port}")
    try:
        s.serve_forever()
    except KeyboardInterrupt:
        print("\nArrêté.")


if __name__ == "__main__":
    main()
