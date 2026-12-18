/* Cendron family site — vanilla JS, no external scripts. */
(function () {
  'use strict';
  var ALIAS = { I0002: 'I0003' };
  var PEOPLE = [], BY = {}, EVENTS = [], SOURCES = {}, CONTENT = {}, DOCS = [], DOCS_BY = {}, lang = 'it';
  var NW = 172, NH = 50, SP = 12, GAP = 18, ROW = 104;
  var view = { k: 1, tx: 0, ty: 0 }, rootId = 'I0001', selId = null, hl = {}, highlights = [], suppressClick = false, branch = {}, popId = null;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function canon(id) { return ALIAS[id] || id; }
  function P(id) { return BY[canon(id)]; }
  function t(key) { return key.split('.').reduce(function (o, k) { return o ? o[k] : undefined; }, CONTENT[lang]) || key; }
  function birth(p) { return p && p.birth && p.birth.year ? p.birth : (p && p.birth && p.birth.date ? p.birth : null); }
  function years(p) {
    var b = p.birth && (p.birth.year || (p.birth.date || '').slice(0, 4)), d = p.death && (p.death.year || (p.death.date || '').slice(0, 4));
    if (!b && !d) return ''; return (b || '?') + ' – ' + (p.living ? '•' : (d || '?'));
  }
  function fullName(p, l) {
    if (!p) return '';
    if (!p.first || p.first === '?') return l === 'en' ? 'Unnamed infant' : 'Neonato/a sconosciuto';
    return (p.first || '') + (p.surname ? ' ' + p.surname : (l === 'en' ? ' (surname unknown)' : ' (cognome sconosciuto)'));
  }
  function shortName(p) { if (!p.first || p.first === '?') return fullName(p, lang); return (p.first + ' ' + (p.surname || '')).trim(); }
  function confClass(p) {
    if (p.living) return 'living';
    if (p.birth && p.birth.confidence === 'FAMILY') return 'family';
    var c = p.birth && p.birth.confidence;
    if (c === 'VERIFIED' || c === 'STRONGLY SUPPORTED') return 'record';
    if (c === 'POSSIBLE' || (p.flags || []).indexOf('tree only') >= 0) return 'tree';
    return 'index';
  }
  function confLabel(c) { return c ? (t('conf.' + c) || c) : ''; }
  function dateOf(e, l) { return e ? (l === 'en' ? (e.date_en || e.date) : (e.date)) || (e.year || '') : ''; }
  function relList(p) {
    var r = { fathers: [], mothers: [], spouses: [], children: [] };
    PEOPLE.forEach(function (q) {
      if (q.father === p.id) r.children.push(q.id); if (q.mother === p.id) r.children.push(q.id);
    });
    if (p.father) r.fathers.push(p.father); if (p.mother) r.mothers.push(p.mother);
    (p.spouses || []).map(canon).forEach(function (s) { if (s !== p.id && r.spouses.indexOf(s) < 0) r.spouses.push(s); });
    return r;
  }
  /* ---------- tree layout ---------- */
  function kidsOf(a, b) { var r = [], seen = {}; [a, b].forEach(function (x) { if (!x) return; relList(P(x)).children.forEach(function (c) { c = canon(c); if (c !== a && c !== b && !seen[c]) { seen[c] = 1; r.push(c); } }); }); return r; }
  function firstSpouseOf(x, exclude) { var s = relList(P(x)).spouses.filter(function (y) { return y !== exclude; }); return s[0] || null; }
  function parentCouple(x) { var p = P(x); if (p && (p.father || p.mother)) return [p.father || null, p.mother || null]; return null; }
  function coupleW(a, b) { return b ? 2 * NW + SP : NW; }
  var COMPACT_MIN = 5, COLS = 4, CHW = 104, CHH = 22, CHG = 6, PADX = 10;
  function panelSize(n) { var rows = Math.ceil(n.compact.length / COLS); return { w: COLS * CHW + (COLS - 1) * CHG + 2 * PADX, h: 26 + rows * (CHH + 4) + 6 }; }
  function toggleLabel(n) { return (branch[n.key] === 'closed' || n.compact) ? '+' : '\u2212'; }
  function layout(a, b, depth, dir) {
    var kids = [];
    if (dir > 0) kids = kidsOf(a, b).map(function (k) { return [k, firstSpouseOf(k, null)]; });
    else { [a, b].forEach(function (x) { if (x) { var pc = parentCouple(x); if (pc) kids.push(pc); } }); }
    var key = a + '|' + (b || '') + '|' + dir, kidsCount = kids.length, st = branch[key];
    var node = { a: a, b: b, depth: depth, kids: [], w: coupleW(a, b), cx: 0, sub: [], key: key, kidsCount: kidsCount, compact: null, bottom: depth * ROW + NH };
    if (st === 'closed') kids = [];
    else if (st === undefined && dir > 0 && kidsCount >= COMPACT_MIN) { node.compact = kids.map(function (k) { return k[0]; }); kids = []; }
    if (node.compact) { var ps = panelSize(node); node.w = Math.max(node.w, ps.w); node.bottom = depth * ROW + NH + 28 + ps.h; return node; }
    if (!kids.length) return node;
    node.sub = kids.map(function (k) { return layout(k[0], k[1], depth + dir, dir); });
    var total = node.sub.reduce(function (s, n) { return s + n.w; }, 0) + GAP * (node.sub.length - 1);
    node.w = Math.max(node.w, total);
    node.bottom = node.sub.reduce(function (m, n) { return Math.max(m, n.bottom); }, node.bottom);
    return node;
  }
  function place(n, left) {
    n.cx = left + n.w / 2;
    if (!n.sub.length) return;
    var x = left + (n.w - (n.sub.reduce(function (s, m) { return s + m.w; }, 0) + GAP * (n.sub.length - 1))) / 2;
    n.sub.forEach(function (m) { place(m, x); x += m.w + GAP; });
  }
  function svgEl(tag, attrs, parent) { var e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function drawNode(parent, id, x, y) {
    var p = P(id); if (!p) return;
    var g = svgEl('g', { 'class': 'node c-' + confClass(p) + (id === selId ? ' sel' : '') + (hl[id] ? ' hl' : ''), transform: 'translate(' + x + ',' + y + ')', 'data-id': id }, parent);
    svgEl('rect', { width: NW, height: NH, rx: 6 }, g);
    var nm = p.id === 'I0003' ? 'Candida Sartor' : shortName(p); if (nm.length > 24) nm = nm.slice(0, 23) + '…';
    var t1 = svgEl('text', { x: NW / 2, y: 21, 'text-anchor': 'middle', 'class': 'nm' }, g); t1.textContent = nm;
    var t2 = svgEl('text', { x: NW / 2, y: 39, 'text-anchor': 'middle', 'class': 'yr' }, g); t2.textContent = years(p) + (p.living ? '' : '');
  }
  function drawCouple(parent, n, self) {
    var y = n.depth * ROW, ya, yb;
    if (n.b) { ya = n.cx - NW - SP / 2; yb = n.cx + SP / 2; svgEl('line', { x1: ya + NW, y1: y + NH / 2, x2: yb, y2: y + NH / 2, 'class': 'edge' }, parent); }
    else ya = n.cx - NW / 2;
    if (self !== false) { drawNode(parent, n.a, ya, y); if (n.b) drawNode(parent, n.b, yb, y); if (n.b) svgEl('path', { d: 'M' + (ya + NW / 2) + ' ' + (y - 8) + 'H' + (yb + NW / 2) + 'M' + (ya + NW / 2) + ' ' + (y - 8) + 'V' + y + 'M' + (yb + NW / 2) + ' ' + (y - 8) + 'V' + y, 'class': 'edge' }, parent); }
    if (n.compact) {
      var ps = panelSize(n), px = n.cx - ps.w / 2, py = y + NH + 28;
      svgEl('path', { d: 'M' + n.cx + ' ' + (y + NH) + 'V' + py, 'class': 'edge' }, parent);
      var pg = svgEl('g', { 'class': 'panel', transform: 'translate(' + px + ',' + py + ')' }, parent);
      svgEl('rect', { width: ps.w, height: ps.h, rx: 8 }, pg);
      var pt = svgEl('text', { x: PADX, y: 17, 'class': 'pt' }, pg); pt.textContent = 'Figli (' + n.compact.length + ')';
      n.compact.forEach(function (id, i) { var c = i % COLS, r = Math.floor(i / COLS), p = P(id); var cg = svgEl('g', { 'class': 'chipn c-' + confClass(p) + (id === selId ? ' sel' : '') + (hl[id] ? ' hl' : ''), transform: 'translate(' + (PADX + c * (CHW + CHG)) + ',' + (24 + r * (CHH + 4)) + ')', 'data-id': id }, pg); svgEl('rect', { width: CHW, height: CHH, rx: 11 }, cg); var ct = svgEl('text', { x: CHW / 2, y: 15, 'text-anchor': 'middle' }, cg); var nm = (p.first && p.first !== '?') ? p.first : (lang === 'en' ? 'Infant' : 'Neonato'); if (nm.length > 15) nm = nm.slice(0, 14) + '\u2026'; ct.textContent = nm; });
      var tg = svgEl('g', { 'class': 'tgl', 'data-key': n.key, 'data-x': ps.w - 14, 'data-y': 12, transform: 'translate(' + (ps.w - 14) + ',12)' }, pg); svgEl('circle', { r: 9 }, tg); var tt = svgEl('text', { y: 4, 'text-anchor': 'middle' }, tg); tt.textContent = toggleLabel(n);
      return;
    }
    if (n.kidsCount) { var tx = n.cx, ty = n.depth < 0 ? y - 27 : y + NH + 27; var tg2 = svgEl('g', { 'class': 'tgl', transform: 'translate(' + tx + ',' + ty + ')', 'data-key': n.key, 'data-x': tx, 'data-y': ty }, parent); svgEl('circle', { r: 9 }, tg2); var tt2 = svgEl('text', { y: 4, 'text-anchor': 'middle' }, tg2); tt2.textContent = toggleLabel(n); }
    n.sub.forEach(function (m) {
      var x1 = n.cx, x2 = m.cx, y1 = n.depth < 0 ? y : y + NH, y2 = m.depth < 0 ? m.depth * ROW + NH : (m.b ? m.depth * ROW - 8 : m.depth * ROW), key = [n.a, m.a].sort().join('|');
      var my = (y1 + y2) / 2; svgEl('path', { d: 'M' + x1 + ' ' + y1 + 'V' + my + 'H' + x2 + 'V' + y2, 'class': 'edge' + (highlights.indexOf(key) >= 0 ? ' hl' : '') }, parent);
      drawCouple(parent, m);
    });
  }
  function renderTree() {
    var g = $('#tg'); while (g.firstChild) g.removeChild(g.firstChild);
    var a = rootId, b = firstSpouseOf(a, null);
    var up = layout(a, b, 0, -1), down = layout(a, b, 0, 1);
    var w = Math.max(up.w, down.w); place(up, (w - up.w) / 2); place(down, (w - down.w) / 2);
    var depthUp = 0, maxBottom = 0; (function m(n) { depthUp = Math.min(depthUp, n.depth); n.sub.forEach(m); })(up); (function m(n) { maxBottom = Math.max(maxBottom, n.bottom); n.sub.forEach(m); })(down);
    drawCouple(g, up, true); drawCouple(g, down, false);
    return { w: w, h: maxBottom - depthUp * ROW, top: depthUp * ROW };
  }
  function applyView() { $('#tg').setAttribute('transform', 'translate(' + view.tx + ',' + view.ty + ') scale(' + view.k + ')'); var sc = Math.max(1, Math.min(4, 1 / view.k)); $$('.tgl', $('#tree')).forEach(function (g) { g.setAttribute('transform', 'translate(' + g.getAttribute('data-x') + ',' + g.getAttribute('data-y') + ') scale(' + sc + ')'); }); }
  function fitTree(box) {
    var holder = $('#tree-holder'), W = holder.clientWidth, H = holder.clientHeight;
    var k = Math.min(W / (box.w + 40), H / (box.h + 40), 1.4); view.k = k; view.tx = (W - box.w * k) / 2; view.ty = -box.top * k + (H - box.h * k) / 2; applyView();
  }
  function drawTree() {
    var holder0 = $('#tree-holder'), prev = drawTree.fitted ? $('#tg .node[data-id="' + rootId + '"]') : null, keep = null;
    if (prev) { var pr = prev.getBoundingClientRect(), hr0 = holder0.getBoundingClientRect(); keep = { x: pr.left + pr.width / 2 - hr0.left, y: pr.top + pr.height / 2 - hr0.top }; }
    var box = renderTree(); if (!drawTree.fitted) { var holder = $('#tree-holder'), k = Math.max(0.8, Math.min(1.2, holder.clientWidth / 1100)); view.k = k; view.tx = holder.clientWidth / 2 - box.w / 2 * k; view.ty = holder.clientHeight * 0.42 - NH / 2 * k; applyView(); drawTree.fitted = true; } else { applyView(); if (keep) { var n2 = $('#tg .node[data-id="' + rootId + '"]'); if (n2) { var r2 = n2.getBoundingClientRect(), hr = holder0.getBoundingClientRect(); view.tx += keep.x - (r2.left + r2.width / 2 - hr.left); view.ty += keep.y - (r2.top + r2.height / 2 - hr.top); applyView(); } } } }
  function setRoot(id) { rootId = canon(id); selId = rootId; branch = {}; hidePop(); drawTree.fitted = false; drawTree(); var full = rootId === 'I0001'; $('#t-root').hidden = full; $('#tree-note').hidden = full; $('#tree-note').textContent = full ? '' : t('tree.note') + ' ' + fullName(P(rootId), lang) + '.'; }
  function centerOn(id, fy, fx) { var holder = $('#tree-holder'); var el = $('#tg .node[data-id="' + id + '"]') || $('#tg .chipn[data-id="' + id + '"]'); if (!el) return; var r = el.getBoundingClientRect(), hr = holder.getBoundingClientRect(); view.tx += (fx == null ? hr.width / 2 : fx) - (r.left + r.width / 2 - hr.left); view.ty += (fy == null ? hr.height / 2 : fy) - (r.top + r.height / 2 - hr.top); applyView(); }
  /* ---------- views ---------- */
  function show(name) { $$('.view').forEach(function (v) { v.classList.toggle('on', v.id === 'view-' + name); }); if (name !== 'tree') hidePop(); $$('#nav a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#/' + name); }); window.scrollTo(0, 0); }
  function link(id, l) { var p = P(id); return p ? '<a href="#/person/' + p.id + '">' + esc(fullName(p, l)) + '</a>' : ''; }
  function renderHome() {
    var h = t('home'); var c = '<div class="hero"><div><p class="kicker">' + esc(h.kicker) + '</p><h1>' + esc(t('title')) + '</h1><p class="lead">' + esc(h.lead) + '</p>' +
      '<h3>' + esc(h.facts_title) + '</h3><ul class="facts">' + h.facts.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>' +
      '<p><a class="btn" href="#/tree">' + esc(t('nav.tree')) + '</a> <a class="btn" href="#/stories">' + esc(t('nav.stories')) + '</a> <a class="btn" href="#/people">' + esc(t('nav.people')) + '</a></p></div>' +
      '<figure><img src="images/gravestone-cendon.jpg" alt="Lapide Cendron, Cendon di Silea" loading="lazy"><figcaption>' + esc(h.stone_caption) + '</figcaption></figure></div>' +
      '<h3>' + esc(h.legend_title) + '</h3>' + legendHtml(h.legend);
    $('#view-home').innerHTML = c;
  }
  function legendHtml(items) { return '<div class="legend">' + items.map(function (i) { return '<span class="c-' + i[0] + '">' + esc(i[1]) + '</span>'; }).join('') + '</div>'; }
  function renderPeople(q) {
    q = (q || '').toLowerCase(); var out = [];
    PEOPLE.forEach(function (p) {
      var hay = [fullName(p, lang), p.birth && p.birth.place, p.death && p.death.place, p.residence, p.occupation, years(p), p.first, p.surname].join(' ').toLowerCase();
      if (!q || hay.indexOf(q) >= 0) out.push(p);
    });
    out.sort(function (a, b) { return fullName(a, lang).localeCompare(fullName(b, lang)); });
    $('#people-count').textContent = out.length + ' ' + t('people.count');
    $('#people-list-cards').innerHTML = out.map(function (p) { return '<div class="card c-' + confClass(p) + '" data-id="' + p.id + '"><div class="nm">' + esc(fullName(p, lang)) + '</div><div class="yr">' + esc(years(p)) + (p.living ? ' · ' + t('profile.living') : '') + '</div>' + (p.birth && p.birth.place ? '<div class="pl">' + esc(p.birth.place) + '</div>' : '') + (p.occupation ? '<div class="pl">' + esc(p.occupation) + '</div>' : '') + '</div>'; }).join('') || '<p>' + esc(t('people.none')) + '</p>';
    $$('#people-list-cards .card').forEach(function (c) { c.addEventListener('click', function () { location.hash = '#/person/' + c.getAttribute('data-id'); }); });
  }
  function factLine(e, verb, l) {
    if (!e || (!e.date && !e.place)) return '';
    var d = dateOf(e, l); var approx = e.precision === 'year' && d && /^\d{4}$/.test(d) ? (l === 'en' ? 'about ' : 'circa ') : '';
    return verb + ' ' + approx + esc(d) + (e.place ? ' ' + esc(t('profile.at')) + ' ' + esc(e.place) : '') + (e.confidence ? ' <span class="chip">' + esc(confLabel(e.confidence)) + '</span>' : '');
  }
  function personHtml(p, popup) {
    var r = relList(p), l = lang, pr = t('profile'), sibs = [];
    (r.fathers.concat(r.mothers)).forEach(function (par) { relList(P(par)).children.forEach(function (c) { if (c !== p.id && sibs.indexOf(c) < 0) sibs.push(c); }); });
    var evs = EVENTS.filter(function (e) { return canon(e.person) === p.id || (e.spouse && canon(e.spouse) === p.id); });
    var bio = l === 'en' ? (p.bio_en || p.bio_it) : (p.bio_it || p.bio_en);
    var lst = function (ids) { return ids.length ? '<ul>' + ids.map(function (x) { return '<li>' + link(x, l) + '</li>'; }).join('') + '</ul>' : '<p class="hint">—</p>'; };
    var src = (p.sources || []).map(function (sid) { var s = SOURCES[sid]; return s ? '<li>' + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>' : esc(s.title)) + (s.institution ? '<div class="where">' + esc(t('sources.where')) + ': ' + esc(s.institution) + '</div>' : '') + (s.url ? '<div class="where">' + esc(s.url) + '</div>' : '') + (s.notes ? '<details><summary>' + esc(t('sources.how')) + '</summary><div>' + esc(s.notes) + '</div></details>' : '') + '</li>' : ''; }).join('');
    var docThumb = function (id) { var d = DOCS_BY[id]; if (!d) return ''; return d.file ? '<a class="doc-th" href="' + d.file + '" data-doc="' + id + '"><img src="' + d.file + '" alt="' + esc(d.alt) + '" loading="lazy"></a>' : '<a class="doc-txt" href="#/docs">' + esc(d.title) + ' ›</a>'; };
    var personDocs = DOCS.filter(function (d) { return (d.persons || []).indexOf(p.id) >= 0; });
    var evtSrc = function (e) { var l = (e.sources || []).map(function (sid) { var s = SOURCES[sid]; return s ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>' + (s.institution ? ' <span class="chip">' + esc(s.institution) + '</span>' : '') : sid; }); return l.length ? '<div class="where">' + esc(t('profile.event_sources')) + ': ' + l.join('; ') + '</div>' : ''; };
    var rels = '<div class="rels"><div><h3>' + esc(pr.parents) + '</h3>' + lst(r.fathers.concat(r.mothers)) + '</div><div><h3>' + esc(pr.spouses) + '</h3>' + lst(r.spouses) + '</div><div><h3>' + esc(pr.children) + '</h3>' + lst(r.children) + '</div>' + (sibs.length ? '<div><h3>' + esc(pr.siblings) + '</h3>' + lst(sibs) + '</div>' : '') + '</div>';
    var facts = '<ul class="facts">' + (p.birth_text ? '<li>' + esc(p.birth_text) + '</li>' : '') + '<li>' + factLine(p.birth, (p.sex === 'F' ? pr.born_f : pr.born), l) + '</li>' + (p.death ? '<li>' + factLine(p.death, (p.sex === 'F' ? pr.died_f : pr.died), l) + '</li>' : '') + ((p.variants || []).length ? '<li><em>' + p.variants.map(esc).join(', ') + '</em></li>' : '') + '</ul>';
    return '<p class="lead"><span class="pk c-' + confClass(p) + '">' + esc(confLabel(p.birth && p.birth.confidence)) + '</span>' + (p.living ? ' <span class="chip">' + esc(pr.living) + '</span>' : '') + '</p>' +
      '<h' + (popup ? 2 : 1) + '>' + esc(fullName(p, l)) + '</h' + (popup ? 2 : 1) + '><p class="lead">' + esc(years(p)) + (p.occupation ? ' · ' + esc(p.occupation) : '') + (p.residence ? ' · ' + esc(p.residence) : '') + '</p>' +
      facts +
      (bio ? '<p>' + esc(bio) + '</p>' : (p.flags.indexOf('tree only') >= 0 ? '<p class="hint">' + esc(pr.tree_only) + '</p>' : '<p class="hint">' + esc(pr.no_bio) + '</p>')) + rels +
      '<h3>' + esc(pr.events) + '</h3>' + (evs.length ? evs.map(function (e) { var sp = e.spouse ? P(e.spouse) : null; return '<div class="ev"><strong>' + esc(e.type.replace('-', ' ')) + '</strong> · ' + esc(dateOf(e, l)) + (e.place ? ', ' + esc(e.place) : '') + (sp ? ' — ' + link(sp.id, l) : '') + ' <span class="chip">' + esc(confLabel(e.confidence)) + '</span>' + (e.transcription ? '<details><summary>' + esc(pr.transcription) + '</summary><pre>' + esc(e.transcription) + '</pre>' + (e.translation ? '<pre>' + esc(e.translation) + '</pre>' : '') + '</details>' : '') + evtSrc(e) + docThumb(e.doc) + (e.note ? '<div class="hint">' + esc(e.note) + '</div>' : '') + '</div>'; }).join('') : '<p class="hint">—</p>') +
      (personDocs.length && !(evs.length && evs.every(function (e) { return e.doc; })) ? '<h3>' + esc(t('docs.card_docs')) + '</h3><div class="doc-row">' + personDocs.map(function (d) { return docThumb(d.id); }).join('') + '</div>' : '') +
      '<h3>' + esc(pr.sources) + ' <span class="chip">' + (p.sources || []).length + '</span></h3>' + (src ? '<ul>' + src + '</ul>' : '<p class="hint">—</p>') +
      (p.notes ? '<h3>' + esc(pr.notes) + '</h3><p>' + esc(p.notes) + '</p>' : '');
  }
  function renderPerson(id) {
    var p = P(id), v = $('#view-person'); selId = p ? p.id : null;
    v.innerHTML = p ? '<p><a href="#/tree">&#8592; ' + esc(t('nav.tree')) + '</a> · <a href="#/people">' + esc(t('nav.people')) + '</a></p>' + personHtml(p, false) + '<p><button class="btn" id="p-tree">' + esc(t('tree.centre')) + '</button></p>' : '<p>' + esc(t('people.none')) + '</p>';
    if (p) $('#p-tree').addEventListener('click', function () { setRoot(p.id); location.hash = '#/tree'; });
  }
  function hidePop() { popId = null; var pop = $('#pop'); var was = !pop.hidden; pop.hidden = true; $('#tree-area').classList.remove('has-pop'); if (was && $('#view-tree').classList.contains('on')) drawTree(); }
  function openPop(id, keep) {
    var p = P(id); if (!p) return; var pop = $('#pop'); selId = id; popId = id;
    pop.innerHTML = '<div class="pop-bar"><a class="btn" href="#/person/' + p.id + '">' + esc(t('pop.full')) + '</a><button class="btn" id="p-tree">' + esc(t('tree.centre')) + '</button><button class="pop-x" aria-label="' + esc(t('pop.close')) + '">&times;</button></div>' + personHtml(p, true);
    pop.hidden = false; $('#tree-area').classList.add('has-pop');
    $('#p-tree').addEventListener('click', function () { hidePop(); setRoot(p.id); });
    pop.querySelector('.pop-x').addEventListener('click', function () { hidePop(); selId = null; drawTree(); });
    pop.onclick = function (ev) { var a = ev.target.closest('a[href^="#/person/"]'); if (a && !a.classList.contains('btn')) { ev.preventDefault(); openPop(a.getAttribute('href').slice(9)); } };
    if (!keep) { drawTree(); var holder = $('#tree-holder'); centerOn(id, window.innerWidth < 761 ? holder.clientHeight * 0.22 : holder.clientHeight * 0.5); }
  }
  function renderStories() { $('#stories').innerHTML = t('stories').sections.map(function (s) { return '<div class="story"><h3>' + esc(s.t) + '</h3><p>' + esc(lang === 'en' ? s.en : s.it) + '</p></div>'; }).join(''); }
  function renderSources() {
    var st = t('sources.state'), groups = {};
    Object.keys(SOURCES).sort().forEach(function (k) { var s = SOURCES[k]; (groups[s.state] = groups[s.state] || []).push(s); });
    $('#sources').innerHTML = ['record verified', 'searched', 'accessed', 'discovered'].map(function (g) { return groups[g] ? '<h3>' + esc(st[g] || g) + ' <span class="chip">' + groups[g].length + '</span></h3>' + groups[g].map(function (s) { return '<div class="src"><strong>' + esc(s.title) + '</strong><br><span class="st">' + esc(s.institution || '') + (s.type ? ' · ' + esc(s.type) : '') + (s.rank ? ' · affidabilità ' + s.rank : '') + (s.accessed ? ' · ' + esc(t('sources.accessed')) + ' ' + esc(s.accessed) : '') + (s.free === 'login' ? ' · ' + esc(t('sources.login')) : '') + '</span>' + (s.url ? '<div class="where"><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.url) + '</a></div>' : '') + (s.notes ? '<details><summary>' + esc(t('sources.how')) + '</summary><div>' + esc(s.notes) + '</div></details>' : '') + '</div>'; }).join('') : ''; }).join('');
  }
  function renderDocs() {
    var c = t('docs');
    $('#docs').innerHTML = DOCS.map(function (d) { return '<article class="doc' + (d.file ? '' : ' noimg') + '">' + (d.file ? '<a class="doc-img" href="' + d.file + '" data-doc="' + d.id + '"><img src="' + d.file + '" alt="' + esc(d.alt) + '" loading="lazy"></a>' : '') +
      '<div class="doc-body"><h3>' + esc(d.title) + '</h3><p class="lead">' + esc(d.subtitle) + '</p>' +
      '<p class="where"><strong>' + esc(c.cite) + ':</strong> ' + esc(d.cite) + '</p>' +
      (d.transcription ? '<details open><summary>' + esc(c.transcription) + '</summary><pre>' + esc(d.transcription) + '</pre></details>' : '') +
      '<h4>' + esc(d.where_title || c.where) + '</h4><ol class="steps">' + (d.where || []).map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ol>' +
      (d.link ? '<p><a class="btn" href="' + esc(d.link) + '" target="_blank" rel="noopener">' + esc(d.link_text || c.open) + '</a></p>' : '') +
      '<p class="where">' + esc(c.persons) + ': ' + (d.persons || []).map(function (id) { return link(id, lang); }).join(', ') + (d.sources && d.sources.length ? ' · ' + esc(c.sources) + ': ' + d.sources.map(function (sid) { return SOURCES[sid] ? '<a href="#/sources">' + esc(SOURCES[sid].title) + '</a>' : sid; }).join('; ') : '') + '</p>' +
      (d.shot ? '<details><summary>' + esc(c.shot) + '</summary><img class="shot" src="' + d.shot + '" alt="' + esc(c.shot) + '" loading="lazy"></details>' : '') +
      '</div></article>'; }).join('');
  }
  function openLightbox(id) { var d = DOCS_BY[id]; if (!d) return; $('#lb-img').src = d.file; $('#lb-img').alt = d.alt; $('#lb-cap').textContent = d.title + ' — ' + d.subtitle; $('#lightbox').hidden = false; }
  function renderTimeline() {
    var items = [], l = lang;
    PEOPLE.forEach(function (p) { [['birth', p.sex === 'F' ? t('profile.born_f') : t('profile.born')], ['death', p.sex === 'F' ? t('profile.died_f') : t('profile.died')]].forEach(function (kv) { var e = p[kv[0]]; if (e && (e.year || e.date)) items.push({ y: parseInt(e.year || e.date.slice(0, 4), 10), txt: kv[1] + ': ' + link(p.id, l) + (e.place ? ', ' + esc(e.place) : ''), c: confClass(p) }); }); });
    EVENTS.filter(function (e) { return e.type.indexOf('birth') < 0 && e.type.indexOf('death') < 0; }).forEach(function (e) { var p = P(e.person); var sp = e.spouse ? P(e.spouse) : null; if (p && (e.year || e.date)) items.push({ y: parseInt(e.year || e.date.slice(0, 4), 10), txt: esc(e.type.replace('-', ' ')) + ': ' + link(p.id, l) + (sp ? ' & ' + link(sp.id, l) : '') + (e.place ? ', ' + esc(e.place) : ''), c: 'ev' }); });
    items.sort(function (a, b) { return a.y - b.y; });
    var html = '', last = null; items.forEach(function (i) { if (i.y !== last) { html += '<div class="tl-year"><h3>' + i.y + '</h3></div>'; last = i.y; } html += '<div class="tl-item">' + i.txt + '</div>'; });
    $('#timeline').innerHTML = html;
  }
  function bfs(a, b) {
    a = canon(a); b = canon(b); if (a === b) return [a];
    var prev = {}, q = [a], seen = {}; seen[a] = 1;
    while (q.length) { var x = q.shift(); if (x === b) break; var p = P(x), nbs = [];
      if (p.father) nbs.push(p.father); if (p.mother) nbs.push(p.mother); relList(p).children.forEach(function (c) { nbs.push(c); }); relList(p).spouses.forEach(function (c) { nbs.push(c); });
      nbs.forEach(function (n) { n = canon(n); if (!seen[n]) { seen[n] = 1; prev[n] = x; q.push(n); } }); }
    if (!seen[b]) return null; var path = [b]; while (path[0] !== a) path.unshift(prev[path[0]]); return path;
  }
  function renderPath() {
    var a = $('#path-a').value, b = $('#path-b').value; if (!a || !b) return;
    var out = $('#path-result'); if (a === b) { out.innerHTML = '<p>' + esc(t('path.same')) + '</p>'; return; }
    var path = bfs(a, b); if (!path) { out.innerHTML = '<p>' + esc(t('path.none')) + '</p>'; return; }
    var lines = [], rel; highlights = [];
    for (var i = 0; i < path.length - 1; i++) { var x = path[i], y = path[i + 1], p = P(x); highlights.push([x, y].sort().join('|'));
      if (p.father === y || p.mother === y) rel = p.sex === 'F' ? t('path.daughter_of') : t('path.son_of'); else if (relList(p).children.indexOf(y) >= 0) rel = p.sex === 'F' ? t('path.mother_of') : t('path.father_of'); else rel = t('path.spouse_of');
      lines.push('<div class="path-step">' + link(x, lang) + ' &rarr; <em>' + esc(rel) + '</em> &rarr; ' + link(y, lang) + '</div>'); }
    out.innerHTML = '<h3>' + esc(t('path.result')) + ' <span class="chip">' + (path.length - 1) + ' ' + esc(t('path.steps')) + '</span></h3>' + lines.join('') + '<p><button class="btn" id="path-show">' + esc(t('nav.tree')) + '</button></p>';
    $('#path-show').addEventListener('click', function () { hl = {}; path.forEach(function (id) { hl[id] = 1; }); setRoot(path[0]); path.forEach(function (id) { var p = P(id); if (p && p.father) branch[p.father + '|' + (relList(p.father).spouses[0] || '') + '|1'] = 'tree'; }); drawTree(); location.hash = '#/tree'; });
  }
  /* ---------- shell ---------- */
  function applyLang() {
    document.documentElement.lang = 'it';
    $$('[data-i]').forEach(function (el) { var v = t(el.getAttribute('data-i')); if (v) el.textContent = v; });
    $$('[data-ph]').forEach(function (el) { el.placeholder = t(el.getAttribute('data-ph')); });
    var nav = $('#nav'); nav.innerHTML = ['home', 'tree', 'people', 'stories', 'timeline', 'sources', 'docs', 'path'].map(function (k) { return '<a href="#/' + k + '">' + esc(t('nav.' + k)) + '</a>'; }).join('');
    $('#footer').textContent = t('footer'); $('#tree-focus').placeholder = t('tree.focus');
    $('#legend').innerHTML = legendHtml(t('home').legend);
    renderHome(); renderStories(); renderSources(); renderDocs(); renderTimeline(); fillSelects(); renderPeople($('#people-q').value); drawTree(); if (popId && !$('#pop').hidden) openPop(popId, true);
  }
  function fillSelects() {
    var opts = PEOPLE.slice().sort(function (a, b) { return fullName(a, lang).localeCompare(fullName(b, lang)); }).map(function (p) { return '<option value="' + p.id + '">' + esc(fullName(p, lang)) + ' (' + esc(years(p)) + ')</option>'; }).join('');
    $('#path-a').innerHTML = opts; $('#path-b').innerHTML = opts; $('#path-b').value = 'I0063';
    $('#people-list').innerHTML = PEOPLE.map(function (p) { return '<option value="' + esc(fullName(p, lang)) + '">'; }).join('');
  }
  function route() {
    var h = (location.hash || '#/home').replace(/^#\/?/, ''), parts = h.split('/'), name = parts[0] || 'home';
    if (name === 'person') { show('person'); renderPerson(parts[1]); } else { show(name); if (name === 'tree') { drawTree.fitted = false; drawTree(); } if (name === 'path' && $('#path-result').innerHTML) renderPath(); }
    $$('#nav a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#/' + name); });
  }
  function initTreeControls() {
    var holder = $('#tree-holder'), ptrs = {}, start = null;
    holder.addEventListener('wheel', function (e) { if (e.target.closest && e.target.closest('#pop')) return; e.preventDefault(); var r = holder.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, f = e.deltaY < 0 ? 1.15 : 0.87, k = Math.min(3, Math.max(0.2, view.k * f)); f = k / view.k; view.tx = mx - (mx - view.tx) * f; view.ty = my - (my - view.ty) * f; view.k = k; applyView(); }, { passive: false });
    holder.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('#pop')) return; suppressClick = false; try { holder.setPointerCapture(e.pointerId); } catch (err) { /* pointer not active */ } ptrs[e.pointerId] = { x: e.clientX, y: e.clientY }; var a = Object.keys(ptrs); if (a.length === 1) start = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty, moved: false }; else if (a.length === 2) { start.pinch = pdist(); start.k = view.k; start.mid = pmid(); start.tx = view.tx; start.ty = view.ty; } });
    function pdist() { var a = Object.keys(ptrs).map(function (k) { return ptrs[k]; }); return Math.max(1, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y)); }
    function pmid() { var r = holder.getBoundingClientRect(), a = Object.keys(ptrs).map(function (k) { return ptrs[k]; }); return { x: (a[0].x + a[1].x) / 2 - r.left, y: (a[0].y + a[1].y) / 2 - r.top }; }
    holder.addEventListener('pointermove', function (e) { if (!ptrs[e.pointerId]) return; ptrs[e.pointerId] = { x: e.clientX, y: e.clientY }; if (!start) return; if (Object.keys(ptrs).length >= 2 && start.pinch) { var k = Math.min(3, Math.max(0.08, start.k * pdist() / start.pinch)), m = pmid(); view.k = k; view.tx = m.x - (start.mid.x - start.tx) * k / start.k; view.ty = m.y - (start.mid.y - start.ty) * k / start.k; start.moved = true; applyView(); return; } var dx = e.clientX - start.x, dy = e.clientY - start.y; if (!start.moved && Math.hypot(dx, dy) < 5) return; start.moved = true; holder.classList.add('drag'); view.tx = start.tx + dx; view.ty = start.ty + dy; applyView(); });
    function up(e) { if (!ptrs[e.pointerId]) return; var was = start && start.moved; delete ptrs[e.pointerId]; var a = Object.keys(ptrs); if (a.length === 1) { start = { x: ptrs[a[0]].x, y: ptrs[a[0]].y, tx: view.tx, ty: view.ty, moved: false }; } else if (!a.length) { start = null; holder.classList.remove('drag'); } if (!was) { var el = document.elementFromPoint(e.clientX, e.clientY); var ch = el && el.closest ? el.closest('.chipn') : null, tg = el && el.closest ? el.closest('.tgl') : null, g = el && el.closest ? el.closest('.node') : null; if (ch) openPop(ch.getAttribute('data-id')); else if (tg) { var k = tg.getAttribute('data-key'), st = branch[k]; if (st === undefined) branch[k] = 'tree'; else if (st === 'tree') branch[k] = 'closed'; else delete branch[k]; drawTree(); } else if (g) openPop(g.getAttribute('data-id')); } }
    holder.addEventListener('pointerup', up); holder.addEventListener('pointercancel', up);
    $('#t-fit').addEventListener('click', function () { fitTree(renderTree()); });
    $('#t-root').addEventListener('click', function () { setRoot('I0001'); }); $('#t-in').addEventListener('click', zoom(1.25)); $('#t-out').addEventListener('click', zoom(0.8));
    function zoom(f) { return function () { var h = $('#tree-holder'); view.tx = h.clientWidth / 2 - (h.clientWidth / 2 - view.tx) * f; view.ty = h.clientHeight / 2 - (h.clientHeight / 2 - view.ty) * f; view.k = Math.min(3, Math.max(0.2, view.k * f)); applyView(); }; }
    $('#tree-focus').addEventListener('change', function () { var q = this.value.toLowerCase(); var p = PEOPLE.find(function (p) { return fullName(p, lang).toLowerCase() === q; }); if (p) { selId = p.id; drawTree(); if (!$('#tg [data-id="' + p.id + '"]')) setRoot(p.id); else centerOn(p.id); this.value = ''; } });
    window.addEventListener('resize', function () { if ($('#view-tree').classList.contains('on')) fitTree(renderTree()); });
  }
  Promise.all(['people', 'events', 'sources', 'content', 'documents'].map(function (n) { return fetch('data/' + n + '.json').then(function (r) { return r.json(); }); })).then(function (d) {
    PEOPLE = d[0].filter(function (p) { return p.id !== 'I0002'; }); BY = {}; PEOPLE.forEach(function (p) { BY[p.id] = p; });
    PEOPLE.forEach(function (p) { if (p.father) p.father = canon(p.father); if (p.mother) p.mother = canon(p.mother); });
    EVENTS = d[1]; d[2].forEach(function (s) { SOURCES[s.id] = s; }); CONTENT = d[3]; DOCS = d[4]; DOCS.forEach(function (x) { DOCS_BY[x.id] = x; });
    $('#people-q').addEventListener('input', function () { renderPeople(this.value); });
    $('#path-go').addEventListener('click', renderPath);
    document.addEventListener('click', function (ev) { var a = ev.target.closest('[data-doc]'); if (a) { ev.preventDefault(); openLightbox(a.getAttribute('data-doc')); } });
    $('#lb-x').addEventListener('click', function () { $('#lightbox').hidden = true; }); $('#lightbox').addEventListener('click', function (e) { if (e.target === this) this.hidden = true; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') $('#lightbox').hidden = true; });
    initTreeControls(); applyLang(); window.addEventListener('hashchange', route); route();
  }).catch(function (e) { console.error(e); document.body.innerHTML = '<p class="wrap">Errore nel caricamento dei dati: ' + esc(e) + '</p>'; });
})();
