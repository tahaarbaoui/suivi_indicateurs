"""Prépare la version statique (dossier docs/, publiée par GitHub Pages).

La structure du formulaire, les axes, les indicateurs et les styles viennent des mêmes
fichiers que l'application Flask : relancez ce script après chaque modification.

    python3 build_static.py
"""

import json
import os
import shutil

import config
import form_config
import hal
import indicators

BASE = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(BASE, "docs")


def main():
    os.makedirs(DOCS, exist_ok=True)
    cfg = {
        "LAB_NAME": config.LAB_NAME,
        "LAB_FULL_NAME": config.LAB_FULL_NAME,
        "HAL_COLLECTION": config.HAL_COLLECTION,
        "AXES": config.AXES,
        "SECTIONS": form_config.SECTIONS,
        "DOCTYPES": hal.DOCTYPES,
        "CATEGORIES": [[k, l, sorted(t) if t else None] for k, l, t in hal.CATEGORIES],
        "HAL_FIELDS": hal.FIELDS,
        "INDICATORS": [list(i) for i in indicators.INDICATORS],
        "RESP_ITEMS": indicators.RESP_ITEMS,
    }
    with open(os.path.join(DOCS, "config.js"), "w", encoding="utf-8") as f:
        f.write("// Fichier généré par build_static.py à partir de form_config.py – ne pas modifier à la main.\n")
        f.write("window.CFG = " + json.dumps(cfg, ensure_ascii=False, indent=1) + ";\n")
    for name in ("style.css", "print.css"):
        shutil.copy(os.path.join(BASE, "static", name), os.path.join(DOCS, name))
    # Empêche GitHub Pages de passer le site dans Jekyll
    open(os.path.join(DOCS, ".nojekyll"), "w").close()
    print("docs/ mis à jour.")


if __name__ == "__main__":
    main()
