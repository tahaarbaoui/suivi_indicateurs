"""Suivi pluriannuel des indicateurs des enseignants-chercheurs.

Lancement local :  .venv/bin/flask --app app run --debug
"""

import csv
import datetime
import io
import json
import os
import secrets
import sqlite3
from functools import wraps

import click

from flask import (Flask, Response, abort, flash, g, jsonify, redirect, render_template,
                   request, session, url_for)
from werkzeug.security import check_password_hash, generate_password_hash

import config
import form_config
import hal
import indicators

BASE = os.path.dirname(os.path.abspath(__file__))
INSTANCE = os.path.join(BASE, "instance")
os.makedirs(INSTANCE, exist_ok=True)


def _secret_key():
    if os.environ.get("SECRET_KEY"):
        return os.environ["SECRET_KEY"]
    path = os.path.join(INSTANCE, "secret_key")
    if not os.path.exists(path):
        with open(path, "w") as f:
            f.write(secrets.token_hex(32))
        os.chmod(path, 0o600)
    with open(path) as f:
        return f.read().strip()


app = Flask(__name__)
app.config.update(
    SECRET_KEY=_secret_key(),
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    PERMANENT_SESSION_LIFETIME=datetime.timedelta(days=14),
    # En production derrière HTTPS (Render, proxy nginx...) : cookies réservés à HTTPS
    SESSION_COOKIE_SECURE=os.environ.get("HTTPS", "") == "1",
)
if os.environ.get("BEHIND_PROXY") == "1":
    # Fait confiance aux en-têtes X-Forwarded-* du proxy (liens d'accès générés en https://)
    from werkzeug.middleware.proxy_fix import ProxyFix
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

