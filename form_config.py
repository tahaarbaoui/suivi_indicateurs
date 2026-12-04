"""Structure du formulaire, calquée sur le « Rapport d'activité individuel – Enseignant-chercheur ».

Chaque rubrique (onglet) contient des « items ». Types d'items :
  - text    : zone de texte libre (max_chars optionnel)
  - table   : tableau à lignes multiples, colonnes typées (text, select, number, date)
  - axes    : positionnement Majeur / Mineur sur les axes du laboratoire
  - hal     : bloc publications (import HAL + vérification de la collection)

carry_over=True : l'item est « récurrent » et peut être repris de l'année précédente
(réseaux, collaborations, responsabilités...). Pour les tableaux, carry_filter
restreint les lignes reprises (ex. seuls les projets acceptés / en cours).

Modifier ce fichier suffit pour faire évoluer le formulaire d'une année sur l'autre :
les données étant stockées par identifiant d'item, les années passées restent lisibles.
"""

import config

PERIODE = {"id": "periode", "label": "Période", "type": "text", "placeholder": "ex. 2024–2027"}

def _resp_table(item_id, num, title, group=None, help=None):
    return {
        "id": item_id, "num": num, "title": title, "group": group, "help": help,
        "type": "table", "carry_over": True,
        "columns": [
            {"id": "resp", "label": "Responsabilité / rôle", "type": "text", "width": "40%"},
            {"id": "instance", "label": "Instance / structure", "type": "text"},
            PERIODE,
        ],
    }


