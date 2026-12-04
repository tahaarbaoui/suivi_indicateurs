"""Calcul des indicateurs quantitatifs à partir d'un rapport et de ses publications."""

import hal

# (clé, libellé, groupe) – l'ordre est celui des tableaux de bord et des exports
INDICATORS = [
    ("pub_total", "Publications et communications (HAL)", "Production"),
    ("pub_articles", "Articles de revue", "Production"),
    ("pub_articles_intl", "… dont audience internationale", "Production"),
    ("pub_comms", "Communications (congrès, posters)", "Production"),
    ("pub_books", "Ouvrages et chapitres", "Production"),
    ("pub_theses", "Thèses et HDR", "Production"),
    ("pub_others", "Autres productions HAL", "Production"),
    ("pub_missing_coll", "Dépôts hors collection du labo", "Production"),
    ("pr1", "Produits de la recherche (PR1)", "Production"),
    ("pr2", "Actions grand public (PR2)", "Production"),
    ("proj_submitted", "Projets déposés", "Projets"),
    ("proj_accepted", "Projets acceptés / en cours", "Projets"),
    ("proj_coord", "… dont coordination", "Projets"),
    ("proj_amount", "Montant labo des projets acceptés (k€)", "Projets"),
    ("events", "Événements organisés", "Animation & rayonnement"),
    ("events_intl", "… dont internationaux", "Animation & rayonnement"),
    ("networks", "Réseaux de recherche", "Animation & rayonnement"),
    ("intl_exchanges", "Échanges internationaux", "Animation & rayonnement"),
    ("expertise", "Expertises (nombre d'évaluations)", "Animation & rayonnement"),
    ("editorial", "Responsabilités éditoriales", "Animation & rayonnement"),
    ("juries", "Jurys de thèse / HDR", "Animation & rayonnement"),
    ("juries_lead", "… dont président·e ou rapporteur·e", "Animation & rayonnement"),
    ("collaborations", "Collaborations suivies", "Animation & rayonnement"),
    ("collab_industry", "… dont industrielles", "Animation & rayonnement"),
    ("phd_ongoing", "Doctorant·e·s encadré·e·s (en cours)", "Encadrement"),
    ("phd_defended", "Thèses soutenues (encadrement)", "Encadrement"),
    ("teaching_hours", "Heures d'enseignement (éq. TD)", "Pédagogie & collectif"),
    ("responsibilities", "Responsabilités collectives", "Pédagogie & collectif"),
]
LABELS = {k: l for k, l, _ in INDICATORS}

RESP_ITEMS = ["teaching_resp", "adm_councils", "adm_components", "adm_doctoral",
              "coll_institution", "coll_lab", "mandates_bodies", "mandates_agencies"]


def _rows(data, key):
    return [r for r in (data.get(key) or []) if any(str(v).strip() for v in r.values())]


def _num(v):
    try:
        return float(str(v).replace(",", ".").strip())
    except (TypeError, ValueError):
        return 0.0


def compute(data, pubs):
    """data : dict du rapport ; pubs : liste de dict (publications non exclues)."""
    ind = {k: 0 for k, _, _ in INDICATORS}
    for p in pubs:
        cat = hal.category_of(p["doctype"])
        ind["pub_total"] += 1
        ind["pub_" + cat] += 1
        if cat == "articles" and p.get("audience") == "Internationale":
            ind["pub_articles_intl"] += 1
        if not p.get("in_collection"):
            ind["pub_missing_coll"] += 1

    ind["pr1"] = len(_rows(data, "pr1"))
    ind["pr2"] = len(_rows(data, "pr2"))

    for r in _rows(data, "projects"):
        st = r.get("status")
        if st == "Déposé":
            ind["proj_submitted"] += 1
        if st in ("Accepté", "En cours"):
            ind["proj_accepted"] += 1
            ind["proj_amount"] += _num(r.get("amount"))
            if r.get("role", "").startswith("Coordinat"):
                ind["proj_coord"] += 1

    ev = _rows(data, "events")
    ind["events"] = len(ev)
    ind["events_intl"] = sum(1 for r in ev if r.get("scope") == "Internationale")
    ind["networks"] = len(_rows(data, "networks"))
    ind["intl_exchanges"] = len(_rows(data, "intl_exchanges"))
    ind["expertise"] = int(sum(_num(r.get("count")) or 1 for r in _rows(data, "expertise")))
    ind["editorial"] = len(_rows(data, "editorial"))
    ju = _rows(data, "juries")
    ind["juries"] = len(ju)
    ind["juries_lead"] = sum(1 for r in ju if r.get("role", "").startswith(("Président", "Rapporteur")))
    co = _rows(data, "collaborations")
    ind["collaborations"] = len(co)
    ind["collab_industry"] = sum(1 for r in co if r.get("kind") == "Industriel")
    sup = [r for r in _rows(data, "supervision") if r.get("kind") == "Doctorat"]
    ind["phd_ongoing"] = sum(1 for r in sup if r.get("status") == "En cours")
    ind["phd_defended"] = sum(1 for r in sup if r.get("status") == "Soutenu / terminé")
    ind["teaching_hours"] = round(sum(_num(r.get("hours")) for r in _rows(data, "teaching_hours")), 1)
    ind["responsibilities"] = sum(len(_rows(data, k)) for k in RESP_ITEMS)
    ind["proj_amount"] = round(ind["proj_amount"], 1)
    if ind["teaching_hours"] == int(ind["teaching_hours"]):
        ind["teaching_hours"] = int(ind["teaching_hours"])
    if ind["proj_amount"] == int(ind["proj_amount"]):
        ind["proj_amount"] = int(ind["proj_amount"])
    return ind


def major_axes(data):
    return [a for a, v in (data.get("axes") or {}).items() if v == "Majeur"]


def minor_axes(data):
    return [a for a, v in (data.get("axes") or {}).items() if v == "Mineur"]