DB_PATH = os.environ.get("SUIVI_DB", os.path.join(INSTANCE, "suivi.db"))
os.makedirs(os.path.dirname(os.path.abspath(DB_PATH)), exist_ok=True)
# Si défini, ce code est exigé pour la première installation (évite qu'un inconnu
# crée le compte administrateur d'une instance en ligne).
SETUP_TOKEN = os.environ.get("SETUP_TOKEN", "")

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    idhal TEXT DEFAULT '',
    status TEXT DEFAULT '',          -- PR, MCF, CR, DR, ...
    role TEXT NOT NULL DEFAULT 'chercheur',
    active INTEGER NOT NULL DEFAULT 1,
    invite_token TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS campaigns (
    year INTEGER PRIMARY KEY,
    open INTEGER NOT NULL DEFAULT 1,
    deadline TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    year INTEGER NOT NULL,
    data TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'brouillon',
    hal_synced_at TEXT,
    submitted_at TEXT,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, year)
);
CREATE TABLE IF NOT EXISTS publications (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    year INTEGER NOT NULL,
    halid TEXT NOT NULL,
    doctype TEXT, title TEXT, authors TEXT, venue TEXT, date TEXT, uri TEXT, doi TEXT,
    in_collection INTEGER DEFAULT 0, audience TEXT, peer INTEGER DEFAULT 0, citation TEXT,
    excluded INTEGER NOT NULL DEFAULT 0,
    UNIQUE(user_id, year, halid)
);
"""

STATUS_LABELS = {"brouillon": "En cours de saisie", "soumis": "Soumis", "valide": "Validé"}


# ------------------------------------------------------------------ base de données

def db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db


@app.teardown_appcontext
def _close_db(_exc):
    conn = g.pop("db", None)
    if conn is not None:
        conn.close()


def init_db():
    conn = sqlite3.connect(DB_PATH)
    conn.executescript(SCHEMA)
    conn.commit()
    conn.close()


init_db()


def hash_pw(pw):
    return generate_password_hash(pw, method="pbkdf2:sha256:600000")


def now():
    return datetime.datetime.now().strftime("%Y-%m-%d %H:%M")


# ------------------------------------------------------------------ sécurité

@app.before_request
def _load_user_and_csrf():
    if "csrf" not in session:
        session["csrf"] = secrets.token_hex(16)
    g.user = None
    uid = session.get("uid")
    if uid:
        g.user = db().execute("SELECT * FROM users WHERE id=? AND active=1", (uid,)).fetchone()
        if g.user is None:
            session.pop("uid", None)
    if request.method == "POST":
        token = request.form.get("csrf_token") or request.headers.get("X-CSRF-Token")
        if not token or token != session.get("csrf"):
            abort(400, "Jeton de sécurité invalide, rechargez la page.")


@app.context_processor
def _globals():
    return {"csrf_token": session.get("csrf", ""), "cfg": config, "user": g.get("user"),
            "STATUS_LABELS": STATUS_LABELS}


def login_required(f):
    @wraps(f)
    def wrapper(*a, **kw):
        if g.user is None:
            return redirect(url_for("login", next=request.path))
        return f(*a, **kw)
    return wrapper


def admin_required(f):
    @wraps(f)
    @login_required
    def wrapper(*a, **kw):
        if g.user["role"] != "admin":
            abort(403)
        return f(*a, **kw)
    return wrapper


def is_admin():
    return g.user is not None and g.user["role"] == "admin"


# ------------------------------------------------------------------ helpers métier

def campaigns():
    return db().execute("SELECT * FROM campaigns ORDER BY year DESC").fetchall()


def campaign(year):
    return db().execute("SELECT * FROM campaigns WHERE year=?", (year,)).fetchone()


def get_report(uid, year, create=False):
    r = db().execute("SELECT * FROM reports WHERE user_id=? AND year=?", (uid, year)).fetchone()
    if r is None and create:
        db().execute("INSERT INTO reports(user_id, year, data, updated_at) VALUES (?,?,?,?)",
                     (uid, year, "{}", now()))
        db().commit()
        r = db().execute("SELECT * FROM reports WHERE user_id=? AND year=?", (uid, year)).fetchone()
    return r


def report_data(r):
    return json.loads(r["data"]) if r else {}


def get_pubs(uid, year, include_excluded=True):
    sql = "SELECT * FROM publications WHERE user_id=? AND year=?"
    if not include_excluded:
        sql += " AND excluded=0"
    return [dict(p) for p in db().execute(sql + " ORDER BY date DESC, title", (uid, year))]


def can_edit(uid, year, report):
    if is_admin():
        return True
    if g.user["id"] != uid:
        return False
    c = campaign(year)
    return bool(c and c["open"]) and (report is None or report["status"] == "brouillon")


def check_access(uid):
    if g.user["id"] != uid and not is_admin():
        abort(403)
    u = db().execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone()
    if u is None:
        abort(404)
    return u


def sync_hal(uid, year):
    """Importe / met à jour les publications HAL ; conserve les exclusions faites par le chercheur."""
    u = db().execute("SELECT idhal FROM users WHERE id=?", (uid,)).fetchone()
    if not u or not u["idhal"]:
        raise hal.HalError("Aucun idHal renseigné dans le profil.")
    pubs = hal.fetch_publications(u["idhal"], year)
    excluded = {r["halid"] for r in db().execute(
        "SELECT halid FROM publications WHERE user_id=? AND year=? AND excluded=1", (uid, year))}
    db().execute("DELETE FROM publications WHERE user_id=? AND year=?", (uid, year))
    cols = ["halid", "doctype", "title", "authors", "venue", "date", "uri", "doi",
            "in_collection", "audience", "peer", "citation"]
    for p in pubs:
        db().execute(
            "INSERT OR IGNORE INTO publications(user_id, year, %s, excluded) VALUES (?,?,%s,?)"
            % (",".join(cols), ",".join("?" * len(cols))),
            [uid, year] + [p[c] for c in cols] + [1 if p["halid"] in excluded else 0])
    get_report(uid, year, create=True)
    db().execute("UPDATE reports SET hal_synced_at=? WHERE user_id=? AND year=?", (now(), uid, year))
    db().commit()
    return len(pubs)


def indicators_for(uid, year, report=None):
    report = report if report is not None else get_report(uid, year)
    return indicators.compute(report_data(report), get_pubs(uid, year, include_excluded=False))


def researchers(active_only=True):
    sql = "SELECT * FROM users WHERE role IN ('chercheur','admin')"
    if active_only:
        sql += " AND active=1"
    return db().execute(sql + " ORDER BY last_name, first_name").fetchall()


# ------------------------------------------------------------------ auth

@app.route("/")
def index():
    if db().execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
        return redirect(url_for("setup"))
    if g.user is None:
        return redirect(url_for("login"))
    if is_admin():
        return redirect(url_for("admin_home"))
    return redirect(url_for("my_reports"))


@app.route("/installation", methods=["GET", "POST"])
def setup():
    if db().execute("SELECT COUNT(*) FROM users").fetchone()[0] > 0:
        return redirect(url_for("login"))
    if request.method == "POST":
        f = request.form
        if SETUP_TOKEN and not secrets.compare_digest(f.get("setup_token", "").strip(), SETUP_TOKEN):
            flash("Code d'installation incorrect.", "error")
        elif len(f.get("password", "")) < 8:
            flash("Le mot de passe doit faire au moins 8 caractères.", "error")
        else:
            db().execute("INSERT INTO users(email, password_hash, first_name, last_name, idhal, role) "
                         "VALUES (?,?,?,?,?, 'admin')",
                         (f["email"].strip().lower(), hash_pw(f["password"]),
                          f["first_name"].strip(), f["last_name"].strip(), f.get("idhal", "").strip()))
            year = datetime.date.today().year
            db().execute("INSERT OR IGNORE INTO campaigns(year, open) VALUES (?,1)", (year,))
            db().commit()
            flash("Compte administrateur créé. Connectez-vous.", "ok")
            return redirect(url_for("login"))
    return render_template("setup.html", need_token=bool(SETUP_TOKEN))


@app.route("/connexion", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        u = db().execute("SELECT * FROM users WHERE email=? AND active=1",
                         (request.form.get("email", "").strip().lower(),)).fetchone()
        if u and u["password_hash"] and check_password_hash(u["password_hash"], request.form.get("password", "")):
            session.clear()
            session.permanent = True
            session["uid"] = u["id"]
            nxt = request.args.get("next", "")
            return redirect(nxt if nxt.startswith("/") and not nxt.startswith("//") else url_for("index"))
        flash("Identifiants incorrects.", "error")
    return render_template("login.html")


@app.route("/deconnexion", methods=["POST"])
def logout():
    session.clear()
    return redirect(url_for("login"))


@app.route("/activer/<token>", methods=["GET", "POST"])
def activate(token):
    u = db().execute("SELECT * FROM users WHERE invite_token=?", (token,)).fetchone()
    if u is None:
        flash("Ce lien n'est plus valide. Demandez-en un nouveau à l'administrateur.", "error")
        return redirect(url_for("login"))
    if request.method == "POST":
        pw = request.form.get("password", "")
        if len(pw) < 8:
            flash("Le mot de passe doit faire au moins 8 caractères.", "error")
        elif pw != request.form.get("password2"):
            flash("Les deux mots de passe ne correspondent pas.", "error")
        else:
            db().execute("UPDATE users SET password_hash=?, invite_token=NULL WHERE id=?",
                         (hash_pw(pw), u["id"]))
            db().commit()
            session.clear()
            session["uid"] = u["id"]
            flash("Mot de passe enregistré. Bienvenue !", "ok")
            return redirect(url_for("profile") if not u["idhal"] else url_for("index"))
    return render_template("activate.html", u=u)


@app.route("/profil", methods=["GET", "POST"])
@login_required
def profile():
    if request.method == "POST":
        f = request.form
        idhal = f.get("idhal", "").strip()
        if idhal and not hal.IDHAL_RE.match(idhal):
            flash("idHal invalide.", "error")
        else:
            db().execute("UPDATE users SET first_name=?, last_name=?, idhal=?, status=? WHERE id=?",
                         (f["first_name"].strip(), f["last_name"].strip(), idhal,
                          f.get("status", "").strip(), g.user["id"]))
            if f.get("new_password"):
                if not check_password_hash(g.user["password_hash"] or "", f.get("current_password", "")):
                    flash("Mot de passe actuel incorrect : mot de passe non modifié.", "error")
                elif len(f["new_password"]) < 8:
                    flash("Nouveau mot de passe trop court (8 caractères minimum).", "error")
                else:
                    db().execute("UPDATE users SET password_hash=? WHERE id=?",
                                 (hash_pw(f["new_password"]), g.user["id"]))
            db().commit()
            flash("Profil enregistré.", "ok")
            return redirect(url_for("profile"))
    return render_template("profile.html")


@app.route("/api/hal/idhal")
@login_required
def api_find_idhal():
    try:
        return jsonify(hal.find_idhal(request.args.get("q", "")))
    except hal.HalError as e:
        return jsonify({"error": str(e)}), 502


# ------------------------------------------------------------------ espace chercheur

def researcher_overview(uid):
    """Années (campagnes) × statut, complétude et indicateurs pour un chercheur."""
    rows = []
    for c in campaigns():
        r = get_report(uid, c["year"])
        data = report_data(r)
        pubs = get_pubs(uid, c["year"], include_excluded=False)
        done, total = form_config.completion(data)
        rows.append({"year": c["year"], "campaign": c, "report": r, "done": done, "total": total,
                     "ind": indicators.compute(data, pubs), "axes": indicators.major_axes(data)})
    return rows


@app.route("/mes-rapports")
@login_required
def my_reports():
    return render_template("my_reports.html", rows=researcher_overview(g.user["id"]),
                           u=g.user, indicators=indicators.INDICATORS)


@app.route("/rapport/<int:uid>/<int:year>")
@login_required
def report(uid, year):
    u = check_access(uid)
    c = campaign(year)
    if c is None:
        abort(404)
    r = get_report(uid, year)
    editable = can_edit(uid, year, r)
    if r is None and editable:
        r = get_report(uid, year, create=True)
    data = report_data(r)
    prev = get_report(uid, year - 1)
    prev_carry = form_config.carry_over(report_data(prev)) if prev else {}
    return render_template(
        "report.html", u=u, year=year, campaign=c, report=r, data=data, editable=editable,
        sections=form_config.SECTIONS, prev_carry=prev_carry, pubs=get_pubs(uid, year),
        doctypes=hal.DOCTYPES, categories=[(k, l) for k, l, _ in hal.CATEGORIES],
    )


@app.route("/api/rapport/<int:uid>/<int:year>/enregistrer", methods=["POST"])
@login_required
def api_save(uid, year):
    check_access(uid)
    r = get_report(uid, year)
    if not can_edit(uid, year, r):
        return jsonify({"error": "Rapport non modifiable (soumis ou campagne fermée)."}), 403
    r = get_report(uid, year, create=True)
    payload = request.get_json(silent=True) or {}
    data = payload.get("data")
    if not isinstance(data, dict):
        return jsonify({"error": "Données invalides"}), 400
    allowed = set(form_config.ITEMS) | {"_nothing", "hal_check", "hal_comment"}
    data = {k: v for k, v in data.items() if k in allowed}
    db().execute("UPDATE reports SET data=?, updated_at=? WHERE id=?",
                 (json.dumps(data, ensure_ascii=False), now(), r["id"]))
    db().commit()
    done, total = form_config.completion(data)
    return jsonify({"ok": True, "saved_at": now(), "done": done, "total": total})


@app.route("/api/rapport/<int:uid>/<int:year>/statut", methods=["POST"])
@login_required
def api_status(uid, year):
    check_access(uid)
    r = get_report(uid, year)
    action = (request.get_json(silent=True) or {}).get("action")
    c = campaign(year)
    if r is None:
        return jsonify({"error": "Rapport introuvable"}), 404
    if action == "soumettre":
        if not (is_admin() or (g.user["id"] == uid and c and c["open"])):
            return jsonify({"error": "Campagne fermée."}), 403
        data = report_data(r)
        if "Majeur" not in (data.get("axes") or {}).values():
            return jsonify({"error": "Indiquez au moins un axe majeur avant de soumettre."}), 400
        db().execute("UPDATE reports SET status='soumis', submitted_at=? WHERE id=?", (now(), r["id"]))
    elif action == "rouvrir":
        if not (is_admin() or (g.user["id"] == uid and c and c["open"] and r["status"] == "soumis")):
            return jsonify({"error": "Action non autorisée."}), 403
        db().execute("UPDATE reports SET status='brouillon' WHERE id=?", (r["id"],))
    elif action == "valider" and is_admin():
        db().execute("UPDATE reports SET status='valide' WHERE id=?", (r["id"],))
    else:
        return jsonify({"error": "Action inconnue"}), 400
    db().commit()
    return jsonify({"ok": True})


@app.route("/api/rapport/<int:uid>/<int:year>/hal", methods=["POST"])
@login_required
def api_hal(uid, year):
    check_access(uid)
    if not can_edit(uid, year, get_report(uid, year)):
        return jsonify({"error": "Rapport non modifiable."}), 403
    try:
        n = sync_hal(uid, year)
    except hal.HalError as e:
        return jsonify({"error": str(e)}), 502
    return jsonify({"ok": True, "count": n, "pubs": get_pubs(uid, year), "synced_at": now()})


@app.route("/api/rapport/<int:uid>/<int:year>/publication/<int:pid>", methods=["POST"])
@login_required
def api_pub_exclude(uid, year, pid):
    check_access(uid)
    if not can_edit(uid, year, get_report(uid, year)):
        return jsonify({"error": "Rapport non modifiable."}), 403
    excluded = 1 if (request.get_json(silent=True) or {}).get("excluded") else 0
    db().execute("UPDATE publications SET excluded=? WHERE id=? AND user_id=? AND year=?",
                 (excluded, pid, uid, year))
    db().commit()
    return jsonify({"ok": True})


@app.route("/rapport/<int:uid>/<int:year>/imprimer")
@login_required
def report_print(uid, year):
    u = check_access(uid)
    r = get_report(uid, year)
    data = report_data(r)
    pubs = get_pubs(uid, year, include_excluded=False)
    grouped = []
    for key, label, _ in hal.CATEGORIES:
        items = [p for p in pubs if hal.category_of(p["doctype"]) == key]
        if items:
            grouped.append((label, items))
    return render_template("print.html", u=u, year=year, report=r, data=data,
                           sections=form_config.SECTIONS, grouped=grouped,
                           ind=indicators.compute(data, pubs), indicators=indicators.INDICATORS)


# ------------------------------------------------------------------ administration

@app.route("/admin")
@admin_required
def admin_home():
    cs = campaigns()
    if not cs:
        return redirect(url_for("admin_campaigns"))
    year = request.args.get("annee", type=int) or cs[0]["year"]
    c = campaign(year) or cs[0]
    rows = []
    for u in researchers():
        r = get_report(u["id"], c["year"])
        data = report_data(r)
        pubs = get_pubs(u["id"], c["year"], include_excluded=False)
        done, total = form_config.completion(data)
        rows.append({"u": u, "report": r, "done": done, "total": total,
                     "major": indicators.major_axes(data), "minor": indicators.minor_axes(data),
                     "npubs": len(pubs), "missing": sum(1 for p in pubs if not p["in_collection"])})
    counts = {
        "total": len(rows),
        "soumis": sum(1 for x in rows if x["report"] and x["report"]["status"] in ("soumis", "valide")),
        "commence": sum(1 for x in rows if x["report"] and x["done"] > 0),
    }
    return render_template("admin_home.html", campaigns=cs, c=c, rows=rows, counts=counts)


@app.route("/admin/campagnes", methods=["GET", "POST"])
@admin_required
def admin_campaigns():
    if request.method == "POST":
        f = request.form
        year = int(f["year"])
        if f.get("action") == "create":
            db().execute("INSERT OR IGNORE INTO campaigns(year, open, deadline) VALUES (?,1,?)",
                         (year, f.get("deadline", "")))
        elif f.get("action") == "update":
            db().execute("UPDATE campaigns SET open=?, deadline=? WHERE year=?",
                         (1 if f.get("open") else 0, f.get("deadline", ""), year))
        elif f.get("action") == "delete":
            n = db().execute("SELECT COUNT(*) FROM reports WHERE year=?", (year,)).fetchone()[0]
            if n:
                flash("Impossible de supprimer une campagne qui contient des rapports.", "error")
            else:
                db().execute("DELETE FROM campaigns WHERE year=?", (year,))
        db().commit()
        return redirect(url_for("admin_campaigns"))
    stats = {r["year"]: r for r in db().execute(
        "SELECT year, COUNT(*) n, SUM(status IN ('soumis','valide')) s FROM reports GROUP BY year")}
    return render_template("admin_campaigns.html", campaigns=campaigns(), stats=stats,
                           next_year=(campaigns()[0]["year"] + 1) if campaigns() else datetime.date.today().year)


@app.route("/admin/utilisateurs", methods=["GET", "POST"])
@admin_required
def admin_users():
    new_link = None
    if request.method == "POST":
        f = request.form
        action = f.get("action")
        if action == "create":
            email = f["email"].strip().lower()
            idhal = f.get("idhal", "").strip()
            if idhal and not hal.IDHAL_RE.match(idhal):
                flash("idHal invalide.", "error")
            elif db().execute("SELECT 1 FROM users WHERE email=?", (email,)).fetchone():
                flash("Un compte existe déjà avec cet e-mail.", "error")
            else:
                token = secrets.token_urlsafe(24)
                db().execute("INSERT INTO users(email, first_name, last_name, idhal, status, role, invite_token) "
                             "VALUES (?,?,?,?,?,?,?)",
                             (email, f["first_name"].strip(), f["last_name"].strip(), idhal,
                              f.get("status", "").strip(), f.get("role", "chercheur"), token))
                db().commit()
                new_link = (f["first_name"] + " " + f["last_name"], url_for("activate", token=token, _external=True))
        elif action == "import":
            new_link = None
            created = 0
            text = f.get("csv", "")
            for line in text.splitlines():
                parts = [p.strip() for p in line.replace(";", ",").split(",")]
                if len(parts) < 3 or "@" not in parts[2]:
                    continue
                prenom, nom, email = parts[0], parts[1], parts[2].lower()
                idhal = parts[3] if len(parts) > 3 and hal.IDHAL_RE.match(parts[3]) else ""
                if db().execute("SELECT 1 FROM users WHERE email=?", (email,)).fetchone():
                    continue
                db().execute("INSERT INTO users(email, first_name, last_name, idhal, invite_token) VALUES (?,?,?,?,?)",
                             (email, prenom, nom, idhal, secrets.token_urlsafe(24)))
                created += 1
            db().commit()
            flash("%d compte(s) créé(s). Les liens d'activation sont dans la colonne « Accès »." % created, "ok")
        elif action in ("invite", "toggle", "role", "idhal"):
            uid = int(f["uid"])
            if action == "invite":
                token = secrets.token_urlsafe(24)
                db().execute("UPDATE users SET invite_token=? WHERE id=?", (token, uid))
                u = db().execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone()
                new_link = (u["first_name"] + " " + u["last_name"], url_for("activate", token=token, _external=True))
            elif action == "toggle" and uid != g.user["id"]:
                db().execute("UPDATE users SET active=1-active WHERE id=?", (uid,))
            elif action == "role" and uid != g.user["id"]:
                db().execute("UPDATE users SET role=CASE role WHEN 'admin' THEN 'chercheur' ELSE 'admin' END WHERE id=?", (uid,))
            elif action == "idhal":
                idhal = f.get("idhal", "").strip()
                if not idhal or hal.IDHAL_RE.match(idhal):
                    db().execute("UPDATE users SET idhal=? WHERE id=?", (idhal, uid))
            db().commit()
    users = db().execute("SELECT * FROM users ORDER BY active DESC, last_name, first_name").fetchall()
    return render_template("admin_users.html", users=users, new_link=new_link)


@app.route("/admin/hal/<int:year>", methods=["POST"])
@admin_required
def admin_hal_sync(year):
    ok, errors = 0, []
    for u in researchers():
        if not u["idhal"]:
            continue
        try:
            sync_hal(u["id"], year)
            ok += 1
        except hal.HalError as e:
            errors.append("%s %s : %s" % (u["first_name"], u["last_name"], e))
    flash("Synchronisation HAL %d : %d chercheur(s) mis à jour." % (year, ok), "ok")
    for e in errors:
        flash(e, "error")
    return redirect(url_for("admin_home", annee=year))


@app.route("/admin/chercheur/<int:uid>")
@admin_required
def admin_researcher(uid):
    u = check_access(uid)
    return render_template("my_reports.html", rows=researcher_overview(uid), u=u,
                           indicators=indicators.INDICATORS)


def _indicator_matrix(axe=None):
    """{year: {indicator: total}} et détail par chercheur pour l'année la plus récente."""
    years = sorted([c["year"] for c in campaigns()])
    per_year, detail = {}, {}
    for y in years:
        tot = {k: 0 for k, _, _ in indicators.INDICATORS}
        n = 0
        for u in researchers(active_only=False):
            r = get_report(u["id"], y)
            data = report_data(r)
            if axe and axe not in indicators.major_axes(data):
                continue
            pubs = get_pubs(u["id"], y, include_excluded=False)
            if r is None and not pubs:
                continue
            ind = indicators.compute(data, pubs)
            n += 1
            for k in tot:
                tot[k] += ind[k]
            detail[(u["id"], y)] = (u, ind)
        tot = {k: (round(v, 1) if isinstance(v, float) else v) for k, v in tot.items()}
        per_year[y] = {"tot": tot, "n": n}
    return years, per_year, detail