SECTIONS = [
    {
        "id": "s1", "num": "1", "title": "Activité scientifique", "short": "Recherche",
        "items": [
            {
                "id": "axes", "num": "", "title": "Positionnement sur les axes scientifiques du laboratoire",
                "help": "Au moins un axe majeur.", "type": "axes", "carry_over": True,
                "options": ["Majeur", "Mineur"],
            },
            {
                "id": "contributions", "num": "1.1", "title": "Principales contributions scientifiques",
                "help": "Synthèse en 10 lignes maximum.", "type": "text", "max_chars": 1200,
            },
            {
                "id": "events", "num": "1.2.1", "group": "1.2 Animation de la recherche",
                "title": "Organisation de colloques, conférences, journées d'étude, sessions spéciales…",
                "type": "table",
                "columns": [
                    {"id": "name", "label": "Événement", "type": "text", "width": "30%"},
                    {"id": "kind", "label": "Type", "type": "select",
                     "options": ["Conférence", "Colloque", "Journée d'étude", "Session spéciale", "Workshop", "École d'été", "Autre"]},
                    {"id": "scope", "label": "Portée", "type": "select", "options": ["Internationale", "Nationale", "Locale"]},
                    {"id": "dates", "label": "Dates", "type": "text", "placeholder": "ex. 12–14 juin"},
                    {"id": "role", "label": "Rôle", "type": "select",
                     "options": ["Président·e / General chair", "Président·e du comité de programme", "Comité d'organisation", "Organisateur·rice de session", "Autre"]},
                ],
            },
            {
                "id": "networks", "num": "1.2.2", "group": "1.2 Animation de la recherche",
                "title": "Réseaux de recherche (participation « simple »)",
                "help": "Les responsabilités sont à déclarer en 1.5.5.",
                "type": "table", "carry_over": True,
                "columns": [
                    {"id": "name", "label": "Réseau (GDR, GT, réseau européen…)", "type": "text", "width": "45%"},
                    {"id": "scope", "label": "Portée", "type": "select", "options": ["Internationale", "Nationale", "Régionale"]},
                    {"id": "comment", "label": "Précisions", "type": "text"},
                ],
            },
            {
                "id": "pr1", "num": "1.3", "group": "1.3 Valorisation de la recherche",
                "title": "PR1 – Produits de la recherche autres que publications",
                "help": "Prototypes, démonstrateurs, plateformes de simulation, outils d'aide à la décision, logiciels, bases de données, instrumentation…",
                "type": "table",
                "columns": [
                    {"id": "name", "label": "Produit", "type": "text", "width": "25%"},
                    {"id": "kind", "label": "Type", "type": "select",
                     "options": ["Logiciel", "Prototype / démonstrateur", "Plateforme de simulation", "Outil d'aide à la décision", "Base de données", "Instrumentation", "Brevet", "Autre"]},
                    {"id": "desc", "label": "Description", "type": "text", "width": "35%"},
                    {"id": "link", "label": "Lien (dépôt, Software Heritage…)", "type": "text"},
                ],
            },
            {
                "id": "pr2", "num": "1.3", "group": "1.3 Valorisation de la recherche",
                "title": "PR2 – Produits destinés au grand public",
                "help": "Émissions radio, TV, presse écrite, vulgarisation (articles, interviews, vidéos), Fête de la science…",
                "type": "table",
                "columns": [
                    {"id": "title", "label": "Titre / sujet", "type": "text", "width": "35%"},
                    {"id": "kind", "label": "Type", "type": "select",
                     "options": ["Radio", "TV", "Presse écrite", "Article de vulgarisation", "Interview", "Vidéo / podcast", "Fête de la science", "Débat science-société", "Autre"]},
                    {"id": "media", "label": "Média / lieu", "type": "text"},
                    {"id": "date", "label": "Date", "type": "date"},
                ],
            },
            {
                "id": "projects", "num": "1.4", "title": "Projets ou contrats de recherche (en cours et/ou déposés dans l'année)",
                "help": "Si le projet est à jour sur le site web du laboratoire, l'acronyme suffit.",
                "type": "table", "carry_over": True,
                "carry_filter": {"column": "status", "values": ["Accepté", "En cours"]},
                "columns": [
                    {"id": "acronym", "label": "Acronyme", "type": "text"},
                    {"id": "kind", "label": "Type", "type": "select",
                     "options": ["ANR", "Europe (Horizon, ERC…)", "Interreg / FEDER", "Région", "PIA / France 2030", "Contrat industriel", "CIFRE", "Chaire", "Autre"]},
                    {"id": "start", "label": "Début", "type": "number", "placeholder": "année"},
                    {"id": "end", "label": "Fin", "type": "number", "placeholder": "année"},
                    {"id": "role", "label": "Rôle", "type": "select",
                     "options": ["Coordinateur·rice", "Responsable scientifique partenaire", "Participant·e"]},
                    {"id": "status", "label": "Statut", "type": "select", "options": ["Déposé", "Accepté", "En cours", "Refusé", "Terminé"]},
                    {"id": "amount", "label": "Montant labo (k€)", "type": "number", "optional": True},
                ],
            },
            {
                "id": "intl_exchanges", "num": "1.5.1", "group": "1.5 Rayonnement",
                "title": "Échanges internationaux",
                "help": "Invitations dans des universités étrangères, accueil de chercheurs invités…",
                "type": "table",
                "columns": [
                    {"id": "direction", "label": "Sens", "type": "select", "options": ["Séjour à l'étranger", "Accueil d'un·e invité·e"]},
                    {"id": "institution", "label": "Établissement / laboratoire", "type": "text", "width": "28%"},
                    {"id": "country", "label": "Pays", "type": "text"},
                    {"id": "dates", "label": "Dates", "type": "text"},
                    {"id": "duration", "label": "Durée (jours)", "type": "number"},
                    {"id": "topic", "label": "Thème", "type": "text"},
                ],
            },
            {
                "id": "expertise", "num": "1.5.2", "group": "1.5 Rayonnement",
                "title": "Activités d'expertise",
                "help": "Organismes nationaux ou internationaux, revues, conférences. Indiquez le nombre d'évaluations.",
                "type": "table",
                "columns": [
                    {"id": "kind", "label": "Type", "type": "select",
                     "options": ["Relecture d'articles (revue)", "Comité de programme (conférence)", "Expertise de projets (ANR, ERC, région…)", "Évaluation HCERES / comité de visite", "Comité de sélection / recrutement", "Expertise industrielle", "Autre"]},
                    {"id": "org", "label": "Organisme / revue / conférence", "type": "text", "width": "40%"},
                    {"id": "count", "label": "Nombre", "type": "number"},
                ],
            },
            {
                "id": "editorial", "num": "1.5.3", "group": "1.5 Rayonnement",
                "title": "Responsabilités éditoriales",
                "type": "table", "carry_over": True,
                "columns": [
                    {"id": "journal", "label": "Revue / ouvrage", "type": "text", "width": "40%"},
                    {"id": "role", "label": "Rôle", "type": "select",
                     "options": ["Éditeur·rice en chef", "Éditeur·rice associé·e", "Éditeur·rice invité·e (numéro spécial)", "Membre du comité éditorial"]},
                    PERIODE,
                ],
            },
            {
                "id": "juries", "num": "1.5.4", "group": "1.5 Rayonnement",
                "title": "Participation à des jurys de thèse et de HDR",
                "type": "table",
                "columns": [
                    {"id": "name", "label": "Nom et prénom du candidat", "type": "text"},
                    {"id": "institution", "label": "Établissement", "type": "text"},
                    {"id": "date", "label": "Date", "type": "date"},
                    {"id": "kind", "label": "Thèse / HDR", "type": "select", "options": ["Thèse", "HDR"]},
                    {"id": "role", "label": "Rôle", "type": "select",
                     "options": ["Président·e", "Rapporteur·e", "Examinateur·rice", "Directeur·rice / co-directeur·rice", "Co-encadrant·e", "Invité·e"]},
                ],
            },
            {
                "id": "societies", "num": "1.5.5", "group": "1.5 Rayonnement",
                "title": "Responsabilités et activités au sein de sociétés savantes",
                "type": "table", "carry_over": True,
                "columns": [
                    {"id": "society", "label": "Société savante / réseau", "type": "text", "width": "40%"},
                    {"id": "role", "label": "Rôle", "type": "text"},
                    PERIODE,
                ],
            },
            {
                "id": "collaborations", "num": "1.5.6", "group": "1.5 Rayonnement",
                "title": "Collaborations scientifiques suivies avec d'autres laboratoires et/ou industriels",
                "type": "table", "carry_over": True,
                "columns": [
                    {"id": "partner", "label": "Partenaire(s)", "type": "text", "width": "35%"},
                    {"id": "kind", "label": "Type", "type": "select", "options": ["Académique", "Industriel", "Institutionnel"]},
                    {"id": "country", "label": "Pays", "type": "text"},
                    {"id": "axes", "label": "Axe(s) concerné(s)", "type": "text", "placeholder": " / ".join(config.AXES)},
                ],
            },
            {
                "id": "supervision", "num": "1.6", "extra": True,
                "title": "Encadrement doctoral et post-doctoral",
                "help": "Rubrique ajoutée (hors modèle papier) : indicateur clé pour l'HCERES.",
                "type": "table", "carry_over": True,
                "carry_filter": {"column": "status", "values": ["En cours"]},
                "columns": [
                    {"id": "name", "label": "Nom et prénom", "type": "text"},
                    {"id": "kind", "label": "Type", "type": "select", "options": ["Doctorat", "Post-doctorat", "Master (stage recherche)", "Ingénieur·e de recherche"]},
                    {"id": "rate", "label": "Taux d'encadrement (%)", "type": "number"},
                    {"id": "start", "label": "Début", "type": "number", "placeholder": "année"},
                    {"id": "funding", "label": "Financement", "type": "text", "placeholder": "CIFRE, MESR, ANR…"},
                    {"id": "status", "label": "Statut", "type": "select", "options": ["En cours", "Soutenu / terminé", "Abandon"]},
                ],
            },
        ],
    },
    {
        "id": "s2", "num": "2", "title": "Activités pédagogiques", "short": "Pédagogie",
        "items": [
            {
                "id": "teaching_hours", "num": "2.1", "title": "Nombre d'heures annuel d'enseignement",
                "help": "Une ligne par établissement, en heures équivalent TD.",
                "type": "table", "carry_over": True, "total_column": "hours",
                "columns": [
                    {"id": "institution", "label": "Établissement", "type": "text", "width": "40%"},
                    {"id": "hours", "label": "Heures (éq. TD)", "type": "number"},
                    {"id": "comment", "label": "Précisions (niveau, décharges…)", "type": "text"},
                ],
            },
            {
                "id": "teaching_resp", "num": "2.2",
                "title": "Direction et animation de formations, autres responsabilités au sein des établissements",
                "type": "table", "carry_over": True,
                "columns": [
                    {"id": "resp", "label": "Responsabilité", "type": "text", "width": "40%"},
                    {"id": "program", "label": "Formation / établissement", "type": "text"},
                    PERIODE,
                ],
            },
        ],
    },
    {
        "id": "s3", "num": "3", "title": "Responsabilités collectives", "short": "Responsabilités",
        "items": [
            _resp_table("adm_councils", "3.1.1", "Présidence, vice-présidence, participation aux conseils centraux", "3.1 Responsabilités administratives"),
            _resp_table("adm_components", "3.1.2", "Direction des composantes et participation aux conseils de composantes", "3.1 Responsabilités administratives"),
            _resp_table("adm_doctoral", "3.1.3", "Direction et responsabilités au sein d'école doctorale ou de collèges doctoraux", "3.1 Responsabilités administratives"),
            _resp_table("coll_institution", "3.2.1", "De l'établissement", "3.2 Responsabilités dans les projets et la vie collective (missions, gestion de projet)"),
            _resp_table("coll_lab", "3.2.2", "Du laboratoire", "3.2 Responsabilités dans les projets et la vie collective (missions, gestion de projet)"),
            _resp_table("mandates_bodies", "3.3.1", "Participations à des instances régionales, nationales (CNU, CNRS…) ou internationales", "3.3 Responsabilités et mandats régionaux, nationaux ou internationaux"),
            _resp_table("mandates_agencies", "3.3.2", "Responsabilités exercées dans les agences nationales (HCERES, ANR…) ou internationales", "3.3 Responsabilités et mandats régionaux, nationaux ou internationaux"),
        ],
    },
    {
        "id": "s4", "num": "4", "title": "Liste des publications", "short": "Publications",
        "items": [
            {
                "id": "publications", "num": "", "title": "Publications et communications de l'année (import HAL)",
                "type": "hal", "nothing_allowed": False,
            },
        ],
    },
    {
        "id": "s5", "num": "5", "title": "Projets à court et moyen termes", "short": "Projets",
        "items": [
            {"id": "future_projects", "num": "", "title": "Projets scientifiques individuels et/ou collectifs", "type": "text"},
        ],
    },
    {
        "id": "s6", "num": "6", "title": "Observations, souhaits, besoins exprimés pour le laboratoire", "short": "Observations",
        "items": [
            {"id": "observations", "num": "", "title": "Observations, souhaits, besoins", "type": "text", "optional": True},
        ],
    },
]

