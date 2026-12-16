/* PMM project page. Everything here is progressive: without it the page reads the same, the clips keep the browser's
   own controls and the demo is a link.
   - theme toggle: data-theme on <html>, stored in localStorage ('pmm-theme'); the demo iframe gets ?theme= to match
   - clips (figure.clip): a clip plays, muted and looping, while at least half of it is in view and pauses when not;
     Pause / Play, Sound (speech and music clips; one clip sounds at a time) and Full screen under it. With
     prefers-reduced-motion nothing plays by itself and the native controls stay
   - tabs (.tabset): one pane of several clips at a time (the other generators)
   - live demo (section 6): loads on click, because the demo downloads its networks and data once; phones keep
     the poster and its link. The frame is always the Space; ?demo=local embeds the local demo (data-src-local).
     How the page gets cross-origin isolation (serve.py headers locally, a service worker on GitHub Pages) does not
     matter here: the frame only asks for it with allow="cross-origin-isolated"
   - contents: numbered sub-items from [data-toc][data-n]; highlights the section in view; figures and result
     blocks fade in once
   - charts: .ch hosts drawn from the JSON spec beside them (dots, bars)
   - equations: .eq[data-tex] rendered by KaTeX when it loaded
   - BibTeX copy button */
(function () {
  var root = document.documentElement;
  var dark = window.matchMedia('(prefers-color-scheme: dark)');
  function theme() { return root.dataset.theme || (dark.matches ? 'dark' : 'light'); }

  /* ---------------------------------------------------------------- live demo */
  var demo = document.querySelector('.demo');
  var frame = null;
  /* the frame always loads the Space (data-src): the demo's files go from Hugging Face straight to the visitor, never
     through this page's host. ?demo=local on this page's URL is the developer's switch to web/demo/serve.py */
  var local = new URLSearchParams(location.search).get('demo') === 'local';
  function demoBase() { return (local && demo.dataset.srcLocal) || demo.dataset.src; }
  function demoSrc() {
    var u = new URL(demoBase());
    u.searchParams.set('theme', theme());                    // web/demo/shared/page.mjs reads ?embed and ?theme
    return u.toString();
  }
  function launch() {
    if (frame) return;
    demo.classList.add('loading');
    frame = document.createElement('iframe');
    frame.title = 'PMM live demo';
    /* cross-origin-isolated: lets the demo's networks use threads when this page is itself served with COOP + COEP;
       microphone: the gesture and dance demos can record your own audio (12-16) */
    frame.allow = 'cross-origin-isolated; autoplay; gamepad; fullscreen; microphone';
    frame.addEventListener('load', function () {
      demo.classList.remove('loading'); demo.classList.add('loaded');
      frame.focus();                                         // the locomotion page is steered with the keyboard
    });
    frame.src = demoSrc();
    demo.appendChild(frame);
  }
  if (demo) {
    var load = demo.querySelector('.load'), open = demo.querySelector('.open');
    var wide = window.matchMedia('(min-width: 861px)');
    var offer = function () { load.hidden = !wide.matches; open.hidden = wide.matches; };   // phones keep the link out
    offer(); wide.addEventListener('change', offer);
    load.addEventListener('click', launch);
    if (local && demo.dataset.srcLocal) {
      var full = new URL(demo.dataset.srcLocal); full.search = '';
      document.querySelectorAll('a[data-demo-link]').forEach(function (a) { a.href = full.toString(); });
    }
  }

  /* ---------------------------------------------------------------- theme */
  function applyTheme() { if (frame) frame.src = demoSrc(); }   // the demo reads ?theme at load only
  document.querySelector('.theme').addEventListener('click', function () {
    var next = theme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('pmm-theme', next); } catch (e) {}
    applyTheme();
  });
  dark.addEventListener('change', function () { if (!root.dataset.theme) applyTheme(); });

  /* ---------------------------------------------------------------- contents + nav highlight + reveal
     The contents rail lists each section; sections with sub-blocks ([data-toc], e.g. the result blocks) get indented
     sub-items built here, so the rail follows the page. The highlighted item is the last target whose top has passed
     40 % of the viewport; a sub-item also lights its section. */
  var toc = document.querySelector('.toc nav');
  if (toc) document.querySelectorAll('section[id]').forEach(function (sec) {
    var parent = toc.querySelector('a[href="#' + sec.id + '"]');
    var subs = sec.querySelectorAll('[id][data-toc]');
    if (!parent || !subs.length) return;
    var after = parent;
    subs.forEach(function (b) {
      var a = document.createElement('a'), n = document.createElement('span');
      a.className = 'sub'; a.href = '#' + b.id; a.dataset.parent = sec.id;
      n.className = 'n'; n.textContent = b.dataset.n || '';               // the subsection number, e.g. 4.1
      a.appendChild(n); a.appendChild(document.createTextNode(b.dataset.toc));
      after.insertAdjacentElement('afterend', a); after = a;
    });
  });
  var links = {};                                            // id -> [top-bar link, contents link]
  document.querySelectorAll('.bar nav a, .toc a').forEach(function (a) {
    var id = a.getAttribute('href').slice(1); (links[id] = links[id] || []).push(a);
  });
  var targets = [].slice.call(document.querySelectorAll('#video, #demo, section[id], section [id][data-toc]'))
    .filter(function (t) { return links[t.id]; });
  var spyQueued = false;
  function spy() {
    spyQueued = false;
    var line = window.innerHeight * 0.4, cur = null;
    targets.forEach(function (t) { if (t.getBoundingClientRect().top <= line) cur = t; });
    var on = {};
    if (cur) {
      on[cur.id] = 1;
      var p = links[cur.id][0].dataset.parent || (cur.closest('section[id]') || {}).id;
      if (p) on[p] = 1;
    }
    Object.keys(links).forEach(function (k) { links[k].forEach(function (l) { l.classList.toggle('on', !!on[k]); }); });
  }
  window.addEventListener('scroll', function () { if (!spyQueued) { spyQueued = true; requestAnimationFrame(spy); } }, { passive: true });
  window.addEventListener('resize', spy);
  spy();

  if ('IntersectionObserver' in window) {
    var rv = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    document.querySelectorAll('section .fig, section .ana, .pt > figure.side, figure.inline').forEach(function (el) {
      el.classList.add('rv'); rv.observe(el);
    });
  }

  /* ---------------------------------------------------------------- tabs
     .tabset: [role=tab] buttons (aria-controls = a .pane's id) and the panes; one pane is .on. Without js every pane
     shows and the tab row is hidden (page.css). A hidden pane's clip is out of view, so it pauses by itself. */
  document.querySelectorAll('.tabset').forEach(function (set) {
    var tabs = [].slice.call(set.querySelectorAll('[role="tab"]'));
    function pick(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).classList.toggle('on', on);
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { pick(t); });
      t.addEventListener('keydown', function (ev) {
        var d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0;
        if (d) { ev.preventDefault(); pick(tabs[(i + d + tabs.length) % tabs.length], true); }
      });
    });
    pick(tabs[0]);
  });

  /* ---------------------------------------------------------------- clips
     <figure class="clip"> = .sheet > video[controls muted loop playsinline preload=none poster] + .clip-ctl (Pause,
     Sound for [data-audio], Full screen) + figcaption. Here the native controls come off and the clip follows the
     viewport: in view by half or more -> play, otherwise pause; a clip the reader paused stays paused until they
     play it again. Nothing is fetched before a clip first plays (preload=none; the poster is its own file). */
  (function () {
    var clips = [].slice.call(document.querySelectorAll('figure.clip')).filter(function (f) { return f.querySelector('video'); });
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!clips.length || calm || !('IntersectionObserver' in window)) { root.classList.add('no-auto'); return; }
    var state = [];                                          // per clip: {v, fig, bar, inView, held}
    function sync(c) {
      var want = c.inView && !c.held;
      if (want && c.v.paused) { var p = c.v.play(); if (p && p.catch) p.catch(function () {}); }
      if (!want && !c.v.paused) c.v.pause();
      c.fig.classList.toggle('held', c.held);
      if (c.pp) c.pp.textContent = c.held ? 'Play' : 'Pause';
    }
    function sound(c, on) {
      state.forEach(function (o) {                           // one clip sounds at a time
        var s = o === c && on;
        if (!o.snd) return;
        o.v.muted = !s; o.snd.textContent = s ? 'Sound on' : 'Sound off'; o.snd.setAttribute('aria-pressed', String(s));
      });
    }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var c = state[e.target.dataset.i];
        c.inView = e.isIntersecting && e.intersectionRatio >= 0.5;
        sync(c);
      });
    }, { threshold: [0, 0.5, 1] });
    clips.forEach(function (fig, i) {
      var v = fig.querySelector('video'), sheet = fig.querySelector('.sheet');
      var c = { v: v, fig: fig, inView: false, held: false, pp: fig.querySelector('.pp'), snd: fig.querySelector('.snd') };
      v.controls = false; v.muted = true; v.dataset.i = i;
      c.bar = document.createElement('i'); c.bar.className = 'prog'; sheet.appendChild(c.bar);
      function toggle() { c.held = !c.held; sync(c); }
      v.addEventListener('click', function () { if (!document.fullscreenElement) toggle(); });
      if (c.pp) c.pp.addEventListener('click', toggle);
      if (c.snd) c.snd.addEventListener('click', function () { sound(c, v.muted); if (!v.muted && c.held) toggle(); });
      var fs = fig.querySelector('.fs');
      if (fs) fs.addEventListener('click', function (ev) {
        var req = v.requestFullscreen || v.webkitRequestFullscreen || v.webkitEnterFullscreen;   // the last one: iPhone
        if (!req) return;                                    // no fullscreen API: the link opens the file
        ev.preventDefault(); v.controls = true; req.call(v);
      });
      state.push(c); io.observe(v);
    });
    function leftFull() { if (!document.fullscreenElement) state.forEach(function (c) { c.v.controls = false; }); }
    document.addEventListener('fullscreenchange', leftFull);
    document.addEventListener('webkitfullscreenchange', leftFull);
    (function tick() {                                       // progress hairlines of the clips that are playing
      state.forEach(function (c) {
        if (!c.v.paused && c.v.duration) c.bar.style.transform = 'scaleX(' + (c.v.currentTime / c.v.duration).toFixed(4) + ')';
      });
      requestAnimationFrame(tick);
    })();
  })();

  /* ---------------------------------------------------------------- charts
     A .ch host + the JSON spec after it. Types: dots (labelled rows, one dot per series on a shared axis, linear or
     log) and bars (labelled rows, one bar each, optional reference line). Hovering a row shows its values; the
     collapsed table under the chart holds the same data. */
  (function () {
    var NS = 'http://www.w3.org/2000/svg';
    function el(tag, attrs, parent) {
      var e = document.createElementNS(NS, tag);
      for (var a in attrs) if (attrs[a] != null) e.setAttribute(a, attrs[a]);
      if (parent) parent.appendChild(e);
      return e;
    }
    function scale(ax, a, b) {                               // value -> pixel on [a, b]
      var f = ax.log ? Math.log10 : function (v) { return v; };
      var v0 = f(ax.min), v1 = f(ax.max);
      return function (v) { return a + (f(v) - v0) / (v1 - v0) * (b - a); };
    }
    function num(v, ax) { return (ax.digits != null ? v.toFixed(ax.digits) : String(+v.toFixed(3))) + (ax.unit ? ' ' + ax.unit : ''); }

    function legend(host, series) {
      if (!series || series.length < 2) return;
      var ul = document.createElement('ul'); ul.className = 'legend';
      series.forEach(function (s) {
        var li = document.createElement('li'); li.textContent = s.name; li.style.setProperty('--c', s.color);
        ul.appendChild(li);
      });
      host.parentNode.querySelector('.pd-head').appendChild(ul);
    }

    function build(host, spec) {
      var tip = document.createElement('div'); tip.className = 'tip'; host.appendChild(tip);
      var axl = document.createElement('div'); axl.className = 'axl'; axl.textContent = spec.x.label || '';   // axis title: html, so it wraps on a phone
      host.appendChild(axl);
      var svg = null, hoverFn = null;
      function showTip(html, x, y) {
        tip.innerHTML = html;
        var box = host.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
        tip.style.left = Math.min(Math.max(x + 14, 0), box.width - tw) + 'px';
        tip.style.top = (y + 14 + th > box.height ? Math.max(0, y - th - 10) : y + 14) + 'px';
        host.classList.add('hot');
      }
      function draw() {
        var W = host.clientWidth; if (!W) return;
        if (svg) svg.remove();
        var rows = spec.rows, ax = spec.x, RH = rows.some(function (r) { return r.sub; }) ? 30 : 24;
        var need = Math.max.apply(null, rows.map(function (r) { return Math.max(r.label.length * 6.7, (r.sub || '').length * 6.1); }));
        var lw = Math.min(Math.ceil(need) + 20, W * 0.56);     // the label column fits its longest label (11 / 10 px mono)
        var m = { l: lw, r: 48, t: spec.ref ? 16 : 4, b: 24 }, ih = rows.length * RH;
        var X = scale(ax, m.l, W - m.r), H = m.t + ih + m.b;
        var s = el('svg', { viewBox: '0 0 ' + W + ' ' + H, height: H });
        var g = el('g', { class: 'grid' }, s), axg = el('g', { class: 'axis' }, s);
        /* every tick gets its grid line; on a narrow chart only every 2nd or 3rd keeps its label */
        var room = Math.max.apply(null, ax.ticks.map(function (t) { return String(t).length; })) * 6.7 + 8, every = 1;
        while (every < ax.ticks.length && Math.abs(X(ax.ticks[Math.min(every, ax.ticks.length - 1)]) - X(ax.ticks[0])) < room) every++;
        ax.ticks.forEach(function (t, i) {
          el('line', { x1: X(t), x2: X(t), y1: m.t, y2: m.t + ih }, g);
          if (i % every === 0) el('text', { x: X(t), y: m.t + ih + 16, 'text-anchor': 'middle' }, axg).textContent = String(t);
        });
        axl.style.paddingRight = m.r + 'px';
        if (spec.ref) {                                        // label on the side of the line with more room
          var rg = el('g', { class: 'ref' }, s), rx = X(spec.ref.at), left = rx > (m.l + W - m.r) / 2;
          el('line', { x1: rx, x2: rx, y1: m.t - 4, y2: m.t + ih }, rg);
          el('text', { x: rx + (left ? -4 : 4), y: m.t - 6, 'text-anchor': left ? 'end' : 'start' }, rg).textContent = spec.ref.label;
        }
        var gs = rows.map(function (r, i) {
          var y = m.t + i * RH + RH / 2, rg = el('g', { class: 'row' }, s);
          el('rect', { class: 'band', x: 0, y: y - RH / 2, width: W, height: RH }, rg);
          el('text', { class: 'name', x: m.l - 12, y: r.sub ? y : y + 4, 'text-anchor': 'end' }, rg).textContent = r.label;
          if (r.sub) el('text', { class: 'sub', x: m.l - 12, y: y + 12, 'text-anchor': 'end' }, rg).textContent = r.sub;
          if (spec.type === 'bars') {
            var x0 = X(ax.min);
            el('rect', { class: 'bar', x: x0, y: y - 7, width: Math.max(1, X(r.value) - x0), height: 14, fill: r.color || 'var(--phys)' }, rg);
            el('text', { class: 'val', x: X(r.value) + 6, y: y + 4 }, rg).textContent = num(r.value, ax);
          } else {
            var vs = r.values.filter(function (v) { return v != null; });
            if (vs.length > 1) el('line', { class: 'span', x1: X(Math.min.apply(null, vs)), x2: X(Math.max.apply(null, vs)), y1: y, y2: y }, rg);
            r.values.map(function (v, k) { return [v, k]; }).reverse().forEach(function (vk) {
              if (vk[0] != null) el('circle', { class: 'd', cx: X(vk[0]), cy: y, r: 4.5, fill: spec.series[vk[1]].color }, rg);
            });
          }
          return rg;
        });
        function leave() { host.classList.remove('hot'); gs.forEach(function (g) { g.classList.remove('on'); }); }
        hoverFn = function (ev) {
          var box = host.getBoundingClientRect(), y = ev.clientY - box.top, i = Math.floor((y - m.t) / RH);
          if (i < 0 || i >= rows.length) { leave(); return; }
          gs.forEach(function (g, k) { g.classList.toggle('on', k === i); });
          var r = rows[i], html = '<b>' + r.label + (r.sub ? ' · ' + r.sub : '') + '</b>';
          if (spec.type === 'bars') html += '<span class="r">' + (r.tip || num(r.value, ax)) + '</span>';
          else html += spec.series.map(function (sr, k) {
            var v = r.values[k];
            return '<div style="--c:' + sr.color + '">' + sr.name + '<span>' + (v == null ? '—' : num(v, ax)) + '</span></div>';
          }).join('');
          showTip(html, ev.clientX - box.left, m.t + i * RH + RH / 2);
        };
        host.onpointerleave = leave;
        svg = s;
        host.insertBefore(svg, host.firstChild);
      }
      host.addEventListener('pointermove', function (ev) { if (hoverFn) hoverFn(ev); });
      legend(host, spec.type === 'dots' ? spec.series : null);
      draw();
      var lastW = host.clientWidth;                           // the chart sets its own height: redraw on width changes only
      if (window.ResizeObserver) new ResizeObserver(function () { if (host.clientWidth !== lastW) { lastW = host.clientWidth; draw(); } }).observe(host);
    }

    document.querySelectorAll('.ch').forEach(function (host) {
      var sp = host.nextElementSibling;
      if (!sp || !sp.classList.contains('ch-spec')) return;
      try { build(host, JSON.parse(sp.textContent)); } catch (e) { if (window.console) console.error(e); }
    });
  })();

  /* ---------------------------------------------------------------- equations
     .eq[data-tex]: rendered by KaTeX (loaded deferred from jsDelivr before this file); if it did not load, the text
     fallback inside stays. */
  if (window.katex) document.querySelectorAll('.eq[data-tex]').forEach(function (eq) {
    try { window.katex.render(eq.dataset.tex, eq, { displayMode: true, throwOnError: false, output: 'htmlAndMathml' }); }
    catch (e) { if (window.console) console.error(e); }
  });

  /* ---------------------------------------------------------------- the full video's captions switch
     .film-ctl .cc toggles the English track between showing and hidden; it also follows the browser's own captions
     menu, so the two never disagree. */
  document.querySelectorAll('figure.film').forEach(function (fig) {
    var v = fig.querySelector('video'), cc = fig.querySelector('.cc');
    if (!v || !cc || !v.textTracks || !v.textTracks.length) { if (cc) cc.parentNode.hidden = true; return; }
    var tr = v.textTracks[0];
    function label() {
      var on = tr.mode === 'showing';
      cc.setAttribute('aria-pressed', String(on));
      cc.textContent = on ? 'Captions: On' : 'Captions: Off';
    }
    cc.addEventListener('click', function () { tr.mode = tr.mode === 'showing' ? 'hidden' : 'showing'; label(); });
    v.textTracks.addEventListener('change', label);
    label();
  });

  /* ---------------------------------------------------------------- BibTeX */
  document.querySelectorAll('.bib').forEach(function (bib) {
    var copy = bib.querySelector('.copy');
    copy.addEventListener('click', function () {
      var text = bib.querySelector('code').textContent;
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () {
        copy.textContent = 'Copied';
        setTimeout(function () { copy.textContent = 'Copy'; }, 1500);
      }, function () { copy.textContent = 'Select & copy'; });
    });
  });
})();