@app.route("/admin/indicateurs")
@admin_required
def admin_indicators():
    axe = request.args.get("axe") or None
    years, per_year, detail = _indicator_matrix(axe)
    year = request.args.get("annee", type=int) or (years[-1] if years else None)
    people = sorted([v for (uid, y), v in detail.items() if y == year],
                    key=lambda t: (t[0]["last_name"], t[0]["first_name"]))
    return render_template("admin_indicators.html", years=years, per_year=per_year, axe=axe,
                           year=year, people=people, indicators=indicators.INDICATORS)


@app.route("/admin/export/indicateurs.csv")
@admin_required
def export_indicators():
    out = io.StringIO()
    w = csv.writer(out, delimiter=";")
    w.writerow(["Année", "Nom", "Prénom", "Statut", "idHal", "Axe(s) majeur(s)", "Axe(s) mineur(s)",
                "État du rapport"] + [l for _, l, _ in indicators.INDICATORS])
    for c in sorted(campaigns(), key=lambda c: c["year"]):
        for u in researchers(active_only=False):
            r = get_report(u["id"], c["year"])
            pubs = get_pubs(u["id"], c["year"], include_excluded=False)
            if r is None and not pubs:
                continue
            data = report_data(r)
            ind = indicators.compute(data, pubs)
            w.writerow([c["year"], u["last_name"], u["first_name"], u["status"], u["idhal"],
                        " / ".join(indicators.major_axes(data)), " / ".join(indicators.minor_axes(data)),
                        STATUS_LABELS.get(r["status"], "") if r else "Non commencé"]
                       + [str(ind[k]).replace(".", ",") for k, _, _ in indicators.INDICATORS])
    return Response("﻿" + out.getvalue(), mimetype="text/csv",
                    headers={"Content-Disposition": "attachment; filename=indicateurs_%s.csv" % config.LAB_NAME})


