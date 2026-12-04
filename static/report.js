/* Formulaire du rapport d'activité : rendu par rubrique, enregistrement automatique, import HAL. */
(function () {
  'use strict';
  const R = window.REPORT;
  const CSRF = document.querySelector('meta[name=csrf-token]').content;
  const state = { data: R.data || {}, pubs: R.pubs || [], current: 0, saveTimer: null, dirty: false };
  if (!Array.isArray(state.data._nothing)) state.data._nothing = [];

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
  async function post(url, body) {
    const r = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF },
      body: JSON.stringify(body || {}),
    });
    let j = {};
    try { j = await r.json(); } catch (e) { /* page d'erreur */ }
    if (!r.ok || j.error) throw new Error(j.error || ('Erreur ' + r.status));
    return j;
  }

  // ---------------------------------------------------------------- complétude
  const rowFilled = row => Object.values(row || {}).some(v => String(v ?? '').trim() !== '');
  function itemFilled(it) {
    if (state.data._nothing.includes(it.id)) return true;
    const v = state.data[it.id];
    switch (it.type) {
      case 'text': return !!(v || '').trim();
      case 'table': return (v || []).some(rowFilled);
      case 'axes': return Object.values(v || {}).includes('Majeur');
      case 'hal': return ['oui', 'non'].includes(state.data.hal_check);
    }
    return false;
  }
  function sectionProgress(s) {
    const items = s.items.filter(i => !i.optional);
    return { done: items.filter(itemFilled).length, total: items.length };
  }

  // ---------------------------------------------------------------- enregistrement
  const saveState = $('#save-state');
  function setSave(text, cls) { saveState.textContent = text; saveState.className = 'save-state ' + (cls || ''); }
  function changed() {
    if (!R.editable) return;
    state.dirty = true;
    setSave('Modifications non enregistrées…', 'pending');
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(save, 900);
    renderNav();
  }
  async function save() {
    clearTimeout(state.saveTimer);
    if (!state.dirty) return;
    state.dirty = false;
    setSave('Enregistrement…', 'pending');
    try {
      const j = await post(R.urls.save, { data: state.data });
      setSave('Enregistré à ' + j.saved_at.slice(11), 'ok');
    } catch (e) {
      state.dirty = true;
      setSave('Échec de l\'enregistrement : ' + e.message, 'error');
    }
  }
  window.addEventListener('beforeunload', e => {
    if (state.dirty) { save(); e.preventDefault(); e.returnValue = ''; }
  });
  if (R.editable) setSave('Enregistrement automatique', 'muted');

  // ---------------------------------------------------------------- navigation
  function renderNav() {
    const nav = $('#report-nav');
    nav.innerHTML = '';
    let gd = 0, gt = 0;
    R.sections.forEach((s, i) => {
      const p = sectionProgress(s);
      gd += p.done; gt += p.total;
      const complete = p.total > 0 && p.done === p.total;
      nav.append(el('button', {
        class: 'nav-item' + (i === state.current ? ' active' : '') + (complete ? ' complete' : ''),
        onclick: () => goTo(i),
      },
        el('span', { class: 'nav-num', text: complete ? '✓' : s.num }),
        el('span', { class: 'nav-title', text: s.title }),
        el('span', { class: 'nav-count', text: p.total ? p.done + '/' + p.total : 'facultatif' }),
      ));
    });
    const pct = gt ? Math.round(100 * gd / gt) : 0;
    nav.prepend(el('div', { class: 'nav-progress' },
      el('div', { class: 'nav-progress-label' }, el('span', { text: 'Avancement' }), el('b', { text: pct + ' %' })),
      el('div', { class: 'progress' }, el('span', { style: 'width:' + pct + '%' }))));
  }
  function goTo(i) {
    state.current = Math.max(0, Math.min(R.sections.length - 1, i));
    renderNav();
    renderSection();
    history.replaceState(null, '', '#' + R.sections[state.current].id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  $('#prev-section').onclick = () => goTo(state.current - 1);
  $('#next-section').onclick = () => goTo(state.current + 1);

  // ---------------------------------------------------------------- rendu des items
  function renderSection() {
    const s = R.sections[state.current];
    const host = $('#section-host');
    host.innerHTML = '';
    host.append(el('h2', { class: 'section-title' }, el('span', { class: 'snum', text: s.num }), s.title));
    let group = null;
    for (const it of s.items) {
      if (it.group && it.group !== group) {
        group = it.group;
        host.append(el('h3', { class: 'group-title', text: group }));
      }
      host.append(renderItem(it));
    }
    $('#prev-section').disabled = state.current === 0;
    const last = state.current === R.sections.length - 1;
    $('#next-section').textContent = last ? 'Terminer' : 'Rubrique suivante →';
    $('#next-section').onclick = last ? finish : () => goTo(state.current + 1);
  }

  function renderItem(it) {
    const nothing = state.data._nothing.includes(it.id);
    const card = el('div', { class: 'item' + (nothing ? ' is-nothing' : ''), id: 'item-' + it.id });
    const head = el('div', { class: 'item-head' },
      el('div', {},
        el('h4', {}, it.num ? el('span', { class: 'inum', text: it.num }) : null, it.title,
          it.extra ? el('span', { class: 'tag', text: 'Ajout proposé', title: 'Rubrique absente du modèle papier' }) : null,
          it.optional ? el('span', { class: 'tag muted', text: 'Facultatif' }) : null),
        it.help ? el('p', { class: 'help', text: it.help }) : null));
    const tools = el('div', { class: 'item-tools' });
    if (R.editable && R.prevCarry[it.id] && !nothing) {
      tools.append(el('button', {
        class: 'btn small', title: 'Ajouter les éléments déclarés en ' + R.prevYear,
        onclick: () => { carryItem(it); renderSection(); changed(); },
      }, '↻ Reprendre ' + R.prevYear));
    }
    if (it.type !== 'hal' && it.type !== 'axes' && !it.optional) {
      const cb = el('input', { type: 'checkbox', disabled: !R.editable });
      cb.checked = nothing;
      cb.onchange = () => {
        const list = state.data._nothing.filter(x => x !== it.id);
        if (cb.checked) list.push(it.id);
        state.data._nothing = list;
        changed(); renderSection();
      };
      tools.append(el('label', { class: 'nothing' }, cb, ' Néant cette année'));
    }
    head.append(tools);
    card.append(head);
    if (nothing) return card;
    const body = el('div', { class: 'item-body' });
    if (it.type === 'text') body.append(renderText(it));
    else if (it.type === 'table') body.append(renderTable(it));
    else if (it.type === 'axes') body.append(renderAxes(it));
    else if (it.type === 'hal') body.append(renderHal(it));
    card.append(body);
    return card;
  }

  function unsetNothing(it) {
    if (state.data._nothing.includes(it.id)) state.data._nothing = state.data._nothing.filter(x => x !== it.id);
  }

  function renderText(it) {
    const ta = el('textarea', { rows: it.max_chars ? 8 : 6, disabled: !R.editable, maxlength: it.max_chars });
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
    for (const axe of R.axes) {
      const group = el('div', { class: 'axe' }, el('span', { class: 'axe-name', text: axe }));
      const seg = el('div', { class: 'segmented' });
      for (const opt of ['—'].concat(it.options)) {
        const v = opt === '—' ? '' : opt;
        const b = el('button', {
          type: 'button', class: (val[axe] || '') === v ? 'on' : '', disabled: !R.editable,
          onclick: () => { val[axe] = v; state.data[it.id] = val; changed(); renderSection(); },
        }, opt);
        seg.append(b);
      }
      group.append(seg);
      wrap.append(group);
    }
    if (!Object.values(val).includes('Majeur')) wrap.append(el('p', { class: 'warn small', text: 'Indiquez au moins un axe majeur.' }));
    return wrap;
  }

  function cellInput(col, row, onChange) {
    let inp;
    if (col.type === 'select') {
      inp = el('select', { disabled: !R.editable }, el('option', { value: '' }, ''),
        col.options.map(o => el('option', { value: o }, o)));
      if (row[col.id] && !col.options.includes(row[col.id])) inp.append(el('option', { value: row[col.id] }, row[col.id]));
    } else {
      inp = el('input', {
        type: col.type === 'number' ? 'number' : col.type === 'date' ? 'date' : 'text',
        step: col.type === 'number' ? 'any' : null, placeholder: col.placeholder || '', disabled: !R.editable,
      });
    }
    inp.value = row[col.id] ?? '';
    inp.addEventListener(col.type === 'select' ? 'change' : 'input', () => { row[col.id] = inp.value; onChange(); });
    inp.setAttribute('aria-label', col.label);
    return inp;
  }

  function renderTable(it) {
    let rows = state.data[it.id];
    if (!Array.isArray(rows)) rows = state.data[it.id] = [];
    if (!rows.length && R.editable) rows.push({});
    const wrap = el('div', { class: 'grid-wrap' });
    const table = el('table', { class: 'grid' });
    table.append(el('thead', {}, el('tr', {},
      it.columns.map(c => el('th', { style: c.width ? 'width:' + c.width : null }, c.label)),
      R.editable ? el('th', { class: 'col-del' }) : null)));
    const tbody = el('tbody');
    const totalCell = it.total_column ? el('td', { class: 'num total' }) : null;
    const updTotal = () => {
      if (!totalCell) return;
      const t = rows.reduce((a, r) => a + (parseFloat(String(r[it.total_column] || '').replace(',', '.')) || 0), 0);
      totalCell.textContent = (Math.round(t * 10) / 10) + ' h';
    };
    rows.forEach((row, idx) => {
      const tr = el('tr');
      for (const c of it.columns) tr.append(el('td', {}, cellInput(c, row, () => { unsetNothing(it); updTotal(); changed(); })));
      if (R.editable) tr.append(el('td', { class: 'col-del' }, el('button', {
        type: 'button', class: 'icon-btn', title: 'Supprimer la ligne',
        onclick: () => { rows.splice(idx, 1); changed(); renderSection(); },
      }, '×')));
      tbody.append(tr);
    });
    table.append(tbody);
    if (totalCell) {
      const idx = it.columns.findIndex(c => c.id === it.total_column);
      table.append(el('tfoot', {}, el('tr', {},
        el('td', { colspan: idx, class: 'total-label', text: 'Total' }), totalCell,
        el('td', { colspan: it.columns.length - idx - 1 + (R.editable ? 1 : 0) }))));
      updTotal();
    }
    wrap.append(table);
    if (R.editable) {
      wrap.append(el('button', {
        type: 'button', class: 'btn small add-row',
        onclick: () => { rows.push({}); renderSection(); const last = document.querySelectorAll('#item-' + it.id + ' tbody tr'); const f = last[last.length - 1]?.querySelector('input,select'); f && f.focus(); },
      }, '+ Ajouter une ligne'));
    }
    return wrap;
  }

  // ---------------------------------------------------------------- reprise de l'année précédente
  function carryItem(it) {
    const prev = R.prevCarry[it.id];
    if (!prev) return;
    if (it.type === 'table') {
      const cur = (state.data[it.id] || []).filter(rowFilled);
      const key = r => JSON.stringify(r);
      const seen = new Set(cur.map(key));
      prev.forEach(r => { if (!seen.has(key(r))) cur.push(JSON.parse(JSON.stringify(r))); });
      state.data[it.id] = cur;
    } else if (it.type === 'axes') {
      if (!Object.values(state.data[it.id] || {}).includes('Majeur')) state.data[it.id] = { ...prev };
    } else if (!(state.data[it.id] || '').trim()) {
      state.data[it.id] = prev;
    }
    unsetNothing(it);
  }
  const banner = $('#carry-banner');
  const carryIds = Object.keys(R.prevCarry || {});
  const dismissKey = 'carry-dismissed-' + R.urls.save;
  const anyFilledCarry = carryIds.some(id => { const it = findItem(id); return it && itemFilled(it); });
  if (R.editable && carryIds.length && !anyFilledCarry && !localStorage.getItem(dismissKey)) banner.hidden = false;
  $('#carry-all').onclick = () => {
    carryIds.forEach(id => { const it = findItem(id); if (it) carryItem(it); });
    banner.hidden = true; changed(); renderSection();
  };
  $('#carry-dismiss').onclick = () => { localStorage.setItem(dismissKey, '1'); banner.hidden = true; };
  function findItem(id) { for (const s of R.sections) for (const i of s.items) if (i.id === id) return i; return null; }

  // ---------------------------------------------------------------- HAL
  function renderHal() {
    const box = el('div', { class: 'hal' });
    const head = el('div', { class: 'hal-head' });
    if (!R.idhal) {
      head.append(el('div', { class: 'flash flash-warn' }, 'Aucun idHal dans le profil. ',
        el('a', { href: R.urls.profile }, 'Renseigner mon idHal'), ' pour importer automatiquement les publications.'));
    } else {
      const btn = el('button', { class: 'btn primary', disabled: !R.editable }, state.pubs.length ? '↻ Actualiser depuis HAL' : 'Importer mes publications depuis HAL');
      const info = el('span', { class: 'muted small' }, 'idHal ', el('code', { text: R.idhal }),
        ' · dépôts produits en ' + R.year + (R.halSyncedAt ? ' · dernier import le ' + R.halSyncedAt : ''));
      btn.onclick = async () => {
        btn.disabled = true; btn.textContent = 'Import en cours…';
        try {
          const j = await post(R.urls.hal);
          state.pubs = j.pubs; R.halSyncedAt = j.synced_at;
          renderSection();
        } catch (e) {
          btn.disabled = false; btn.textContent = 'Réessayer';
          info.after(el('div', { class: 'flash flash-error', text: e.message }));
        }
      };
      head.append(btn, info);
    }
    box.append(head);

    const kept = state.pubs.filter(p => !p.excluded);
    if (state.pubs.length) {
      const missing = kept.filter(p => !p.in_collection);
      const counts = el('div', { class: 'kpis' });
      for (const [key, label] of R.categories) {
        const n = kept.filter(p => catOf(p.doctype) === key).length;
        if (n) counts.append(el('div', { class: 'kpi' }, el('b', { text: n }), el('span', { text: label })));
      }
      counts.append(el('div', { class: 'kpi ' + (missing.length ? 'bad' : 'good') },
        el('b', { text: (kept.length - missing.length) + '/' + kept.length }), el('span', { text: 'dans la collection ' + R.collection })));
      box.append(counts);
      if (missing.length) box.append(el('div', { class: 'flash flash-warn' },
        missing.length + ' dépôt(s) n\'apparaissent pas dans la collection ' + R.collection +
        ' : vérifiez que l\'affiliation au laboratoire est renseignée dans le dépôt HAL (ou contactez le référent HAL du laboratoire).'));

      for (const [key, label] of R.categories) {
        const list = state.pubs.filter(p => catOf(p.doctype) === key);
        if (!list.length) continue;
        box.append(el('h4', { class: 'pub-cat', text: label + ' (' + list.filter(p => !p.excluded).length + ')' }));
        const ul = el('ul', { class: 'pubs' });
        list.forEach(p => ul.append(renderPub(p)));
        box.append(ul);
      }
    } else if (R.idhal) {
      box.append(el('p', { class: 'muted', text: 'Aucune publication importée pour ' + R.year + '.' }));
    }

    // Vérification demandée par le modèle
    const q = el('div', { class: 'hal-check' },
      el('p', {}, el('b', { text: 'J\'ai vérifié que toutes mes publications et communications ' + R.year + ' apparaissent dans la collection ' + R.collection + ' de HAL :' })));
    const radios = el('div', { class: 'segmented' });
    for (const v of ['oui', 'non']) {
      radios.append(el('button', {
        type: 'button', class: state.data.hal_check === v ? 'on' : '', disabled: !R.editable,
        onclick: () => { state.data.hal_check = v; changed(); renderSection(); },
      }, v.toUpperCase()));
    }
    q.append(radios);
    const ta = el('textarea', { rows: 3, disabled: !R.editable, placeholder: 'Publications manquantes dans HAL, erreurs d\'attribution, remarques…' });
    ta.value = state.data.hal_comment || '';
    ta.oninput = () => { state.data.hal_comment = ta.value; changed(); };
    q.append(el('label', { class: 'small' }, 'Remarques (facultatif)', ta));
    box.append(q);
    return box;
  }
  function catOf(dt) {
    const map = { ART: 'articles', COMM: 'comms', PROCEEDINGS: 'comms', POSTER: 'comms', PRESCONF: 'comms',
      OUV: 'books', COUV: 'books', DOUV: 'books', ISSUE: 'books', THESE: 'theses', HDR: 'theses' };
    return map[dt] || 'others';
  }
  function renderPub(p) {
    const li = el('li', { class: p.excluded ? 'excluded' : '' });
    li.append(el('div', { class: 'pub-title' },
      p.uri ? el('a', { href: p.uri, target: '_blank', rel: 'noopener', text: p.title }) : p.title));
    li.append(el('div', { class: 'pub-meta' }, p.authors));
    li.append(el('div', { class: 'pub-meta' },
      el('span', { class: 'tag', text: R.doctypes[p.doctype] || p.doctype }),
      p.audience ? el('span', { class: 'tag muted', text: p.audience }) : null,
      p.in_collection ? null : el('span', { class: 'tag bad', text: 'hors collection ' + R.collection }),
      ' ', p.venue ? el('i', { text: p.venue }) : null, p.date ? ' · ' + p.date : ''));
    if (R.editable) {
      const cb = el('input', { type: 'checkbox' });
      cb.checked = !!p.excluded;
      cb.onchange = async () => {
        try { await post(R.urls.pub + p.id, { excluded: cb.checked }); p.excluded = cb.checked ? 1 : 0; renderSection(); }
        catch (e) { cb.checked = !cb.checked; alert(e.message); }
      };
      li.append(el('label', { class: 'exclude small', title: 'Homonymie, dépôt mal attribué…' }, cb, ' ne me concerne pas'));
    }
    return li;
  }

  // ---------------------------------------------------------------- soumission
  function finish() {
    const missing = R.sections.filter(s => { const p = sectionProgress(s); return p.done < p.total; });
    if (!R.editable || R.status !== 'brouillon') { goTo(0); return; }
    if (missing.length) {
      alert('Rubriques encore incomplètes : ' + missing.map(s => s.num + '. ' + s.title).join(', ') +
        '.\n\nComplétez-les ou cochez « Néant cette année », puis soumettez le rapport.');
      goTo(R.sections.indexOf(missing[0]));
    } else {
      $('[data-action=soumettre]')?.click();
    }
  }
  document.querySelectorAll('[data-action]').forEach(b => b.addEventListener('click', async () => {
    const action = b.dataset.action;
    if (action === 'soumettre') {
      const incomplete = R.sections.filter(s => { const p = sectionProgress(s); return p.done < p.total; });
      const msg = incomplete.length
        ? 'Certaines rubriques sont incomplètes (' + incomplete.map(s => s.num).join(', ') + '). Soumettre quand même ?'
        : 'Soumettre le rapport ' + R.year + ' ? Il ne sera plus modifiable, sauf si vous le rouvrez pendant la campagne.';
      if (!confirm(msg)) return;
    }
    await save();
    try { await post(R.urls.status, { action }); location.reload(); }
    catch (e) { alert(e.message); }
  }));

  // ---------------------------------------------------------------- démarrage
  const hash = location.hash.slice(1);
  const start = R.sections.findIndex(s => s.id === hash);
  state.current = start >= 0 ? start : 0;
  renderNav();
  renderSection();
})();
