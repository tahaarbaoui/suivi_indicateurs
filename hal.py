"""Import des publications depuis l'API HAL (https://api.archives-ouvertes.fr)."""

import html
import json
import re
import urllib.parse
import urllib.request

import config

API = "https://api.archives-ouvertes.fr"
IDHAL_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._\-]{1,99}$")

FIELDS = [
    "halId_s", "docType_s", "title_s", "authFullName_s", "journalTitle_s", "conferenceTitle_s",
    "bookTitle_s", "producedDate_s", "doiId_s", "uri_s", "collCode_s", "citationRef_s",
    "audience_s", "peerReviewing_s", "popularLevel_s",
]

# Libellés et regroupement des types de dépôt HAL pour les indicateurs
DOCTYPES = {
    "ART": "Article dans une revue",
    "COMM": "Communication dans un congrès",
    "PROCEEDINGS": "Actes / proceedings",
    "POSTER": "Poster",
    "OUV": "Ouvrage",
    "COUV": "Chapitre d'ouvrage",
    "DOUV": "Direction d'ouvrage",
    "ISSUE": "Numéro spécial de revue",
    "THESE": "Thèse",
    "HDR": "HDR",
    "REPORT": "Rapport",
    "PATENT": "Brevet",
    "SOFTWARE": "Logiciel",
    "PRESCONF": "Document associé à un congrès",
    "OTHER": "Autre publication",
    "UNDEFINED": "Preprint / document de travail",
}

CATEGORIES = [
    ("articles", "Articles de revue", {"ART"}),
    ("comms", "Communications (congrès, posters)", {"COMM", "PROCEEDINGS", "POSTER", "PRESCONF"}),
    ("books", "Ouvrages et chapitres", {"OUV", "COUV", "DOUV", "ISSUE"}),
    ("theses", "Thèses et HDR", {"THESE", "HDR"}),
    ("others", "Autres productions", None),  # tout le reste
]


def category_of(doctype):
    for key, _label, types in CATEGORIES:
        if types is None or doctype in types:
            return key
    return "others"


class HalError(Exception):
    pass


def _get(path, params, timeout=20):
    url = API + path + "?" + urllib.parse.urlencode(params, doseq=True)
    req = urllib.request.Request(url, headers={"User-Agent": "suivi-indicateurs/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception as e:  # réseau, timeout, JSON
        raise HalError("Impossible de joindre HAL : %s" % e)


def _first(v):
    if isinstance(v, list):
        return v[0] if v else ""
    return v or ""


def _strip_tags(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s or ""))


def fetch_publications(idhal, year):
    """Retourne la liste des dépôts HAL de l'auteur (idHal) produits l'année donnée."""
    if not IDHAL_RE.match(idhal or ""):
        raise HalError("idHal invalide : « %s »" % idhal)
    q = 'authIdHal_s:"%s"' % idhal
    data = _get("/search/", {
        "q": q, "fq": "producedDateY_i:%d" % int(year), "rows": 500, "wt": "json",
        "fl": ",".join(FIELDS), "sort": "producedDate_tdate desc",
    })
    pubs = []
    for d in data.get("response", {}).get("docs", []):
        dt = d.get("docType_s", "OTHER")
        venue = d.get("journalTitle_s") or d.get("conferenceTitle_s") or d.get("bookTitle_s") or ""
        colls = d.get("collCode_s") or []
        pubs.append({
            "halid": d.get("halId_s", ""),
            "doctype": dt,
            "title": _first(d.get("title_s")),
            "authors": ", ".join(d.get("authFullName_s") or []),
            "venue": venue,
            "date": d.get("producedDate_s", ""),
            "uri": d.get("uri_s", ""),
            "doi": d.get("doiId_s", ""),
            "in_collection": 1 if config.HAL_COLLECTION in colls else 0,
            "audience": {"2": "Internationale", "3": "Nationale"}.get(str(_first(d.get("audience_s"))), ""),
            "peer": 1 if str(_first(d.get("peerReviewing_s"))) == "1" else 0,
            "citation": _strip_tags(d.get("citationRef_s", "")),
        })
    return pubs


def find_idhal(name):
    """Recherche d'idHal par nom (aide pour les chercheurs qui ne le connaissent pas)."""
    name = (name or "").strip()
    if len(name) < 3:
        return []
    terms = " AND ".join('fullName_t:"%s"' % t.replace('"', "") for t in name.split() if t)
    data = _get("/ref/author/", {"q": terms, "fq": "idHal_s:[* TO *]", "rows": 15, "wt": "json",
                                 "fl": "idHal_s,fullName_s,structure_fs"})
    out, seen = [], set()
    for d in data.get("response", {}).get("docs", []):
        idh = d.get("idHal_s")
        if idh and idh not in seen:
            seen.add(idh)
            out.append({"idhal": idh, "name": d.get("fullName_s", "")})
    return out