@app.route("/admin/export/publications.csv")
@admin_required
def export_publications():
    out = io.StringIO()
    w = csv.writer(out, delimiter=";")
    w.writerow(["Année", "Chercheur", "halId", "Type", "Titre", "Auteurs", "Support", "Date", "DOI",
                "Audience", "Dans la collection " + config.HAL_COLLECTION, "URL"])
    rows = db().execute("SELECT p.*, u.first_name, u.last_name FROM publications p JOIN users u ON u.id=p.user_id "
                        "WHERE p.excluded=0 ORDER BY p.year, u.last_name, p.date")
    for p in rows:
        w.writerow([p["year"], p["last_name"] + " " + p["first_name"], p["halid"],
                    hal.DOCTYPES.get(p["doctype"], p["doctype"]), p["title"], p["authors"], p["venue"],
                    p["date"], p["doi"], p["audience"], "oui" if p["in_collection"] else "NON", p["uri"]])
    return Response("﻿" + out.getvalue(), mimetype="text/csv",
                    headers={"Content-Disposition": "attachment; filename=publications_%s.csv" % config.LAB_NAME})


@app.route("/admin/export/sauvegarde.json")
@admin_required
def export_backup():
    dump = {
        "exported_at": now(),
        "users": [{k: u[k] for k in u.keys() if k not in ("password_hash", "invite_token")}
                  for u in db().execute("SELECT * FROM users")],
        "campaigns": [dict(c) for c in campaigns()],
        "reports": [dict(r, data=json.loads(r["data"])) for r in db().execute("SELECT * FROM reports")],
        "publications": [dict(p) for p in db().execute("SELECT * FROM publications")],
    }
    return Response(json.dumps(dump, ensure_ascii=False, indent=1), mimetype="application/json",
                    headers={"Content-Disposition": "attachment; filename=sauvegarde_suivi.json"})


@app.cli.command("reset-password")
@click.argument("email")
@click.option("--url", default="http://localhost:5055", help="Adresse de l'application.")
def reset_password_cmd(email, url):
    """Génère un lien pour choisir un nouveau mot de passe (ex. administrateur bloqué)."""
    conn = sqlite3.connect(DB_PATH)
    token = secrets.token_urlsafe(24)
    n = conn.execute("UPDATE users SET invite_token=? WHERE email=?", (token, email.strip().lower())).rowcount
    conn.commit()
    conn.close()
    if not n:
        raise click.ClickException("Aucun compte avec l'e-mail %s" % email)
    click.echo("Lien de réinitialisation : %s/activer/%s" % (url.rstrip("/"), token))


@app.template_filter("filled_rows")
def _filled_rows(rows):
    return [r for r in (rows or []) if isinstance(r, dict) and form_config._row_filled(r)]


@app.template_filter("pct")
def _pct(done_total):
    done, total = done_total
    return int(round(100.0 * done / total)) if total else 0


if __name__ == "__main__":
    app.run(debug=True)
