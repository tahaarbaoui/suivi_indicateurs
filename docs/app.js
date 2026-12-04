/* Suivi des indicateurs – version statique (démonstration GitHub Pages).
   Toutes les données sont stockées dans le navigateur (localStorage).
   La structure du formulaire vient de config.js, généré par build_static.py. */
(function () {
  'use strict';
  const CFG = window.CFG;
  const STORE_KEY = 'suivi-indicateurs-' + CFG.LAB_NAME + '-v1';
  const HAL_API = 'https://api.archives-ouvertes.fr';
  const THIS_YEAR = new Date().getFullYear();
  const STATUS_LABELS = { brouillon: 'En cours de saisie', soumis: 'Soumis' };
  const app = document.getElementById('app');
  document.getElementById('lab-mark').textContent = CFG.LAB_NAME;

  // ================================================================ utilitaires
  const $ = (sel, root) => (root || document).querySelector(sel);
  function el(tag, attrs, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'text') e.textContent = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) e.append(c);
    return e;
  }
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nowStr = () => { const d = new Date(); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  const rowFilled = row => Object.values(row || {}).some(v => String(v ?? '').trim() !== '');
  const filledRows = rows => (Array.isArray(rows) ? rows : []).filter(rowFilled);
  const num = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isNaN(x) ? 0 : x; };
  const ITEMS = {};
  CFG.SECTIONS.forEach(s => s.items.forEach(i => { ITEMS[i.id] = i; }));
  function download(name, text, type) {
    const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: type || 'application/json' })), download: name });
    document.body.append(a); a.click(); a.remove();
  }

  // ================================================================ stockage
  function emptyStore() { return { profile: { first_name: '', last_name: '', status: '', idhal: '' }, years: [THIS_YEAR - 1, THIS_YEAR], reports: {} }; }
  function load() {
    try { const s = JSON.parse(localStorage.getItem(STORE_KEY)); if (s && s.profile && s.reports) return s; } catch (e) { /* données corrompues */ }
    return emptyStore();
  }
  let store = load();
  if (!Array.isArray(store.years)) store.years = [THIS_YEAR - 1, THIS_YEAR];
  function persist() { localStorage.setItem(STORE_KEY, JSON.stringify(store)); }
  // Plusieurs onglets ouverts : on recharge les données modifiées ailleurs plutôt que de les écraser
  window.addEventListener('storage', e => { if (e.key === STORE_KEY) { store = load(); route(); } });
  function getReport(year, create) {
    let r = store.reports[year];
    if (!r && create) { r = store.reports[year] = { data: { _nothing: [] }, status: 'brouillon', pubs: [], updated_at: nowStr() }; persist(); }
    return r;
  }
  function years() { return [...new Set(store.years.map(Number))].sort((a, b) => b - a); }
  function exportPayload(s) {
    return { app: 'suivi-indicateurs', lab: CFG.LAB_NAME, version: 1, exported_at: nowStr(), profile: s.profile, years: s.years, reports: s.reports };
  }
  function fileName(s) {
    const n = [s.profile.last_name, s.profile.first_name].filter(Boolean).join('_') || 'anonyme';
    return 'rapport_' + CFG.LAB_NAME + '_' + n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]+/g, '-') + '.json';
  }
  function readJsonFile(file) {
    return file.text().then(t => {
      const j = JSON.parse(t);
      if (j.app !== 'suivi-indicateurs' || !j.reports || !j.profile) throw new Error(file.name + ' n\'est pas un export de cet outil.');
      return j;
    });
  }

  // ================================================================ métier : complétude, reprise, indicateurs
  function itemFilled(it, data) {
    if ((data._nothing || []).includes(it.id)) return true;
    const v = data[it.id];
    switch (it.type) {
      case 'text': return !!(v || '').trim();
      case 'table': return filledRows(v).length > 0;
      case 'axes': return Object.values(v || {}).includes('Majeur');
      case 'hal': return ['oui', 'non'].includes(data.hal_check);
    }
    return false;
  }
  function sectionProgress(s, data) {
    const items = s.items.filter(i => !i.optional);
    return { done: items.filter(i => itemFilled(i, data)).length, total: items.length };
  }
  function completion(data) {
    let d = 0, t = 0;
    CFG.SECTIONS.forEach(s => { const p = sectionProgress(s, data); d += p.done; t += p.total; });
    return { done: d, total: t, pct: t ? Math.round(100 * d / t) : 0 };
  }
  function carryOver(prevData) {
    const out = {};
    if (!prevData) return out;
    for (const it of Object.values(ITEMS)) {
      if (!it.carry_over) continue;
      const v = prevData[it.id];
      if (!v) continue;
      if (it.type === 'table') {
        let rows = filledRows(v);
        if (it.carry_filter) rows = rows.filter(r => it.carry_filter.values.includes(r[it.carry_filter.column]));
        if (rows.length) out[it.id] = rows;
      } else if (it.type === 'axes') {
        if (Object.values(v).includes('Majeur')) out[it.id] = v;
      } else if (String(v).trim()) out[it.id] = v;
    }
    return out;
  }
  function catOf(dt) {
    for (const [key, , types] of CFG.CATEGORIES) if (!types || types.includes(dt)) return key;
    return 'others';
  }
  function computeIndicators(data, pubs) {
    data = data || {};
    const ind = {};
    CFG.INDICATORS.forEach(([k]) => { ind[k] = 0; });
    (pubs || []).filter(p => !p.excluded).forEach(p => {
      const cat = catOf(p.doctype);
      ind.pub_total++; ind['pub_' + cat]++;
      if (cat === 'articles' && p.audience === 'Internationale') ind.pub_articles_intl++;
      if (!p.in_collection) ind.pub_missing_coll++;
    });
    ind.pr1 = filledRows(data.pr1).length;
    ind.pr2 = filledRows(data.pr2).length;
    filledRows(data.projects).forEach(r => {
      if (r.status === 'Déposé') ind.proj_submitted++;
      if (r.status === 'Accepté' || r.status === 'En cours') {
        ind.proj_accepted++; ind.proj_amount += num(r.amount);
        if ((r.role || '').startsWith('Coordinat')) ind.proj_coord++;
      }
    });
    const ev = filledRows(data.events);
    ind.events = ev.length; ind.events_intl = ev.filter(r => r.scope === 'Internationale').length;
    ind.networks = filledRows(data.networks).length;
    ind.intl_exchanges = filledRows(data.intl_exchanges).length;
    ind.expertise = filledRows(data.expertise).reduce((a, r) => a + (num(r.count) || 1), 0);
    ind.editorial = filledRows(data.editorial).length;
    const ju = filledRows(data.juries);
    ind.juries = ju.length; ind.juries_lead = ju.filter(r => /^(Président|Rapporteur)/.test(r.role || '')).length;
    const co = filledRows(data.collaborations);
    ind.collaborations = co.length; ind.collab_industry = co.filter(r => r.kind === 'Industriel').length;
    const sup = filledRows(data.supervision).filter(r => r.kind === 'Doctorat');
    ind.phd_ongoing = sup.filter(r => r.status === 'En cours').length;
    ind.phd_defended = sup.filter(r => r.status === 'Soutenu / terminé').length;
    ind.teaching_hours = Math.round(filledRows(data.teaching_hours).reduce((a, r) => a + num(r.hours), 0) * 10) / 10;
    ind.responsibilities = CFG.RESP_ITEMS.reduce((a, k) => a + filledRows(data[k]).length, 0);
    ind.proj_amount = Math.round(ind.proj_amount * 10) / 10;
    return ind;
  }
  const majorAxes = data => Object.entries((data || {}).axes || {}).filter(([, v]) => v === 'Majeur').map(([a]) => a);
  const minorAxes = data => Object.entries((data || {}).axes || {}).filter(([, v]) => v === 'Mineur').map(([a]) => a);

  // ================================================================ HAL
  const IDHAL_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{1,99}$/;
  const first = v => Array.isArray(v) ? (v[0] || '') : (v || '');
  async function halGet(path, params) {
    let r;
    try { r = await fetch(HAL_API + path + '?' + new URLSearchParams(params)); }
    catch (e) { throw new Error('Impossible de joindre HAL (connexion réseau ?).'); }
    if (!r.ok) throw new Error('HAL a répondu avec une erreur ' + r.status + '.');
    return r.json();
  }
  async function fetchPublications(idhal, year) {
    if (!IDHAL_RE.test(idhal || '')) throw new Error('idHal invalide : « ' + idhal + ' »');
    const j = await halGet('/search/', {
      q: 'authIdHal_s:"' + idhal + '"', fq: 'producedDateY_i:' + year, rows: 500, wt: 'json',
      fl: CFG.HAL_FIELDS.join(','), sort: 'producedDate_tdate desc',
    });
    const tmp = document.createElement('div');
    return ((j.response || {}).docs || []).map(d => {
      tmp.innerHTML = d.citationRef_s || '';
      return {
        halid: d.halId_s || '', doctype: d.docType_s || 'OTHER', title: first(d.title_s),
        authors: (d.authFullName_s || []).join(', '),
        venue: d.journalTitle_s || d.conferenceTitle_s || d.bookTitle_s || '',
        date: d.producedDate_s || '', uri: d.uri_s || '', doi: d.doiId_s || '',
        in_collection: (d.collCode_s || []).includes(CFG.HAL_COLLECTION) ? 1 : 0,
        audience: { '2': 'Internationale', '3': 'Nationale' }[String(first(d.audience_s))] || '',
        peer: String(first(d.peerReviewing_s)) === '1' ? 1 : 0,
        citation: tmp.textContent, excluded: 0,
      };
    });
  }
  async function findIdhal(name) {
    const terms = name.trim().split(/\s+/).filter(Boolean).map(t => 'fullName_t:"' + t.replace(/"/g, '') + '"').join(' AND ');
    if (!terms) return [];
    const j = await halGet('/ref/author/', { q: terms, fq: 'idHal_s:[* TO *]', rows: 15, wt: 'json', fl: 'idHal_s,fullName_s' });
    const seen = new Set();
    return ((j.response || {}).docs || []).filter(d => d.idHal_s && !seen.has(d.idHal_s) && seen.add(d.idHal_s))
      .map(d => ({ idhal: d.idHal_s, name: d.fullName_s }));
  }

  // ================================================================ routeur
  let cleanup = null;
  function route() {
    if (cleanup) { cleanup(); cleanup = null; }
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    const name = parts[0] || 'home';
    document.querySelectorAll('#topnav a').forEach(a => a.classList.toggle('active', a.dataset.route === name));
    app.className = name === 'rapport' ? 'report-layout' : 'container';
    app.innerHTML = '';
    window.scrollTo(0, 0);
    if (name === 'rapport' && parts[1]) renderReport(Number(parts[1]), parts[2]);
    else if (name === 'profil') renderProfile();
    else if (name === 'consolidation') renderConsolidation();
    else renderHome();
  }
  window.addEventListener('hashchange', route);

  // ================================================================ accueil
  function renderHome() {
    const p = store.profile;
    const fullName = [p.first_name, p.last_name].filter(Boolean).join(' ');
    app.append(el('div', { class: 'page-head' }, el('div', {},
      el('h1', { text: 'Mes rapports d\'activité' }),
      el('p', { class: 'muted' }, fullName || 'Profil non renseigné', p.idhal ? [' · idHal ', el('code', { text: p.idhal })] : null))));
    if (!p.last_name || !p.idhal) {
      app.append(el('div', { class: 'flash flash-warn' }, 'Commencez par ',
        el('a', { href: '#/profil' }, 'renseigner votre profil et votre idHal'), ' pour importer automatiquement vos publications.'));
    }
    const cards = el('div', { class: 'year-cards' });
    const rows = years().map(y => {
      const r = store.reports[y];
      const data = r ? r.data : {};
      return { year: y, r, c: completion(data), ind: computeIndicators(data, r ? r.pubs : []), axes: majorAxes(data) };
    });
    rows.forEach(({ year, r, c, ind }) => {
      cards.append(el('a', { class: 'year-card', href: '#/rapport/' + year },
        el('div', { class: 'yc-head' }, el('span', { class: 'yc-year', text: year }),
          r ? el('span', { class: 'badge status-' + r.status, text: STATUS_LABELS[r.status] }) : el('span', { class: 'badge', text: 'À remplir' })),
        el('div', { class: 'progress' }, el('span', { style: 'width:' + (r ? c.pct : 0) + '%' })),
        el('div', { class: 'yc-meta' }, el('span', { text: (r ? c.done : 0) + '/' + c.total + ' rubriques' }), el('span', { text: r ? 'modifié le ' + r.updated_at.slice(0, 10) : '' })),
        el('div', { class: 'yc-kpis' },
          el('span', {}, el('b', { text: ind.pub_total }), ' publications'),
          el('span', {}, el('b', { text: ind.proj_accepted }), ' projets'),
          el('span', {}, el('b', { text: ind.juries }), ' jurys')),
        el('span', { class: 'yc-cta', text: !r ? 'Commencer →' : r.status === 'brouillon' ? 'Continuer la saisie →' : 'Consulter →' })));
    });
    cards.append(el('button', {
      class: 'year-card add', type: 'button',
      onclick: () => {
        const y = Number(prompt('Année à ajouter :', String(Math.min(...years()) - 1)));
        if (y >= 2000 && y <= 2100) { store.years.push(y); persist(); route(); }
      },
    }, '+ Ajouter une année'));
    app.append(cards);

    // Sauvegarde / transmission
    const fileInput = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
    fileInput.onchange = async () => {
      const f = fileInput.files[0];
      if (!f) return;
      try {
        const j = await readJsonFile(f);
        if (!confirm('Remplacer toutes les données de ce navigateur par celles de « ' + f.name + ' » ?')) return;
        store = { profile: j.profile, years: j.years || Object.keys(j.reports).map(Number), reports: j.reports };
        persist(); route();
      } catch (e) { alert(e.message); }
    };
    app.append(el('div', { class: 'toolbar-row' },
      el('button', { class: 'btn primary', onclick: () => download(fileName(store), JSON.stringify(exportPayload(store), null, 1)) }, '⬇ Exporter mes données (JSON)'),
      el('button', { class: 'btn', onclick: () => fileInput.click() }, '⬆ Importer une sauvegarde'),
      el('button', {
        class: 'btn linklike', onclick: () => {
          if (confirm('Effacer toutes les données saisies dans ce navigateur ? Exportez-les d\'abord si besoin.')) { store = emptyStore(); persist(); route(); }
        },
      }, 'Tout effacer'), fileInput));
    app.append(el('p', { class: 'muted small', text: 'Pour la phase de test : exportez vos données et envoyez le fichier JSON à la direction, qui peut les consolider dans l\'onglet « Vue direction ».' }));

    // Évolution pluriannuelle
    app.append(el('h2', { text: 'Évolution pluriannuelle' }));
    app.append(indicatorTable(rows.slice().reverse().map(r => ({ label: r.year, ind: r.ind })),
      [['Axe(s) majeur(s)', rows.slice().reverse().map(r => r.axes.join(', ') || '–')]]));
  }

  function indicatorTable(cols, extraRows) {
    const table = el('table', { class: 'data indic' });
    table.append(el('thead', {}, el('tr', {}, el('th', { text: 'Indicateur' }), cols.map(c => el('th', { class: 'num', text: c.label })))));
    const tb = el('tbody');
    let group = '';
    for (const [key, label, g] of CFG.INDICATORS) {
      if (g !== group) { group = g; tb.append(el('tr', { class: 'group' }, el('td', { colspan: cols.length + 1, text: g }))); }
      tb.append(el('tr', { class: label.startsWith('…') ? 'sub' : '' }, el('td', { text: label }),
        cols.map(c => el('td', { class: 'num' + (c.ind[key] ? '' : ' zero'), text: c.ind[key] }))));
    }
    (extraRows || []).forEach(([label, vals]) => tb.append(el('tr', {}, el('td', { text: label }), vals.map(v => el('td', { class: 'num', text: v })))));
    table.append(tb);
    return el('div', { class: 'table-wrap' }, table);
  }

  // ================================================================ profil
  function renderProfile() {
    const p = store.profile;
    const field = (name, label, attrs) => { const i = el('input', Object.assign({ name }, attrs || {})); i.value = p[name] || ''; return el('label', {}, label, i); };
    const status = el('select', { name: 'status' }, ['', 'PR', 'MCF', 'MCF HDR', 'DR', 'CR', 'Enseignant-chercheur contractuel', 'Autre'].map(s => el('option', { text: s })));
    status.value = p.status || '';
    const results = el('ul', { class: 'plain' });
    const form = el('form', { class: 'stack' },
      el('div', { class: 'row2' }, field('first_name', 'Prénom', { required: true }), field('last_name', 'Nom', { required: true })),
      el('label', {}, 'Corps / grade', status),
      el('label', {}, 'idHal', (() => { const i = el('input', { name: 'idhal', placeholder: 'ex. prenom-nom' }); i.value = p.idhal || ''; return i; })(),
        el('span', { class: 'help' }, 'Votre identifiant auteur HAL, utilisé pour importer vos publications. ',
          el('a', { href: 'https://hal.science/user/idhal', target: '_blank', rel: 'noopener' }, 'Créer / consulter mon idHal'))),
      el('div', {}, el('button', {
        type: 'button', class: 'btn small', onclick: async () => {
          results.innerHTML = '<li class="muted">Recherche…</li>';
          try {
            const res = await findIdhal(form.first_name.value + ' ' + form.last_name.value);
            results.innerHTML = res.length ? '' : '<li class="muted">Aucun idHal trouvé pour ce nom.</li>';
            res.forEach(r => results.append(el('li', {},
              el('button', { type: 'button', class: 'btn small', onclick: () => { form.idhal.value = r.idhal; results.innerHTML = ''; } }, 'Utiliser'),
              ' ', el('code', { text: r.idhal }), ' – ' + r.name)));
          } catch (e) { results.innerHTML = ''; results.append(el('li', { class: 'error', text: e.message })); }
        },
      }, 'Rechercher mon idHal dans HAL'), results),
      el('button', { class: 'btn primary' }, 'Enregistrer'));
    form.onsubmit = e => {
      e.preventDefault();
      const idhal = form.idhal.value.trim();
      if (idhal && !IDHAL_RE.test(idhal)) { alert('idHal invalide.'); return; }
      store.profile = { first_name: form.first_name.value.trim(), last_name: form.last_name.value.trim(), status: status.value, idhal };
      persist();
      location.hash = '#/';
    };
    app.append(el('div', { class: 'card narrow' }, el('h1', { text: 'Mon profil' }), form));
  }

  // ================================================================ rapport
  function renderReport(year, sectionId) {
    const r = getReport(year, true);
    if (!store.years.includes(year)) { store.years.push(year); persist(); }
    const editable = r.status === 'brouillon';
    const prev = store.reports[year - 1];
    const prevCarry = carryOver(prev && prev.data);
    const state = { data: r.data, current: 0 };
    if (!Array.isArray(state.data._nothing)) state.data._nothing = [];
    const S = CFG.SECTIONS;

    // --- squelette
    const saveState = el('span', { class: 'save-state muted', text: editable ? 'Enregistrement automatique dans ce navigateur' : '' });
    const actions = el('div', { class: 'report-actions' }, saveState,
      el('span', { class: 'badge status-' + r.status, text: STATUS_LABELS[r.status] }),
      el('button', { class: 'btn', onclick: () => printReport(year) }, 'Version imprimable'),
      editable ? el('button', { class: 'btn primary', onclick: submit }, 'Soumettre le rapport')
        : el('button', { class: 'btn', onclick: () => { r.status = 'brouillon'; persist(); route(); } }, 'Modifier à nouveau'));
    app.append(el('div', { class: 'report-head' },
      el('div', {},
        el('div', { class: 'crumbs' }, el('a', { href: '#/', text: 'Mes rapports' }), ' › ' + [store.profile.first_name, store.profile.last_name].join(' ')),
        el('h1', { text: 'Rapport d\'activité ' + year }),
        el('p', { class: 'muted', text: 'Période du 01/01/' + year + ' au 31/12/' + year })),
      actions));
    if (!editable) app.append(el('div', { class: 'flash flash-info', text: 'Ce rapport a été soumis : il est en lecture seule. « Modifier à nouveau » permet de le rouvrir.' }));

    const carryIds = Object.keys(prevCarry);
    const dismissKey = STORE_KEY + '-carry-dismissed-' + year;
    if (editable && carryIds.length && !carryIds.some(id => itemFilled(ITEMS[id], state.data)) && !localStorage.getItem(dismissKey)) {
      const banner = el('div', { class: 'carry-banner' },
        el('div', {}, el('b', { text: 'Gagnez du temps : ' }), 'reprenez les éléments récurrents de ' + (year - 1) +
          ' (axes, réseaux, projets en cours, collaborations, responsabilités, heures d\'enseignement…). Vous pourrez ensuite les modifier.'),
        el('div', { class: 'carry-actions' },
          el('button', { class: 'btn primary small', onclick: () => { carryIds.forEach(id => carryItem(ITEMS[id])); banner.remove(); changed(); renderSection(); } }, 'Reprendre de ' + (year - 1)),
          el('button', { class: 'btn small linklike', onclick: () => { localStorage.setItem(dismissKey, '1'); banner.remove(); } }, 'Non merci')));
      app.append(banner);
    }
    const nav = el('aside', { class: 'report-nav' });
    const host = el('div');
    const prevBtn = el('button', { class: 'btn', onclick: () => goTo(state.current - 1) }, '← Rubrique précédente');
    const nextBtn = el('button', { class: 'btn primary' }, 'Rubrique suivante →');
    app.append(el('div', { class: 'report-body' }, nav,
      el('section', { class: 'report-main' }, host, el('div', { class: 'section-footer' }, prevBtn, nextBtn))));

    // --- enregistrement (local, immédiat)
    let flashTimer = null;
    function changed() {
      if (!editable) return;
      r.data = state.data; r.updated_at = nowStr();
      try { persist(); saveState.textContent = 'Enregistré à ' + r.updated_at.slice(11); saveState.className = 'save-state ok'; }
      catch (e) { saveState.textContent = 'Échec de l\'enregistrement (stockage du navigateur plein ?)'; saveState.className = 'save-state error'; }
      clearTimeout(flashTimer);
      renderNav();
    }

    // --- navigation
    function renderNav() {
      nav.innerHTML = '';
      const c = completion(state.data);
      nav.append(el('div', { class: 'nav-progress' },
        el('div', { class: 'nav-progress-label' }, el('span', { text: 'Avancement' }), el('b', { text: c.pct + ' %' })),
        el('div', { class: 'progress' }, el('span', { style: 'width:' + c.pct + '%' }))));
      S.forEach((s, i) => {
        const p = sectionProgress(s, state.data);
        const complete = p.total > 0 && p.done === p.total;
        nav.append(el('button', { class: 'nav-item' + (i === state.current ? ' active' : '') + (complete ? ' complete' : ''), onclick: () => goTo(i) },
          el('span', { class: 'nav-num', text: complete ? '✓' : s.num }),
          el('span', { class: 'nav-title', text: s.title }),
          el('span', { class: 'nav-count', text: p.total ? p.done + '/' + p.total : 'facultatif' })));
      });
    }
    function goTo(i) {
      state.current = Math.max(0, Math.min(S.length - 1, i));
      renderNav(); renderSection();
      history.replaceState(null, '', '#/rapport/' + year + '/' + S[state.current].id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // --- rendu
    function renderSection() {
      const s = S[state.current];
      host.innerHTML = '';
      host.append(el('h2', { class: 'section-title' }, el('span', { class: 'snum', text: s.num }), s.title));
      let group = null;
      for (const it of s.items) {
        if (it.group && it.group !== group) { group = it.group; host.append(el('h3', { class: 'group-title', text: group })); }
        host.append(renderItem(it));
      }
      prevBtn.disabled = state.current === 0;
      const last = state.current === S.length - 1;
      nextBtn.textContent = last ? 'Terminer' : 'Rubrique suivante →';
      nextBtn.onclick = last ? finish : () => goTo(state.current + 1);
    }
    function unsetNothing(it) { state.data._nothing = state.data._nothing.filter(x => x !== it.id); }
    function renderItem(it) {
      const nothing = state.data._nothing.includes(it.id);
      const card = el('div', { class: 'item' + (nothing ? ' is-nothing' : ''), id: 'item-' + it.id });
      const head = el('div', { class: 'item-head' }, el('div', {},
        el('h4', {}, it.num ? el('span', { class: 'inum', text: it.num }) : null, it.title,
          it.extra ? el('span', { class: 'tag', text: 'Ajout proposé', title: 'Rubrique absente du modèle papier' }) : null,
          it.optional ? el('span', { class: 'tag muted', text: 'Facultatif' }) : null),
        it.help ? el('p', { class: 'help', text: it.help }) : null));
      const tools = el('div', { class: 'item-tools' });
      if (editable && prevCarry[it.id] && !nothing) {
        tools.append(el('button', { class: 'btn small', title: 'Ajouter les éléments déclarés en ' + (year - 1), onclick: () => { carryItem(it); changed(); renderSection(); } }, '↻ Reprendre ' + (year - 1)));
      }
      if (it.type !== 'hal' && it.type !== 'axes' && !it.optional) {
        const cb = el('input', { type: 'checkbox', disabled: !editable });
        cb.checked = nothing;
        cb.onchange = () => { unsetNothing(it); if (cb.checked) state.data._nothing.push(it.id); changed(); renderSection(); };
        tools.append(el('label', { class: 'nothing' }, cb, ' Néant cette année'));
      }
      head.append(tools);
      card.append(head);
      if (nothing) return card;
      const body = el('div', { class: 'item-body' });
      if (it.type === 'text') body.append(renderText(it));
      else if (it.type === 'table') body.append(renderTable(it));
      else if (it.type === 'axes') body.append(renderAxes(it));
      else if (it.type === 'hal') body.append(renderHal());
      card.append(body);
      return card;
    }
    function renderText(it) {
      const ta = el('textarea', { rows: it.max_chars ? 8 : 6, disabled: !editable, maxlength: it.max_chars });
      ta.value = state.data[it.id] || '';
      const counter = it.max_chars ? el('div', { class: 'counter' }) : null;
      const upd = () => { if (counter) counter.textContent = ta.value.length + ' / ' + it.max_chars + ' caractères'; };
      ta.oninput = () => { state.data[it.id] = ta.value; unsetNothing(it); upd(); changed(); };
      upd();
      return el('div', {}, ta, counter);
    }
    function renderAxes(it) {
      const val = state.data[it.id] || {};
      const wrap = el('div', { class: 'axes' });
      for (const axe of CFG.AXES) {
        const seg = el('div', { class: 'segmented' });
        for (const opt of ['—'].concat(it.options)) {
          const v = opt === '—' ? '' : opt;
          seg.append(el('button', { type: 'button', class: (val[axe] || '') === v ? 'on' : '', disabled: !editable,
            onclick: () => { val[axe] = v; state.data[it.id] = val; changed(); renderSection(); } }, opt));
        }
        wrap.append(el('div', { class: 'axe' }, el('span', { class: 'axe-name', text: axe }), seg));
      }
      if (!Object.values(val).includes('Majeur')) wrap.append(el('p', { class: 'warn small', text: 'Indiquez au moins un axe majeur.' }));
      return wrap;
    }
    function cellInput(col, row, onChange) {
      let inp;
      if (col.type === 'select') {
        inp = el('select', { disabled: !editable }, el('option', { value: '' }, ''), col.options.map(o => el('option', { value: o }, o)));
        if (row[col.id] && !col.options.includes(row[col.id])) inp.append(el('option', { value: row[col.id] }, row[col.id]));
      } else {
        inp = el('input', { type: col.type === 'number' ? 'number' : col.type === 'date' ? 'date' : 'text',
          step: col.type === 'number' ? 'any' : null, placeholder: col.placeholder || '', disabled: !editable });
      }
      inp.value = row[col.id] ?? '';
      inp.addEventListener(col.type === 'select' ? 'change' : 'input', () => { row[col.id] = inp.value; onChange(); });
      inp.setAttribute('aria-label', col.label);
      return inp;
    }
    function renderTable(it) {
      let rows = state.data[it.id];
      if (!Array.isArray(rows)) rows = state.data[it.id] = [];
      if (!rows.length && editable) rows.push({});
      const table = el('table', { class: 'grid' });
      table.append(el('thead', {}, el('tr', {}, it.columns.map(c => el('th', { style: c.width ? 'width:' + c.width : null }, c.label)),
        editable ? el('th', { class: 'col-del' }) : null)));
      const tbody = el('tbody');
      const totalCell = it.total_column ? el('td', { class: 'num total' }) : null;
      const updTotal = () => { if (totalCell) totalCell.textContent = Math.round(rows.reduce((a, r) => a + num(r[it.total_column]), 0) * 10) / 10 + ' h'; };
      rows.forEach((row, idx) => {
        const tr = el('tr');
        for (const c of it.columns) tr.append(el('td', {}, cellInput(c, row, () => { unsetNothing(it); updTotal(); changed(); })));
        if (editable) tr.append(el('td', { class: 'col-del' }, el('button', { type: 'button', class: 'icon-btn', title: 'Supprimer la ligne',
          onclick: () => { rows.splice(idx, 1); changed(); renderSection(); } }, '×')));
        tbody.append(tr);
      });
      table.append(tbody);
      if (totalCell) {
        const idx = it.columns.findIndex(c => c.id === it.total_column);
        table.append(el('tfoot', {}, el('tr', {}, el('td', { colspan: idx, class: 'total-label', text: 'Total' }), totalCell,
          el('td', { colspan: it.columns.length - idx - 1 + (editable ? 1 : 0) }))));
        updTotal();
      }
      const wrap = el('div', { class: 'grid-wrap' }, table);
      if (editable) wrap.append(el('button', { type: 'button', class: 'btn small add-row', onclick: () => {
        rows.push({}); renderSection();
        const trs = document.querySelectorAll('#item-' + it.id + ' tbody tr');
        const f = trs[trs.length - 1] && trs[trs.length - 1].querySelector('input,select'); if (f) f.focus();
      } }, '+ Ajouter une ligne'));
      return wrap;
    }
    function carryItem(it) {
      const p = prevCarry[it.id];
      if (!p || !it) return;
      if (it.type === 'table') {
        const cur = filledRows(state.data[it.id]);
        const seen = new Set(cur.map(x => JSON.stringify(x)));
        p.forEach(x => { if (!seen.has(JSON.stringify(x))) cur.push(JSON.parse(JSON.stringify(x))); });
        state.data[it.id] = cur;
      } else if (it.type === 'axes') {
        if (!Object.values(state.data[it.id] || {}).includes('Majeur')) state.data[it.id] = Object.assign({}, p);
      } else if (!(state.data[it.id] || '').trim()) state.data[it.id] = p;
      unsetNothing(it);
    }

    // --- HAL
    function renderHal() {
      const pubs = r.pubs || (r.pubs = []);
      const box = el('div', { class: 'hal' });
      const head = el('div', { class: 'hal-head' });
      const idhal = store.profile.idhal;
      if (!idhal) {
        head.append(el('div', { class: 'flash flash-warn' }, 'Aucun idHal dans le profil. ',
          el('a', { href: '#/profil' }, 'Renseigner mon idHal'), ' pour importer automatiquement les publications.'));
      } else {
        const btn = el('button', { class: 'btn primary', disabled: !editable }, pubs.length ? '↻ Actualiser depuis HAL' : 'Importer mes publications depuis HAL');
        const info = el('span', { class: 'muted small' }, 'idHal ', el('code', { text: idhal }),
          ' · dépôts produits en ' + year + (r.hal_synced_at ? ' · dernier import le ' + r.hal_synced_at : ''));
        btn.onclick = async () => {
          btn.disabled = true; btn.textContent = 'Import en cours…';
          try {
            const excluded = new Set(pubs.filter(p => p.excluded).map(p => p.halid));
            const fresh = await fetchPublications(idhal, year);
            fresh.forEach(p => { if (excluded.has(p.halid)) p.excluded = 1; });
            r.pubs = fresh; r.hal_synced_at = nowStr();
            changed(); renderSection();
          } catch (e) {
            btn.disabled = false; btn.textContent = 'Réessayer';
            info.after(el('div', { class: 'flash flash-error', text: e.message }));
          }
        };
        head.append(btn, info);
      }
      box.append(head);
      const kept = pubs.filter(p => !p.excluded);
      if (pubs.length) {
        const missing = kept.filter(p => !p.in_collection);
        const counts = el('div', { class: 'kpis' });
        for (const [key, label] of CFG.CATEGORIES) {
          const n = kept.filter(p => catOf(p.doctype) === key).length;
          if (n) counts.append(el('div', { class: 'kpi' }, el('b', { text: n }), el('span', { text: label })));
        }
        counts.append(el('div', { class: 'kpi ' + (missing.length ? 'bad' : 'good') },
          el('b', { text: (kept.length - missing.length) + '/' + kept.length }), el('span', { text: 'dans la collection ' + CFG.HAL_COLLECTION })));
        box.append(counts);
        if (missing.length) box.append(el('div', { class: 'flash flash-warn', text: missing.length + ' dépôt(s) n\'apparaissent pas dans la collection ' +
          CFG.HAL_COLLECTION + ' : vérifiez que l\'affiliation au laboratoire est renseignée dans le dépôt HAL (ou contactez le référent HAL du laboratoire).' }));
        for (const [key, label] of CFG.CATEGORIES) {
          const list = pubs.filter(p => catOf(p.doctype) === key);
          if (!list.length) continue;
          box.append(el('h4', { class: 'pub-cat', text: label + ' (' + list.filter(p => !p.excluded).length + ')' }));
          box.append(el('ul', { class: 'pubs' }, list.map(renderPub)));
        }
      } else if (idhal) {
        box.append(el('p', { class: 'muted', text: 'Aucune publication importée pour ' + year + '.' }));
      }
      const q = el('div', { class: 'hal-check' }, el('p', {}, el('b', { text: 'J\'ai vérifié que toutes mes publications et communications ' + year +
        ' apparaissent dans la collection ' + CFG.HAL_COLLECTION + ' de HAL :' })));
      const radios = el('div', { class: 'segmented' });
      ['oui', 'non'].forEach(v => radios.append(el('button', { type: 'button', class: state.data.hal_check === v ? 'on' : '', disabled: !editable,
        onclick: () => { state.data.hal_check = v; changed(); renderSection(); } }, v.toUpperCase())));
      q.append(radios);
      const ta = el('textarea', { rows: 3, disabled: !editable, placeholder: 'Publications manquantes dans HAL, erreurs d\'attribution, remarques…' });
      ta.value = state.data.hal_comment || '';
      ta.oninput = () => { state.data.hal_comment = ta.value; changed(); };
      q.append(el('label', { class: 'small' }, 'Remarques (facultatif)', ta));
      box.append(q);
      return box;
    }
    function renderPub(p) {
      const li = el('li', { class: p.excluded ? 'excluded' : '' },
        el('div', { class: 'pub-title' }, p.uri ? el('a', { href: p.uri, target: '_blank', rel: 'noopener', text: p.title }) : p.title),
        el('div', { class: 'pub-meta', text: p.authors }),
        el('div', { class: 'pub-meta' }, el('span', { class: 'tag', text: CFG.DOCTYPES[p.doctype] || p.doctype }),
          p.audience ? el('span', { class: 'tag muted', text: p.audience }) : null,
          p.in_collection ? null : el('span', { class: 'tag bad', text: 'hors collection ' + CFG.HAL_COLLECTION }),
          ' ', p.venue ? el('i', { text: p.venue }) : null, p.date ? ' · ' + p.date : ''));
      if (editable) {
        const cb = el('input', { type: 'checkbox' });
        cb.checked = !!p.excluded;
        cb.onchange = () => { p.excluded = cb.checked ? 1 : 0; changed(); renderSection(); };
        li.append(el('label', { class: 'exclude small', title: 'Homonymie, dépôt mal attribué…' }, cb, ' ne me concerne pas'));
      }
      return li;
    }

    // --- soumission
    function incomplete() { return S.filter(s => { const p = sectionProgress(s, state.data); return p.done < p.total; }); }
    function finish() {
      if (!editable) { goTo(0); return; }
      const m = incomplete();
      if (m.length) {
        alert('Rubriques encore incomplètes : ' + m.map(s => s.num + '. ' + s.title).join(', ') + '.\n\nComplétez-les ou cochez « Néant cette année », puis soumettez le rapport.');
        goTo(S.indexOf(m[0]));
      } else submit();
    }
    function submit() {
      if (!Object.values(state.data.axes || {}).includes('Majeur')) { alert('Indiquez au moins un axe majeur avant de soumettre.'); goTo(0); return; }
      const m = incomplete();
      const msg = m.length ? 'Certaines rubriques sont incomplètes (' + m.map(s => s.num).join(', ') + '). Soumettre quand même ?'
        : 'Soumettre le rapport ' + year + ' ? Il passera en lecture seule (vous pourrez le rouvrir).';
      if (!confirm(msg)) return;
      r.status = 'soumis'; r.submitted_at = nowStr(); persist();
      if (confirm('Rapport soumis. Télécharger maintenant le fichier à transmettre à la direction ?')) {
        download(fileName(store), JSON.stringify(exportPayload(store), null, 1));
      }
      route();
    }

    const start = S.findIndex(s => s.id === sectionId);
    state.current = start >= 0 ? start : 0;
    renderNav(); renderSection();
  }

  // ================================================================ version imprimable
  function printReport(year, s) {
    s = s || store;
    const r = s.reports[year] || { data: {}, pubs: [] };
    const data = r.data || {}, nothing = data._nothing || [];
    const pubs = (r.pubs || []).filter(p => !p.excluded);
    const ind = computeIndicators(data, r.pubs);
    let h = '';
    for (const sec of CFG.SECTIONS) {
      h += `<h2>${esc(sec.num)}. ${esc(sec.title)}</h2>`;
      let group = null;
      for (const it of sec.items) {
        if (it.group && it.group !== group) { group = it.group; h += `<h3>${esc(group)}</h3>`; }
        h += `<h4>${it.num ? esc(it.num) + ' ' : ''}${esc(it.title)}</h4>`;
        const v = data[it.id];
        if (nothing.includes(it.id)) { h += '<p class="empty">Néant.</p>'; continue; }
        if (it.type === 'text') h += v ? `<p class="text">${esc(v)}</p>` : '<p class="empty">Non renseigné.</p>';
        else if (it.type === 'axes') h += '<table><tr><th>Axe scientifique</th><th>Majeur / Mineur</th></tr>' + CFG.AXES.map(a => `<tr><td>${esc(a)}</td><td>${esc((v || {})[a] || '')}</td></tr>`).join('') + '</table>';
        else if (it.type === 'table') {
          const rows = filledRows(v);
          if (!rows.length) { h += '<p class="empty">Non renseigné.</p>'; continue; }
          h += '<table><tr>' + it.columns.map(c => `<th>${esc(c.label)}</th>`).join('') + '</tr>' +
            rows.map(rw => '<tr>' + it.columns.map(c => `<td>${esc(rw[c.id] || '')}</td>`).join('') + '</tr>').join('') +
            (it.total_column ? `<tr class="total"><td>Total</td><td>${ind.teaching_hours} h</td><td></td></tr>` : '') + '</table>';
        } else if (it.type === 'hal') {
          h += `<p>J'ai vérifié que toutes mes publications et communications apparaissent dans la collection ${esc(CFG.HAL_COLLECTION)} de HAL : <b>${esc((data.hal_check || 'non renseigné').toUpperCase())}</b></p>`;
          if (data.hal_comment) h += `<p class="text">${esc(data.hal_comment)}</p>`;
          let any = false;
          for (const [key, label] of CFG.CATEGORIES) {
            const list = pubs.filter(p => catOf(p.doctype) === key);
            if (!list.length) continue;
            any = true;
            h += `<h4 class="cat">${esc(label)} (${list.length})</h4><ol>` + list.map(p =>
              `<li>${esc(p.authors)}. <b>${esc(p.title)}</b>. ${esc(p.citation)}${p.in_collection ? '' : ` <span class="warn">[hors collection ${esc(CFG.HAL_COLLECTION)}]</span>`}</li>`).join('') + '</ol>';
          }
          if (!any) h += '<p class="empty">Aucune publication importée depuis HAL.</p>';
        }
      }
    }
    h += `<h2>Synthèse des indicateurs ${year}</h2><table class="indic">` + CFG.INDICATORS.map(([k, l]) => `<tr><td>${esc(l)}</td><td class="num">${ind[k]}</td></tr>`).join('') + '</table>';
    const p = s.profile;
    const css = new URL('print.css', location.href).href;
    const doc = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Rapport d'activité ${year} – ${esc(p.first_name)} ${esc(p.last_name)}</title>
<link rel="stylesheet" href="${css}"></head><body>
<div class="noprint toolbar"><button onclick="window.print()">Imprimer / enregistrer en PDF</button></div>
<h1>Rapport d'activité individuel – Enseignant-chercheur</h1>
<p class="period">Pour la période du 01/01/${year} au 31/12/${year}</p>
<p class="who"><b>Prénom :</b> ${esc(p.first_name)} &nbsp;&nbsp; <b>Nom :</b> ${esc(p.last_name)}${p.status ? ` &nbsp;&nbsp; <b>Grade :</b> ${esc(p.status)}` : ''}
<span class="state">${esc(STATUS_LABELS[r.status] || '')}${r.submitted_at ? ' le ' + esc(r.submitted_at.slice(0, 10)) : ''}</span></p>${h}</body></html>`;
    const w = window.open('', '_blank');
    if (!w) { alert('Autorisez les fenêtres pop-up pour afficher la version imprimable.'); return; }
    w.document.open(); w.document.write(doc); w.document.close();
  }

  // ================================================================ vue direction (consolidation des exports)
  const consolidated = [];
  function renderConsolidation() {
    app.append(el('div', { class: 'page-head' }, el('div', {},
      el('h1', { text: 'Vue direction (consolidation)' }),
      el('p', { class: 'muted', text: 'Chargez les fichiers JSON exportés par les membres pour obtenir les indicateurs du laboratoire. Les fichiers sont lus localement, rien n\'est envoyé.' }))));
    const input = el('input', { type: 'file', accept: '.json,application/json', multiple: true, hidden: true });
    const zone = el('div', { class: 'dropzone' }, el('p', {}, 'Glissez-déposez ici les fichiers ', el('code', { text: 'rapport_….json' }), ' des membres'),
      el('button', { class: 'btn primary', onclick: () => input.click() }, 'Choisir des fichiers'), input,
      ' ', el('button', { class: 'btn', onclick: () => { addPerson(exportPayload(store), 'mes données'); route(); } }, 'Ajouter mes propres données'));
    async function addFiles(files) {
      for (const f of files) {
        try { addPerson(await readJsonFile(f), f.name); } catch (e) { alert(e.message); }
      }
      route();
    }
    input.onchange = () => addFiles([...input.files]);
    zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('over'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('over'));
    zone.addEventListener('drop', e => { e.preventDefault(); zone.classList.remove('over'); addFiles([...e.dataTransfer.files]); });
    app.append(zone);

    if (!consolidated.length) {
      app.append(el('div', { class: 'empty-state' }, 'Aucun fichier chargé. Dans l\'application en ligne définitive, cette vue est alimentée automatiquement par les rapports des membres.'));
      return;
    }
    app.append(el('div', { class: 'people-list' }, consolidated.map((c, i) => el('span', { class: 'person-chip' },
      (c.profile.last_name || '?') + ' ' + (c.profile.first_name || ''),
      el('button', { class: 'icon-btn', title: 'Retirer', onclick: () => { consolidated.splice(i, 1); route(); } }, '×')))));

    const allYears = [...new Set(consolidated.flatMap(c => Object.keys(c.reports).map(Number)))].sort();
    const axeSel = el('select', {}, el('option', { value: '' }, 'Tous les axes'), CFG.AXES.map(a => el('option', { value: a }, a)));
    const yearSel = el('select', {}, allYears.slice().reverse().map(y => el('option', { value: y }, String(y))));
    const out = el('div');
    function draw() {
      out.innerHTML = '';
      const axe = axeSel.value;
      const cols = allYears.map(y => {
        const tot = {}; let n = 0;
        CFG.INDICATORS.forEach(([k]) => { tot[k] = 0; });
        consolidated.forEach(c => {
          const r = c.reports[y];
          if (!r) return;
          if (axe && !majorAxes(r.data).includes(axe)) return;
          const ind = computeIndicators(r.data, r.pubs);
          n++;
          for (const k in tot) tot[k] += ind[k];
        });
        for (const k in tot) tot[k] = Math.round(tot[k] * 10) / 10;
        return { label: y, ind: tot, n };
      });
      out.append(el('h2', { text: 'Totaux par année' }));
      out.append(indicatorTable(cols, [['Membres comptés', cols.map(c => c.n)]]));
      out.append(el('p', { class: 'muted small', text: 'Une publication co-signée par plusieurs membres est comptée une fois par membre.' }));

      const y = Number(yearSel.value);
      const short = CFG.INDICATORS.filter(([, l]) => !l.startsWith('…'));
      const table = el('table', { class: 'data indic compact' });
      table.append(el('thead', {}, el('tr', {}, el('th', { text: 'Membre' }), el('th', { text: 'État' }), short.map(([, l]) => el('th', { class: 'num vert' }, el('span', { text: l }))))));
      const tb = el('tbody');
      const csv = [['Année', 'Nom', 'Prénom', 'Axe(s) majeur(s)', 'Axe(s) mineur(s)', 'État', 'Avancement (%)'].concat(CFG.INDICATORS.map(i => i[1]))];
      consolidated.forEach(c => {
        Object.entries(c.reports).forEach(([yy, r]) => {
          if (axe && !majorAxes(r.data).includes(axe)) return;
          const ind = computeIndicators(r.data, r.pubs);
          csv.push([yy, c.profile.last_name, c.profile.first_name, majorAxes(r.data).join(' / '), minorAxes(r.data).join(' / '),
            STATUS_LABELS[r.status] || '', completion(r.data).pct].concat(CFG.INDICATORS.map(([k]) => String(ind[k]).replace('.', ','))));
          if (Number(yy) !== y) return;
          tb.append(el('tr', {},
            el('td', { class: 'nowrap' }, el('a', { href: 'javascript:void 0', onclick: () => printReport(y, c) }, (c.profile.last_name || '') + ' ' + (c.profile.first_name || ''))),
            el('td', {}, el('span', { class: 'badge status-' + r.status, text: STATUS_LABELS[r.status] || '' }), ' ', el('span', { class: 'small muted', text: completion(r.data).pct + ' %' })),
            short.map(([k]) => el('td', { class: 'num' + (ind[k] ? '' : ' zero'), text: ind[k] }))));
        });
      });
      table.append(tb);
      out.append(el('h2', {}, 'Détail par membre – ', yearSel));
      out.append(el('p', { class: 'muted small', text: 'Cliquez sur un nom pour ouvrir sa version imprimable.' }));
      out.append(el('div', { class: 'table-wrap' }, table));
      out.append(el('button', { class: 'btn', onclick: () => {
        const text = csv.map(row => row.map(v => /[;"\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(';')).join('\n');
        download('indicateurs_' + CFG.LAB_NAME + '.csv', '﻿' + text, 'text/csv');
      } }, '⬇ Exporter les indicateurs (CSV)'));
    }
    axeSel.onchange = draw; yearSel.onchange = draw;
    app.append(el('div', { class: 'toolbar-row' }, axeSel));
    app.append(out);
    draw();
  }
  function addPerson(j, label) {
    const key = (j.profile.last_name + '|' + j.profile.first_name).toLowerCase();
    const i = consolidated.findIndex(c => (c.profile.last_name + '|' + c.profile.first_name).toLowerCase() === key);
    const entry = { profile: j.profile, reports: j.reports, source: label };
    if (i >= 0) consolidated[i] = entry; else consolidated.push(entry);
  }

  route();
})();
