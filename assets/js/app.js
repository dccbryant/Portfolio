/* David Bryant portfolio.
   The site is drawn from the content block in index.html (built from content/projects.json).
   Copy edits ("tweaks") are stored as overrides, keyed by element, and layered on top:
     content/overrides.json (in the repo)  <  hosted store (when the page has one)  <  this browser
*/
(function () {
  'use strict';

  var C = JSON.parse(document.getElementById('content').textContent);
  var SITE = C.site, ALL = C.projects, PROJECTS = ALL.slice(), DIMS = C.dims || {}, SVG = C.svg || {};
  var LS_KEY = 'dbp:overrides:v1', LS_GH = 'dbp:github:v1';
  var app = document.getElementById('app');
  var framed = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();

  var base = {};      // overrides that came from the repo file or the hosted store
  var overrides = {}; // what is on screen now (base + local edits)
  var savedJSON = '{}';
  var editing = false;
  var hosted = null;  // hosted document store, when the page is served with one

  /* ---------- helpers ---------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function val(key, fallback) { return Object.prototype.hasOwnProperty.call(overrides, key) ? overrides[key] : fallback; }
  // Widow control: keep the last two words of a block together.
  function bind(s) {
    var t = esc(s), i = t.lastIndexOf(' ');
    if (i < 0) return t;
    var last = t.slice(i + 1), prev = t.slice(t.lastIndexOf(' ', i - 1) + 1, i);
    if (last.length + prev.length > 22) return t;
    return t.slice(0, i) + '&nbsp;' + last;
  }
  function ed(tag, cls, key, fallback) {
    return '<' + tag + (cls ? ' class="' + cls + '"' : '') + ' data-edit="' + key + '" data-orig="' + esc(fallback) + '">' + bind(val(key, fallback)) + '</' + tag + '>';
  }
  function img(name, alt, eager) {
    var d = DIMS[name] || {};
    return '<img src="assets/img/' + name + '.jpg" alt="' + esc(alt) + '"' + (d.w ? ' width="' + d.w + '" height="' + d.h + '"' : '') + (eager ? '' : ' loading="lazy"') + ' decoding="async">';
  }
  function cap(s) { var a = String(s).split(' / '); return '<figcaption class="v-cap"><span>' + esc(a[0]) + '</span>' + (a[1] ? '<span>' + esc(a.slice(1).join(' / ')) + '</span>' : '') + '</figcaption>'; }
  function plain(el) { return (el.innerText || el.textContent || '').replace(/\u00a0/g, ' ').replace(/\s*\n+\s*/g, ' ').replace(/\s{2,}/g, ' ').trim(); }
  // The order of the work can be changed in edit mode; it is kept as one override, 'site.order'.
  function applyOrder() {
    var want = String(overrides['site.order'] || '').split(',').filter(Boolean), out = [];
    want.forEach(function (s) { for (var i = 0; i < ALL.length; i++) if (ALL[i].slug === s && out.indexOf(ALL[i]) < 0) out.push(ALL[i]); });
    ALL.forEach(function (p) { if (out.indexOf(p) < 0) out.push(p); });
    PROJECTS = out;
  }
  function moveProject(slug, by) {
    var order = PROJECTS.map(function (p) { return p.slug; }), i = order.indexOf(slug), k = i + by;
    if (i < 0 || k < 0 || k >= order.length) return;
    order.splice(k, 0, order.splice(i, 1)[0]);
    var same = order.join(',') === ALL.map(function (p) { return p.slug; }).join(',');
    if (same && !Object.prototype.hasOwnProperty.call(base, 'site.order')) delete overrides['site.order']; else overrides['site.order'] = order.join(',');
    applyOrder(); stateMsg = ''; render(true);
    var t = app.querySelector('a.tile[href="#' + slug + '"]');
    if (t && t.scrollIntoView) t.scrollIntoView({ block: 'center' });
  }
  function bySlug(slug) { for (var i = 0; i < PROJECTS.length; i++) if (PROJECTS[i].slug === slug) return i; return -1; }

  /* ---------- views ---------- */
  function head(current) {
    return '<header class="wrap site-head"><a class="wordmark" href="#work">' + esc(SITE.name) + '</a>' +
      '<nav class="site-nav"><a href="#work"' + (current === 'work' ? ' aria-current="page"' : '') + '>Work</a>' +
      (SITE.bio ? '<a href="#bio"' + (current === 'bio' ? ' aria-current="page"' : '') + '>' + esc(SITE.bio.label || 'Bio') + '</a>' : '') + '</nav></header>';
  }
  function foot() {
    return '<footer class="wrap site-foot"><span>' + esc(SITE.footer) + '</span>' + ((SITE.edit_link || framed) ? '<button type="button" data-act="edit">Edit copy and order</button>' : '<span></span>') + '</footer>';
  }

  function viewIndex() {
    var h = head('work');
    h += '<section class="wrap intro">' + ed('h1', '', 'site.intro', SITE.intro);
    (SITE.intro_lines || []).forEach(function (line, i) { h += ed('p', 'intro-line', 'site.intro_line.' + i, line); });
    h += '</section>';
    h += '<div class="wrap"><div class="tiles-label label">' + esc(SITE.work_label) + '</div><section class="tiles">';
    PROJECTS.forEach(function (p, i) {
      h += '<a class="tile" href="#' + p.slug + '">';
      h += p.hero
        ? '<div class="tile-img' + (p.plate ? ' plate' : '') + '">' + img(p.hero, p.tile, i < 3) + '</div>'
        : '<div class="tile-img empty"><span class="label">' + esc(p.tile_note || '') + '</span></div>';
      h += '<div class="tile-cap">' + ed('span', 'tile-title', p.slug + '.tile', p.tile) + ed('span', 'tile-meta', p.slug + '.meta', p.meta) +
        ((p.fact || editing) ? ed('span', 'tile-fact', p.slug + '.fact', p.fact || '') : '') + '</div>';
      if (editing) h += '<div class="tile-move" data-slug="' + p.slug + '"><button type="button" data-move="-1"' + (i === 0 ? ' disabled' : '') + '>Move earlier</button><button type="button" data-move="1"' + (i === PROJECTS.length - 1 ? ' disabled' : '') + '>Move later</button><span>' + (i + 1) + ' of ' + PROJECTS.length + '</span></div>';
      h += '</a>';
    });
    h += '</section></div>' + foot();
    return h;
  }

  function viewBio() {
    var b = SITE.bio, h = head('bio') + '<article class="project bio">';
    h += '<header class="wrap p-head"><p class="label">' + esc(b.label || 'Bio') + '</p>' + ed('h1', '', 'site.bio.title', b.title) + '</header>';
    h += '<div class="wrap bio-body' + (b.photo ? ' has-photo' : '') + '">';
    if (b.photo) h += '<figure class="bio-photo">' + img(b.photo, b.title, true) + '</figure>';
    h += '<div class="bio-text">';
    b.paragraphs.forEach(function (t, i) { h += ed('p', 'bio-p', 'site.bio.p.' + i, t); });
    if (b.facts && b.facts.length) {
      h += '<div class="bio-facts"><div class="label">' + esc(b.facts_label || 'In brief') + '</div><ul>';
      b.facts.forEach(function (f, i) { h += '<li>' + ed('span', 'aw-n', 'site.bio.f.' + i + '.name', f.name) + ed('span', 'aw-d', 'site.bio.f.' + i + '.detail', f.detail) + '</li>'; });
      h += '</ul></div>';
    }
    if (b.recognition && (b.recognition.note || (b.recognition.items || []).length)) {
      var rc = b.recognition, items = rc.items || [];
      h += '<div class="bio-facts bio-rec"><div class="label">' + esc(rc.label || 'Recognition') + '</div>' + (rc.note ? ed('p', 'rec-note', 'site.bio.rec_note', rc.note) : '');
      if (items.length) {
        h += '<ul>';
        items.forEach(function (f, i) { h += '<li>' + ed('span', 'aw-n', 'site.bio.r.' + i + '.name', f.name) + ed('span', 'aw-d', 'site.bio.r.' + i + '.detail', f.detail) + '</li>'; });
        h += '</ul>';
      }
      h += '</div>';
    }
    h += '</div></div>';
    h += '<nav class="wrap p-next"><a href="#work"><span class="label">Next</span><span class="next-title">' + esc(SITE.work_label) + '</span></a></nav>';
    return h + foot() + '</article>';
  }

  function viewProject(idx) {
    var p = PROJECTS[idx], next = PROJECTS[(idx + 1) % PROJECTS.length];
    var h = head('') + '<article class="project">';
    h += '<header class="wrap p-head">' + ed('p', 'label', p.slug + '.meta', p.meta) + ed('h1', '', p.slug + '.title', p.title) + '</header>';
    var n = 0, first = true;
    p.blocks.forEach(function (b) {
      var key = p.slug + '.' + b.id;
      if (b.type === 'text') {
        h += '<section class="wrap copy">' + ed('p', '', key, b.text) + '</section>';
      } else if (b.type === 'image') {
        n++;
        if (b.size === 'pan') {
          var d = DIMS[b.src] || { w: 1, h: 3 };
          h += '<figure class="figure pan"><div class="pan-win" style="--dur:' + Math.max(18, Math.round(d.h / d.w * 9)) + 's">' + img(b.src, p.tile + ', full page', false) +
            '</div><figcaption class="v-cap"><span>The full page, top to bottom</span><span>Hover to pause</span></figcaption></figure>';
        } else {
          h += '<figure class="figure' + (b.size === 'narrow' ? ' narrow' : '') + '">' + img(b.src, p.tile + ', image ' + n, first) + '</figure>';
        }
        first = false;
      } else if (b.type === 'row') {
        h += '<figure class="figure row n' + b.images.length + (b.plate ? ' plate' : '') + '">';
        b.images.forEach(function (src) { n++; h += '<div>' + img(src, p.tile + ', image ' + n, false) + '</div>'; });
        h += (b.caption ? cap(b.caption) : '') + '</figure>';
        first = false;
      } else if (b.type === 'cycle') {
        // one window, several views of the same thing: cross-fades through them, numerals step by hand
        h += '<figure class="figure cycle" data-labels="' + esc(JSON.stringify(b.frames.map(function (f, k) { return b.figs[k] + ' / ' + b.labels[k]; }))) + '"><div class="cy-win">';
        b.frames.forEach(function (src, k) { n++; h += img(src, p.tile + ', ' + b.labels[k].toLowerCase() + ' view', k === 0).replace('<img ', '<img ' + (k === 0 ? 'class="on" ' : '')); });
        h += '</div><figcaption class="v-cap"><span class="cy-label">' + esc(b.figs[0] + ' / ' + b.labels[0]) + '</span><span class="cy-steps">';
        b.frames.forEach(function (src, k) { h += '<button type="button" data-step="' + k + '"' + (k === 0 ? ' class="on"' : '') + ' aria-label="' + esc(b.labels[k]) + ' view">' + (k + 1) + '</button>'; });
        h += '</span></figcaption></figure>';
        first = false;
      } else if (b.type === 'parcels') {
        h += '<figure class="figure parcels"><div class="pc-win">' + (SVG.parcels || '') + '</div>' + (b.caption ? cap(b.caption) : '') + '</figure>';
      } else if (b.type === 'awards') {
        h += '<section class="wrap awards"><div class="label">' + esc(b.label || 'Awards') + '</div><ul>';
        b.items.forEach(function (a, j) {
          h += '<li>' + ed('span', 'aw-n', key + '.' + j + '.name', a.name) + ed('span', 'aw-d', key + '.' + j + '.detail', a.detail) + '</li>';
        });
        h += '</ul></section>';
      } else if (b.type === 'video') {
        var url = b.provider === 'vimeo' ? 'https://vimeo.com/' + b.vid : 'https://www.youtube.com/watch?v=' + b.vid;
        h += '<figure class="figure"><a class="video" href="' + url + '" target="_blank" rel="noopener" data-provider="' + b.provider + '" data-vid="' + esc(b.vid) + '" aria-label="Play film: ' + esc(b.title) + '">' +
          img(b.poster, b.title, first) + '<span class="play"></span></a>' +
          '<figcaption class="v-cap"><span>Film / ' + esc(b.title) + '</span><a href="' + url + '" target="_blank" rel="noopener">' + (b.provider === 'vimeo' ? 'Vimeo' : 'YouTube') + '</a></figcaption></figure>';
        first = false;
      } else if (b.type === 'stats') {
        h += '<section class="wrap stats">';
        b.items.forEach(function (s, j) {
          h += '<div class="stat">' + ed('div', 'stat-v', key + '.' + j + '.value', s.value) + ed('div', 'stat-l', key + '.' + j + '.label', s.label) + '</div>';
        });
        h += '</section>';
      }
    });
    h += '<nav class="wrap p-next"><a href="#' + next.slug + '"><span class="label">Next</span><span class="next-title">' + bind(val(next.slug + '.title', next.title)) + '</span></a>' +
      '<a class="label p-all" href="#work">All work</a></nav>';
    h += foot() + '</article>';
    return h;
  }

  function route() { return (location.hash || '').replace(/^#/, ''); }
  function render(keepScroll) {
    var r = route(), idx = bySlug(r);
    if (r === 'edit') { editing = true; document.body.classList.add('editing'); location.replace('#work'); return; }
    stopMotion();
    var bio = r === 'bio' && SITE.bio;
    app.innerHTML = idx >= 0 ? viewProject(idx) : bio ? viewBio() : viewIndex();
    startMotion();
    document.title = idx >= 0 ? val(PROJECTS[idx].slug + '.title', PROJECTS[idx].title) + ' / ' + SITE.name : bio ? (SITE.bio.label || 'Bio') + ' / ' + SITE.name : SITE.name;
    if (!keepScroll) window.scrollTo(0, 0);
    if (editing) armEditing();
  }

  /* ---------- moving figures: cycling views and the parcel lattice ---------- */
  var timers = [];
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function stopMotion() { timers.forEach(clearInterval); timers = []; }
  function showStep(fig, k) {
    var imgs = fig.querySelectorAll('.cy-win img'), btns = fig.querySelectorAll('.cy-steps button');
    k = (k + imgs.length) % imgs.length; fig._k = k;
    for (var i = 0; i < imgs.length; i++) { imgs[i].classList.toggle('on', i === k); btns[i].classList.toggle('on', i === k); }
    fig.querySelector('.cy-label').textContent = JSON.parse(fig.dataset.labels)[k];
  }
  function drawParcels(svg, shift) {
    var pats = JSON.parse(svg.dataset.patterns);
    for (var l = 0; l < 4; l++) {
      var on = {};
      pats[(l + shift) % pats.length].forEach(function (parcel) {
        var s = {}; parcel.forEach(function (q) { s[q[0] + '-' + q[1]] = 1; on[q[0] + '-' + q[1]] = 1; });
        parcel.forEach(function (q) {
          if (s[(q[0] + 1) + '-' + q[1]]) on[q[0] + '-' + q[1] + '-' + (q[0] + 1) + '-' + q[1]] = 1;
          if (s[q[0] + '-' + (q[1] + 1)]) on[q[0] + '-' + q[1] + '-' + q[0] + '-' + (q[1] + 1)] = 1;
        });
      });
      var els = svg.querySelectorAll('[data-l="' + l + '"]');
      for (var i = 0; i < els.length; i++) els[i].classList.toggle('on', !!on[els[i].getAttribute('data-k')]);
    }
  }
  function startMotion() {
    Array.prototype.forEach.call(app.querySelectorAll('.figure.cycle'), function (fig) {
      fig._k = 0; fig._hold = false;
      fig.addEventListener('mouseenter', function () { fig._hold = true; });
      fig.addEventListener('mouseleave', function () { fig._hold = false; });
      if (!still) timers.push(setInterval(function () { if (!fig._hold && !fig._picked) showStep(fig, fig._k + 1); }, 2600));
    });
    Array.prototype.forEach.call(app.querySelectorAll('.parcels-svg'), function (svg) {
      var shift = 0;
      if (!still) timers.push(setInterval(function () { shift++; drawParcels(svg, shift); }, 2400));
    });
  }

  /* ---------- films ---------- */
  app.addEventListener('click', function (e) {
    var act = e.target.closest('[data-act="edit"]');
    if (act) { setEditing(true); return; }
    var mv = e.target.closest('.tile-move');
    if (mv) { e.preventDefault(); var mb = e.target.closest('button[data-move]'); if (mb && !mb.disabled) moveProject(mv.dataset.slug, +mb.dataset.move); return; }
    var step = e.target.closest('.cy-steps button');
    if (step) { var cf = step.closest('.figure.cycle'); cf._picked = true; showStep(cf, +step.dataset.step); return; }
    if (editing && e.target.closest('[data-edit]')) { e.preventDefault(); return; }
    var v = e.target.closest('a.video');
    if (!v || framed) return; // inside a preview frame the link opens the film in a new tab
    e.preventDefault();
    var src = v.dataset.provider === 'vimeo'
      ? 'https://player.vimeo.com/video/' + v.dataset.vid + '?autoplay=1&title=0&byline=0&portrait=0'
      : 'https://www.youtube-nocookie.com/embed/' + v.dataset.vid + '?autoplay=1&rel=0';
    var f = document.createElement('iframe');
    f.src = src; f.allow = 'autoplay; fullscreen; picture-in-picture'; f.allowFullscreen = true; f.title = v.getAttribute('aria-label') || 'Film';
    var box = document.createElement('div'); box.className = 'video'; box.appendChild(f);
    v.replaceWith(box);
  });

  /* ---------- storage ---------- */
  function readLocal() { try { return JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (e) { return null; } }
  function writeLocal(obj) { try { localStorage.setItem(LS_KEY, JSON.stringify(obj)); return true; } catch (e) { return false; } }
  function ghConf() { try { return JSON.parse(localStorage.getItem(LS_GH) || 'null'); } catch (e) { return null; } }
  function dirty() { return JSON.stringify(overrides) !== savedJSON; }
  function clean(obj) { var o = {}; Object.keys(obj || {}).sort().forEach(function (k) { if (typeof obj[k] === 'string') o[k] = obj[k]; }); return o; }

  function adopt(remote) { // remote overrides arrived: keep any local edits on top
    if (editing && dirty()) { base = clean(remote); return; }
    var local = readLocal();
    base = clean(remote);
    // Edits already saved to a shared store give way to that store, except just after a save (a host can lag).
    var stale = local && local.synced && (Date.now() - (local.at || 0) > 10 * 60 * 1000);
    overrides = clean(Object.assign({}, base, local && local.overrides && !stale ? local.overrides : {}));
    savedJSON = JSON.stringify(overrides);
    applyOrder();
    if (!document.activeElement || !document.activeElement.closest || !document.activeElement.closest('[data-edit]')) render(true);
  }

  function loadRemote() {
    fetch('content/overrides.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (j) { if (j && Object.keys(j).length) adopt(Object.assign({}, j, base)); })
      .catch(function () {});
    if (window.claude && typeof window.claude.use === 'function') {
      window.claude.use('db').then(function (db) {
        if (!db) return;
        hosted = db;
        return db.doc('portfolio/overrides').get().then(function (snap) {
          if (snap && snap.exists) {
            var d = snap.data() || {}, j = {};
            try { j = JSON.parse(d.json || '{}'); } catch (e) {}
            adopt(Object.assign({}, base, j));
          }
          paintBar();
        });
      }).catch(function () {});
    }
  }

  // What Export hands over: the overrides, with the order spelled out so the file reads on its own.
  function exportText() {
    var o = clean(overrides);
    return JSON.stringify({ portfolio_edits: 1, exported: new Date().toISOString(), order: PROJECTS.map(function (p) { return p.slug; }), overrides: o }, null, 2);
  }
  function b64(str) { return btoa(unescape(encodeURIComponent(str))); }
  function saveGitHub(obj) {
    var g = ghConf();
    if (!g || !g.token || !g.repo) return Promise.resolve('skipped');
    var api = 'https://api.github.com/repos/' + g.repo + '/contents/content/overrides.json';
    var hdr = { 'Authorization': 'Bearer ' + g.token, 'Accept': 'application/vnd.github+json' };
    var q = g.branch ? '?ref=' + encodeURIComponent(g.branch) : '';
    return fetch(api + q, { headers: hdr }).then(function (r) { return r.status === 404 ? {} : r.json(); }).then(function (cur) {
      var body = { message: 'Update portfolio copy', content: b64(JSON.stringify(obj, null, 2) + '\n') };
      if (cur && cur.sha) body.sha = cur.sha;
      if (g.branch) body.branch = g.branch;
      return fetch(api, { method: 'PUT', headers: hdr, body: JSON.stringify(body) });
    }).then(function (r) { if (!r.ok) throw new Error('GitHub answered ' + r.status); return 'ok'; });
  }

  function save() {
    var obj = clean(overrides), notes = [];
    var okLocal = writeLocal({ overrides: obj, at: Date.now(), synced: false });
    notes.push(okLocal ? 'this browser' : null);
    var jobs = [];
    if (hosted) {
      jobs.push(hosted.doc('portfolio/overrides').set({ json: JSON.stringify(obj), updated: new Date().toISOString() })
        .then(function () { notes.push('the hosted page'); }).catch(function () { notes.push(null); }));
    }
    jobs.push(saveGitHub(obj).then(function (r) { if (r === 'ok') notes.push('GitHub'); }).catch(function (e) { notes.push('!GitHub: ' + e.message); }));
    setState('Saving');
    return Promise.all(jobs).then(function () {
      savedJSON = JSON.stringify(overrides);
      if (notes.indexOf('the hosted page') >= 0 || notes.indexOf('GitHub') >= 0) writeLocal({ overrides: obj, at: Date.now(), synced: true });
      var good = notes.filter(function (n) { return n && n[0] !== '!'; }), bad = notes.filter(function (n) { return n && n[0] === '!'; });
      setState(good.length ? 'Saved to ' + good.join(', ') + (bad.length ? '. Not saved to ' + bad.map(function (b) { return b.slice(1); }).join(', ') : '') : 'Could not save. Use Export to keep a copy', true);
      markChanged();
    });
  }

  /* ---------- edit mode ---------- */
  var bar = document.createElement('div');
  bar.className = 'editbar';
  bar.innerHTML = '<span class="state"></span><button type="button" data-b="save" class="primary">Save</button><button type="button" data-b="export">Export</button><button type="button" data-b="github">GitHub</button><button type="button" data-b="revert">Revert page</button><button type="button" data-b="done">Done</button>';
  document.body.appendChild(bar);
  var sheet = document.createElement('div');
  sheet.className = 'sheet';
  document.body.appendChild(sheet);
  var stateMsg = '';
  function setState(msg) { stateMsg = msg; paintBar(); }
  function paintBar() {
    var s = bar.querySelector('.state');
    s.innerHTML = '<b>Editing.</b> ' + esc(stateMsg || (dirty() ? 'Unsaved changes' : 'Click outlined text to change it. Reorder the work on the Work page'));
    bar.querySelector('[data-b="save"]').disabled = !dirty();
  }
  function markChanged() {
    app.querySelectorAll('[data-edit]').forEach(function (el) {
      el.classList.toggle('changed', Object.prototype.hasOwnProperty.call(overrides, el.dataset.edit));
    });
  }
  function armEditing() {
    app.querySelectorAll('[data-edit]').forEach(function (el) {
      el.setAttribute('contenteditable', 'true'); el.setAttribute('spellcheck', 'true');
    });
    markChanged(); paintBar();
  }
  function setEditing(on) {
    editing = on;
    document.body.classList.toggle('editing', on);
    if (on) { stateMsg = ''; render(true); window.scrollTo(0, 0); }
    else { render(true); }
  }
  app.addEventListener('input', function (e) {
    var el = e.target.closest && e.target.closest('[data-edit]');
    if (!el || !editing) return;
    var key = el.dataset.edit, t = plain(el);
    if (t === el.dataset.orig && !Object.prototype.hasOwnProperty.call(base, key)) delete overrides[key]; else overrides[key] = t;
    el.classList.toggle('changed', Object.prototype.hasOwnProperty.call(overrides, key));
    stateMsg = ''; paintBar();
  });
  app.addEventListener('keydown', function (e) {
    if (editing && e.key === 'Enter' && e.target.closest && e.target.closest('[data-edit]')) { e.preventDefault(); e.target.blur(); }
  });
  app.addEventListener('paste', function (e) {
    if (!editing || !(e.target.closest && e.target.closest('[data-edit]'))) return;
    e.preventDefault();
    var t = (e.clipboardData || window.clipboardData).getData('text').replace(/\s+/g, ' ');
    document.execCommand('insertText', false, t);
  });

  function openSheet(html) { sheet.innerHTML = '<div class="sheet-in">' + html + '</div>'; sheet.classList.add('open'); }
  function closeSheet() { sheet.classList.remove('open'); sheet.innerHTML = ''; }
  sheet.addEventListener('click', function (e) {
    if (e.target === sheet || e.target.closest('[data-s="close"]')) { closeSheet(); return; }
    if (e.target.closest('[data-s="download"]')) {
      var txt = sheet.querySelector('textarea').value, note = sheet.querySelector('.msg'), fname = 'portfolio-edits.json';
      var viaLink = function () {
        var url = URL.createObjectURL(new Blob([txt], { type: 'application/json' })), a = document.createElement('a');
        a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        note.textContent = 'Saved as ' + fname + '. If it did not appear, use Copy.';
      };
      var file = null;
      try { file = new File([txt], fname, { type: 'application/json' }); } catch (err) {}
      var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      if (touch && file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'Portfolio edits' }).then(function () { note.textContent = 'Shared ' + fname + '.'; })
          .catch(function (err) { if (!err || err.name !== 'AbortError') viaLink(); });
      } else viaLink();
    }
    if (e.target.closest('[data-s="copy"]')) {
      var ta = sheet.querySelector('textarea'), msg = sheet.querySelector('.msg');
      (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(ta.value) : Promise.reject())
        .then(function () { msg.textContent = 'Copied.'; })
        .catch(function () { ta.focus(); ta.select(); msg.textContent = 'Select all and copy.'; });
    }
    if (e.target.closest('[data-s="ghsave"]')) {
      var repo = sheet.querySelector('#gh-repo').value.trim(), branch = sheet.querySelector('#gh-branch').value.trim(), token = sheet.querySelector('#gh-token').value.trim();
      var prev = ghConf() || {};
      try { localStorage.setItem(LS_GH, JSON.stringify({ repo: repo, branch: branch, token: token || prev.token || '' })); } catch (err) {}
      closeSheet(); setState('GitHub details stored in this browser');
    }
    if (e.target.closest('[data-s="ghclear"]')) { try { localStorage.removeItem(LS_GH); } catch (err) {} closeSheet(); setState('GitHub details removed'); }
  });
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var act = b.dataset.b;
    if (act === 'save') save();
    if (act === 'done') { if (dirty()) save().then(function () { setEditing(false); }); else setEditing(false); }
    if (act === 'revert') {
      var r = route(), slug = bySlug(r) >= 0 ? r : 'site', onBio = r === 'bio';
      Object.keys(overrides).forEach(function (k) {
        var isBio = k.indexOf('site.bio.') === 0;
        if (slug === 'site' ? (k.indexOf('site.') === 0 && isBio === onBio) : k.indexOf(slug + '.') === 0) delete overrides[k];
      });
      applyOrder();
      render(true); setState(onBio ? 'Bio back to its original copy. Save to keep that' : slug === 'site' ? 'Original copy and order restored. Save to keep that' : 'Page back to its original copy. Save to keep that');
    }
    if (act === 'export') {
      openSheet('<h2>Export your changes</h2><p>Your copy edits and the order of the work, in one file. Download it and send it in the chat. If nothing downloads, use Copy and paste the text instead.</p>' +
        '<textarea readonly>' + esc(exportText()) + '</textarea><div class="msg"></div>' +
        '<div class="row"><button type="button" class="primary" data-s="download">Download file</button><button type="button" data-s="copy">Copy</button><button type="button" data-s="close">Close</button></div>');
    }
    if (act === 'github') {
      var g = ghConf() || {};
      openSheet('<h2>Save to GitHub</h2><p>Optional. With a fine-grained token that has Contents read and write on one repository, Save also commits your edits to <b>content/overrides.json</b>. The token stays in this browser. It does not work inside a Claude preview, which blocks outside connections.</p>' +
        '<label for="gh-repo">Repository</label><input id="gh-repo" placeholder="dccbryant/portfolio" value="' + esc(g.repo || 'dccbryant/portfolio') + '" autocomplete="off">' +
        '<label for="gh-branch">Branch</label><input id="gh-branch" placeholder="main" value="' + esc(g.branch || 'main') + '" autocomplete="off">' +
        '<label for="gh-token">Token' + (g.token ? ' (one is stored; leave empty to keep it)' : '') + '</label><input id="gh-token" type="password" autocomplete="off">' +
        '<div class="row"><button type="button" class="primary" data-s="ghsave">Store</button><button type="button" data-s="ghclear">Remove</button><button type="button" data-s="close">Close</button></div>');
    }
  });
  window.addEventListener('beforeunload', function (e) { if (editing && dirty()) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- start ---------- */
  var local = readLocal();
  overrides = clean(local && local.overrides ? local.overrides : {});
  savedJSON = JSON.stringify(overrides);
  applyOrder();
  window.addEventListener('hashchange', function () { render(false); });
  render(true);
  loadRemote();
})();