if not config.ENABLE_EXTRA_ITEMS:
    for _s in SECTIONS:
        _s["items"] = [i for i in _s["items"] if not i.get("extra")]

ITEMS = {i["id"]: i for s in SECTIONS for i in s["items"]}


# ---------------------------------------------------------------- complétude

def _row_filled(row):
    return any(str(v).strip() for v in (row or {}).values())


def item_filled(item, data, pub_count=0):
    """Un item est complet s'il est renseigné ou explicitement déclaré « néant »."""
    if item["id"] in (data.get("_nothing") or []):
        return True
    val = data.get(item["id"])
    t = item["type"]
    if t == "text":
        return bool((val or "").strip())
    if t == "table":
        return any(_row_filled(r) for r in (val or []))
    if t == "axes":
        return "Majeur" in (val or {}).values()
    if t == "hal":
        return data.get("hal_check") in ("oui", "non")
    return False


def completion(data, pub_count=0):
    """Retourne (items complets, items attendus) – les items optionnels ne comptent pas."""
    done = total = 0
    for s in SECTIONS:
        for it in s["items"]:
            if it.get("optional"):
                continue
            total += 1
            if item_filled(it, data, pub_count):
                done += 1
    return done, total


def carry_over(prev_data):
    """Données récurrentes reprises de l'année précédente."""
    out = {}
    for it in ITEMS.values():
        if not it.get("carry_over"):
            continue
        val = prev_data.get(it["id"])
        if not val:
            continue
        if it["type"] == "table":
            rows = [r for r in val if _row_filled(r)]
            flt = it.get("carry_filter")
            if flt:
                rows = [r for r in rows if r.get(flt["column"]) in flt["values"]]
            if rows:
                out[it["id"]] = rows
        else:
            out[it["id"]] = val
    return out
