// Fichier généré par build_static.py à partir de form_config.py – ne pas modifier à la main.
window.CFG = {
 "LAB_NAME": "DISP",
 "LAB_FULL_NAME": "Laboratoire DISP – Décision et Information pour les Systèmes de Production",
 "HAL_COLLECTION": "DISP",
 "AXES": [
  "G2O",
  "SIDo",
  "TOOLS"
 ],
 "SECTIONS": [
  {
   "id": "s1",
   "num": "1",
   "title": "Activité scientifique",
   "short": "Recherche",
   "items": [
    {
     "id": "axes",
     "num": "",
     "title": "Positionnement sur les axes scientifiques du laboratoire",
     "help": "Au moins un axe majeur.",
     "type": "axes",
     "carry_over": true,
     "options": [
      "Majeur",
      "Mineur"
     ]
    },
    {
     "id": "contributions",
     "num": "1.1",
     "title": "Principales contributions scientifiques",
     "help": "Synthèse en 10 lignes maximum.",
     "type": "text",
     "max_chars": 1200
    },
    {
     "id": "events",
     "num": "1.2.1",
     "group": "1.2 Animation de la recherche",
     "title": "Organisation de colloques, conférences, journées d'étude, sessions spéciales…",
     "type": "table",
     "columns": [
      {
       "id": "name",
       "label": "Événement",
       "type": "text",
       "width": "30%"
      },
      {
       "id": "kind",
       "label": "Type",
       "type": "select",
       "options": [
        "Conférence",
        "Colloque",
        "Journée d'étude",
        "Session spéciale",
        "Workshop",
        "École d'été",
        "Autre"
       ]
      },
      {
       "id": "scope",
       "label": "Portée",
       "type": "select",
       "options": [
        "Internationale",
        "Nationale",
        "Locale"
       ]
      },
      {
       "id": "dates",
       "label": "Dates",
       "type": "text",
       "placeholder": "ex. 12–14 juin"
      },
      {
       "id": "role",
       "label": "Rôle",
       "type": "select",
       "options": [
        "Président·e / General chair",
        "Président·e du comité de programme",
        "Comité d'organisation",
        "Organisateur·rice de session",
        "Autre"
       ]
      }
     ]
    },
    {
     "id": "networks",
     "num": "1.2.2",
     "group": "1.2 Animation de la recherche",
     "title": "Réseaux de recherche (participation « simple »)",
     "help": "Les responsabilités sont à déclarer en 1.5.5.",
     "type": "table",
     "carry_over": true,
     "columns": [
      {
       "id": "name",
       "label": "Réseau (GDR, GT, réseau européen…)",
       "type": "text",
       "width": "45%"
      },
      {
       "id": "scope",
       "label": "Portée",
       "type": "select",
       "options": [
        "Internationale",
        "Nationale",
        "Régionale"
       ]
      },
      {
       "id": "comment",
       "label": "Précisions",
       "type": "text"
      }
     ]
    },
    {
     "id": "pr1",
     "num": "1.3",
     "group": "1.3 Valorisation de la recherche",
     "title": "PR1 – Produits de la recherche autres que publications",
     "help": "Prototypes, démonstrateurs, plateformes de simulation, outils d'aide à la décision, logiciels, bases de données, instrumentation…",
     "type": "table",
     "columns": [
      {
       "id": "name",
       "label": "Produit",
       "type": "text",
       "width": "25%"
      },
      {
       "id": "kind",
       "label": "Type",
       "type": "select",
       "options": [
        "Logiciel",
        "Prototype / démonstrateur",
        "Plateforme de simulation",
        "Outil d'aide à la décision",
        "Base de données",
        "Instrumentation",
        "Brevet",
        "Autre"
       ]
      },
      {
       "id": "desc",
       "label": "Description",
       "type": "text",
       "width": "35%"
      },
      {
       "id": "link",
       "label": "Lien (dépôt, Software Heritage…)",
       "type": "text"
      }
     ]
    },
    {
     "id": "pr2",
     "num": "1.3",
     "group": "1.3 Valorisation de la recherche",
     "title": "PR2 – Produits destinés au grand public",
     "help": "Émissions radio, TV, presse écrite, vulgarisation (articles, interviews, vidéos), Fête de la science…",
     "type": "table",
     "columns": [
      {
       "id": "title",
       "label": "Titre / sujet",
       "type": "text",
       "width": "35%"
      },
      {
       "id": "kind",
       "label": "Type",
       "type": "select",
       "options": [
        "Radio",
        "TV",
        "Presse écrite",
        "Article de vulgarisation",
        "Interview",
        "Vidéo / podcast",
        "Fête de la science",
        "Débat science-société",
        "Autre"
       ]
      },
      {
       "id": "media",
       "label": "Média / lieu",
       "type": "text"
      },
      {
       "id": "date",
       "label": "Date",
       "type": "date"
      }
     ]
    },
    {
     "id": "projects",
     "num": "1.4",
     "title": "Projets ou contrats de recherche (en cours et/ou déposés dans l'année)",
     "help": "Si le projet est à jour sur le site web du laboratoire, l'acronyme suffit.",
     "type": "table",
     "carry_over": true,
     "carry_filter": {
      "column": "status",
      "values": [
       "Accepté",
       "En cours"
      ]
     },
     "columns": [
      {
       "id": "acronym",
       "label": "Acronyme",
       "type": "text"
      },
      {
       "id": "kind",
       "label": "Type",
       "type": "select",
       "options": [
        "ANR",
        "Europe (Horizon, ERC…)",
        "Interreg / FEDER",
        "Région",
        "PIA / France 2030",
        "Contrat industriel",
        "CIFRE",
        "Chaire",
        "Autre"
       ]
      },
      {
       "id": "start",
       "label": "Début",
       "type": "number",
       "placeholder": "année"
      },
      {
       "id": "end",
       "label": "Fin",
       "type": "number",
       "placeholder": "année"
      },
      {
       "id": "role",
       "label": "Rôle",
       "type": "select",
       "options": [
        "Coordinateur·rice",
        "Responsable scientifique partenaire",
        "Participant·e"
       ]
      },
      {
       "id": "status",
       "label": "Statut",
       "type": "select",
       "options": [
        "Déposé",
        "Accepté",
        "En cours",
        "Refusé",
        "Terminé"
       ]
      },
      {
       "id": "amount",
       "label": "Montant labo (k€)",
       "type": "number",
       "optional": true
      }
     ]
    },
    {
     "id": "intl_exchanges",
     "num": "1.5.1",
     "group": "1.5 Rayonnement",
     "title": "Échanges internationaux",
     "help": "Invitations dans des universités étrangères, accueil de chercheurs invités…",
     "type": "table",
     "columns": [
      {
       "id": "direction",
       "label": "Sens",
       "type": "select",
       "options": [
        "Séjour à l'étranger",
        "Accueil d'un·e invité·e"
       ]
      },
      {
       "id": "institution",
       "label": "Établissement / laboratoire",
       "type": "text",
       "width": "28%"
      },
      {
       "id": "country",
       "label": "Pays",
       "type": "text"
      },
      {
       "id": "dates",
       "label": "Dates",
       "type": "text"
      },
      {
       "id": "duration",
       "label": "Durée (jours)",
       "type": "number"
      },
      {
       "id": "topic",
       "label": "Thème",
       "type": "text"
      }
     ]
    },
    {
     "id": "expertise",
     "num": "1.5.2",
     "group": "1.5 Rayonnement",
     "title": "Activités d'expertise",
     "help": "Organismes nationaux ou internationaux, revues, conférences. Indiquez le nombre d'évaluations.",
     "type": "table",
     "columns": [
      {
       "id": "kind",
       "label": "Type",
       "type": "select",
       "options": [
        "Relecture d'articles (revue)",
        "Comité de programme (conférence)",
        "Expertise de projets (ANR, ERC, région…)",
        "Évaluation HCERES / comité de visite",
        "Comité de sélection / recrutement",
        "Expertise industrielle",
        "Autre"
       ]
      },
      {
       "id": "org",
       "label": "Organisme / revue / conférence",
       "type": "text",
       "width": "40%"
      },
      {
       "id": "count",
       "label": "Nombre",
       "type": "number"
      }
     ]
    },
    {
     "id": "editorial",
     "num": "1.5.3",
     "group": "1.5 Rayonnement",
     "title": "Responsabilités éditoriales",
     "type": "table",
     "carry_over": true,
     "columns": [
      {
       "id": "journal",
       "label": "Revue / ouvrage",
       "type": "text",
       "width": "40%"
      },
      {
       "id": "role",
       "label": "Rôle",
       "type": "select",
       "options": [
        "Éditeur·rice en chef",
        "Éditeur·rice associé·e",
        "Éditeur·rice invité·e (numéro spécial)",
        "Membre du comité éditorial"
       ]
      },
      {
       "id": "periode",
       "label": "Période",
       "type": "text",
       "placeholder": "ex. 2024–2027"
      }
     ]
    },
    {
     "id": "juries",
     "num": "1.5.4",
     "group": "1.5 Rayonnement",
     "title": "Participation à des jurys de thèse et de HDR",
     "type": "table",
     "columns": [
      {
       "id": "name",
       "label": "Nom et prénom du candidat",
       "type": "text"
      },
      {
       "id": "institution",
       "label": "Établissement",
       "type": "text"
      },
      {
       "id": "date",
       "label": "Date",
       "type": "date"
      },
      {
       "id": "kind",
       "label": "Thèse / HDR",
       "type": "select",
       "options": [
        "Thèse",
        "HDR"
       ]
      },
      {
       "id": "role",
       "label": "Rôle",
       "type": "select",
       "options": [
        "Président·e",
        "Rapporteur·e",
        "Examinateur·rice",
        "Directeur·rice / co-directeur·rice",
        "Co-encadrant·e",
        "Invité·e"
       ]
      }
     ]
    },
    {
     "id": "societies",
     "num": "1.5.5",
     "group": "1.5 Rayonnement",
     "title": "Responsabilités et activités au sein de sociétés savantes",
     "type": "table",
     "carry_over": true,
     "columns": [
      {
       "id": "society",
       "label": "Société savante / réseau",
       "type": "text",
       "width": "40%"
      },
      {
       "id": "role",
       "label": "Rôle",
       "type": "text"
      },
      {
       "id": "periode",
       "label": "Période",
       "type": "text",
       "placeholder": "ex. 2024–2027"
      }
     ]
    },
    {
     "id": "collaborations",
     "num": "1.5.6",
     "group": "1.5 Rayonnement",
     "title": "Collaborations scientifiques suivies avec d'autres laboratoires et/ou industriels",
     "type": "table",
     "carry_over": true,
     "columns": [
      {
       "id": "partner",
       "label": "Partenaire(s)",
       "type": "text",
       "width": "35%"
      },
      {
       "id": "kind",
       "label": "Type",
       "type": "select",
       "options": [
        "Académique",
        "Industriel",
        "Institutionnel"
       ]
      },
      {
       "id": "country",
       "label": "Pays",
       "type": "text"
      },
      {
       "id": "axes",
       "label": "Axe(s) concerné(s)",
       "type": "text",
       "placeholder": "G2O / SIDo / TOOLS"
      }
     ]
    },
    {
     "id": "supervision",
     "num": "1.6",
     "extra": true,
     "title": "Encadrement doctoral et post-doctoral",
     "help": "Rubrique ajoutée (hors modèle papier) : indicateur clé pour l'HCERES.",
     "type": "table",
     "carry_over": true,
     "carry_filter": {
      "column": "status",
      "values": [
       "En cours"
      ]
     },
     "columns": [
      {
       "id": "name",
       "label": "Nom et prénom",
       "type": "text"
      },
      {
       "id": "kind",
       "label": "Type",
       "type": "select",
       "options": [
        "Doctorat",
        "Post-doctorat",
        "Master (stage recherche)",
        "Ingénieur·e de recherche"
       ]
      },
      {
       "id": "rate",
       "label": "Taux d'encadrement (%)",
       "type": "number"
      },
      {
       "id": "start",
       "label": "Début",
       "type": "number",
       "placeholder": "année"
      },
      {
       "id": "funding",
       "label": "Financement",
       "type": "text",
       "placeholder": "CIFRE, MESR, ANR…"
      },
      {
       "id": "status",
       "label": "Statut",
       "type": "select",
       "options": [
        "En cours",
        "Soutenu / terminé",
        "Abandon"
       ]
      }
     ]
    }
   ]
  },
  {
   "id": "s2",
   "num": "2",
   "title": "Activités pédagogiques",
   "short": "Pédagogie",
   "items": [
    {
     "id": "teaching_hours",
     "num": "2.1",
     "title": "Nombre d'heures annuel d'enseignement",
     "help": "Une ligne par établissement, en heures équivalent TD.",
     "type": "table",
     "carry_over": true,
     "total_column": "hours",
     "columns": [
      {
       "id": "institution",
       "label": "Établissement",
       "type": "text",
       "width": "40%"
      },
      {
       "id": "hours",
       "label": "Heures (éq. TD)",
       "type": "number"
      },
      {
       "id": "comment",
       "label": "Précisions (niveau, décharges…)",
       "type": "text"
      }
     ]
    },
    {
     "id": "teaching_resp",
     "num": "2.2",
     "title": "Direction et animation de formations, autres responsabilités au sein des établissements",
     "type": "table",
     "carry_over": true,
     "columns": [
      {
       "id": "resp",
       "label": "Responsabilité",
       "type": "text",
       "width": "40%"
      },
      {
       "id": "program",
       "label": "Formation / établissement",
       "type": "text"
      },
      {
       "id": "periode",
       "label": "Période",
       "type": "text",
       "placeholder": "ex. 2024–2027"
      }
     ]
    }
   ]
  },
  {
   "id": "s3",
   "num": "3",
   "title": "Responsabilités collectives",
   "short": "Responsabilités",
   "items": [
    {
     "id": "adm_councils",
     "num": "3.1.1",
     "title": "Présidence, vice-présidence, participation aux conseils centraux",
     "group": "3.1 Responsabilités administratives",
     "help": null,
     "type": "table",
     "carry_over": true,
     "columns": [
      {
       "id": "resp",
       "label": "Responsabilité / rôle",
       "type": "text",
       "width": "40%"
      },
      {
       "id": "instance",
       "label": "Instance / structure",
       "type": "text"
      },
      {
       "id": "periode",
       "label": "Période",
       "type": "text",
       "placeholder": "ex. 2024–2027"
      }
     ]
    },
    {
     "id": "adm_components",
     "num": "3.1.2",
     "title": "Direction des composantes et participation aux conseils de composantes",
     "group": "3.1 Responsabilités administratives",
     "help": null,
     "type": "table",
     "carry_over": true,
     "columns": [
      {
       "id": "resp",
       "label": "Responsabilité / rôle",
       "type": "text",
       "width": "40%"
      },
      {
       "id": "instance",
       "label": "Instance / structure",
       "type": "text"
      },
      {
       "id": "periode",
       "label": "Période",
       "type": "text",
       "placeholder": "ex. 2024–2027"
      }
     ]
    },
    {
     "id": "adm_doctoral",
     "num": "3.1.3",
     "title": "Direction et responsabilités au sein d'école doctorale ou de collèges doctoraux",
     "group": "3.1 Responsabilités administratives",
     "help": null,
     "type": "table",
     "carry_over": true,
     "columns": [
      {
       "id": "resp",
       "label": "Responsabilité / rôle",
       "type": "text",
       "width": "40%"
      },
      {
       "id": "instance",
       "label": "Instance / structure",
       "type": "text"
      },
      {
       "id": "periode",
       "label": "Période",
       "type": "text",
       "placeholder": "ex. 2024–2027"
      }
     ]
    },
    {
     "id": "coll_institution",
     "num": "3.2.1",
     "title": "De l'établissement",
     "group": "3.2 Responsabilités dans les projets et la vie collective (missions, gestion de projet)",
     "help": null,
     "type": "table",
     "carry_over": true,
     "columns": [
      {
       "id": "resp",
       "label": "Responsabilité / rôle",
       "type": "text",
       "width": "40%"
      },
      {
       "id": "instance",
       "label": "Instance / structure",
       "type": "text"
      },
      {
       "id": "periode",
       "label": "Période",
       "type": "text",
       "placeholder": "ex. 2024–2027"
      }
     ]
    },
    {
     "id": "coll_lab",
     "num": "3.2.2",
     "title": "Du laboratoire",
     "group": "3.2 Responsabilités dans les projets et la vie collective (missions, gestion de projet)",
     "help": null,
     "type": "table",
     "carry_over": true,
     "columns": [
      {
       "id": "resp",
       "label": "Responsabilité / rôle",
       "type": "text",
       "width": "40%"
      },
      {
       "id": "instance",
       "label": "Instance / structure",
       "type": "text"
      },
      {
       "id": "periode",
       "label": "Période",
       "type": "text",
       "placeholder": "ex. 2024–2027"
      }
     ]
    },
    {
     "id": "mandates_bodies",
     "num": "3.3.1",
     "title": "Participations à des instances régionales, nationales (CNU, CNRS…) ou internationales",
     "group": "3.3 Responsabilités et mandats régionaux, nationaux ou internationaux",
     "help": null,
     "type": "table",
     "carry_over": true,
     "columns": [
      {
       "id": "resp",
       "label": "Responsabilité / rôle",
       "type": "text",
       "width": "40%"
      },
      {
       "id": "instance",
       "label": "Instance / structure",
       "type": "text"
      },
      {
       "id": "periode",
       "label": "Période",
       "type": "text",
       "placeholder": "ex. 2024–2027"
      }
     ]
    },
    {
     "id": "mandates_agencies",
     "num": "3.3.2",
     "title": "Responsabilités exercées dans les agences nationales (HCERES, ANR…) ou internationales",
     "group": "3.3 Responsabilités et mandats régionaux, nationaux ou internationaux",
     "help": null,
     "type": "table",
     "carry_over": true,
     "columns": [
      {
       "id": "resp",
       "label": "Responsabilité / rôle",
       "type": "text",
       "width": "40%"
      },
      {
       "id": "instance",
       "label": "Instance / structure",
       "type": "text"
      },
      {
       "id": "periode",
       "label": "Période",
       "type": "text",
       "placeholder": "ex. 2024–2027"
      }
     ]
    }
   ]
  },
  {
   "id": "s4",
   "num": "4",
   "title": "Liste des publications",
   "short": "Publications",
   "items": [
    {
     "id": "publications",
     "num": "",
     "title": "Publications et communications de l'année (import HAL)",
     "type": "hal",
     "nothing_allowed": false
    }
   ]
  },
  {
   "id": "s5",
   "num": "5",
   "title": "Projets à court et moyen termes",
   "short": "Projets",
   "items": [
    {
     "id": "future_projects",
     "num": "",
     "title": "Projets scientifiques individuels et/ou collectifs",
     "type": "text"
    }
   ]
  },
  {
   "id": "s6",
   "num": "6",
   "title": "Observations, souhaits, besoins exprimés pour le laboratoire",
   "short": "Observations",
   "items": [
    {
     "id": "observations",
     "num": "",
     "title": "Observations, souhaits, besoins",
     "type": "text",
     "optional": true
    }
   ]
  }
 ],
 "DOCTYPES": {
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
  "UNDEFINED": "Preprint / document de travail"
 },
 "CATEGORIES": [
  [
   "articles",
   "Articles de revue",
   [
    "ART"
   ]
  ],
  [
   "comms",
   "Communications (congrès, posters)",
   [
    "COMM",
    "POSTER",
    "PRESCONF",
    "PROCEEDINGS"
   ]
  ],
  [
   "books",
   "Ouvrages et chapitres",
   [
    "COUV",
    "DOUV",
    "ISSUE",
    "OUV"
   ]
  ],
  [
   "theses",
   "Thèses et HDR",
   [
    "HDR",
    "THESE"
   ]
  ],
  [
   "others",
   "Autres productions",
   null
  ]
 ],
 "HAL_FIELDS": [
  "halId_s",
  "docType_s",
  "title_s",
  "authFullName_s",
  "journalTitle_s",
  "conferenceTitle_s",
  "bookTitle_s",
  "producedDate_s",
  "doiId_s",
  "uri_s",
  "collCode_s",
  "citationRef_s",
  "audience_s",
  "peerReviewing_s",
  "popularLevel_s"
 ],
 "INDICATORS": [
  [
   "pub_total",
   "Publications et communications (HAL)",
   "Production"
  ],
  [
   "pub_articles",
   "Articles de revue",
   "Production"
  ],
  [
   "pub_articles_intl",
   "… dont audience internationale",
   "Production"
  ],
  [
   "pub_comms",
   "Communications (congrès, posters)",
   "Production"
  ],
  [
   "pub_books",
   "Ouvrages et chapitres",
   "Production"
  ],
  [
   "pub_theses",
   "Thèses et HDR",
   "Production"
  ],
  [
   "pub_others",
   "Autres productions HAL",
   "Production"
  ],
  [
   "pub_missing_coll",
   "Dépôts hors collection du labo",
   "Production"
  ],
  [
   "pr1",
   "Produits de la recherche (PR1)",
   "Production"
  ],
  [
   "pr2",
   "Actions grand public (PR2)",
   "Production"
  ],
  [
   "proj_submitted",
   "Projets déposés",
   "Projets"
  ],
  [
   "proj_accepted",
   "Projets acceptés / en cours",
   "Projets"
  ],
  [
   "proj_coord",
   "… dont coordination",
   "Projets"
  ],
  [
   "proj_amount",
   "Montant labo des projets acceptés (k€)",
   "Projets"
  ],
  [
   "events",
   "Événements organisés",
   "Animation & rayonnement"
  ],
  [
   "events_intl",
   "… dont internationaux",
   "Animation & rayonnement"
  ],
  [
   "networks",
   "Réseaux de recherche",
   "Animation & rayonnement"
  ],
  [
   "intl_exchanges",
   "Échanges internationaux",
   "Animation & rayonnement"
  ],
  [
   "expertise",
   "Expertises (nombre d'évaluations)",
   "Animation & rayonnement"
  ],
  [
   "editorial",
   "Responsabilités éditoriales",
   "Animation & rayonnement"
  ],
  [
   "juries",
   "Jurys de thèse / HDR",
   "Animation & rayonnement"
  ],
  [
   "juries_lead",
   "… dont président·e ou rapporteur·e",
   "Animation & rayonnement"
  ],
  [
   "collaborations",
   "Collaborations suivies",
   "Animation & rayonnement"
  ],
  [
   "collab_industry",
   "… dont industrielles",
   "Animation & rayonnement"
  ],
  [
   "phd_ongoing",
   "Doctorant·e·s encadré·e·s (en cours)",
   "Encadrement"
  ],
  [
   "phd_defended",
   "Thèses soutenues (encadrement)",
   "Encadrement"
  ],
  [
   "teaching_hours",
   "Heures d'enseignement (éq. TD)",
   "Pédagogie & collectif"
  ],
  [
   "responsibilities",
   "Responsabilités collectives",
   "Pédagogie & collectif"
  ]
 ],
 "RESP_ITEMS": [
  "teaching_resp",
  "adm_councils",
  "adm_components",
  "adm_doctoral",
  "coll_institution",
  "coll_lab",
  "mandates_bodies",
  "mandates_agencies"
 ]
};
