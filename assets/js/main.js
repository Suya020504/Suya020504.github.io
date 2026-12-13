/* 이연수 portfolio — progressive enhancement only. Every piece of content is in the HTML;
   if this file fails to load, the page still shows everything (filters simply stay hidden). */
(function () {
  'use strict';
  var doc = document;
  var root = doc.documentElement;
  root.classList.add('js');

  var mq = function (q) { return window.matchMedia ? window.matchMedia(q) : { matches: false }; };
  var reduceMotion = mq('(prefers-reduced-motion: reduce)').matches;
  var toArray = function (list) { return Array.prototype.slice.call(list || []); };

  function storeSet(key, val) { try { window.localStorage.setItem(key, val); } catch (e) { /* storage blocked */ } }

  /* ---------- theme toggle (initial value is applied by the inline <head> script) ---------- */
  var themeBtn = doc.querySelector('[data-theme-toggle]');
  var darkMq = mq('(prefers-color-scheme: dark)');
  function currentTheme() {
    var t = root.getAttribute('data-theme');
    if (t === 'light' || t === 'dark') return t;
    return darkMq.matches ? 'dark' : 'light';
  }
  function syncThemeBtn() {
    if (themeBtn) themeBtn.setAttribute('aria-pressed', currentTheme() === 'dark' ? 'true' : 'false');
  }
  if (themeBtn) {
    syncThemeBtn();
    themeBtn.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      storeSet('theme', next);
      syncThemeBtn();
    });
    if (darkMq.addEventListener) darkMq.addEventListener('change', syncThemeBtn);
  }

  /* ---------- top bar: mobile menu + "더 보기" disclosure ---------- */
  var header = doc.querySelector('.site-header');
  var menuBtn = doc.querySelector('[data-menu-toggle]');
  var nav = doc.getElementById('primary-nav');
  var navMore = doc.querySelector('[data-nav-more]');
  var moreBtn = navMore ? navMore.querySelector('[data-nav-more-btn]') : null;
  var moreList = moreBtn ? doc.getElementById(moreBtn.getAttribute('aria-controls')) : null;
  var isEsc = function (e) { return e.key === 'Escape' || e.key === 'Esc'; };
  function menuOpen() { return !!menuBtn && menuBtn.getAttribute('aria-expanded') === 'true'; }
  function moreOpen() { return !!moreBtn && moreBtn.getAttribute('aria-expanded') === 'true'; }
  function moreLinks() { return moreList ? toArray(moreList.querySelectorAll('a')) : []; }
  function setMore(open, returnFocus) {
    if (!moreBtn) return;
    moreBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (navMore) navMore.classList.toggle('is-open', open);
    if (!open && returnFocus) moreBtn.focus();
  }
  function setMenu(open, returnFocus) {
    if (!header || !menuBtn) return;
    header.classList.toggle('nav-open', open);
    setMore(false, false); // phones: style.css lists the 더 보기 items flat in the panel (no toggle), keep it collapsed
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false'); // fixed aria-label "메뉴": state comes from aria-expanded only
    if (open) {
      var first = nav && nav.querySelector('a');
      if (first) first.focus({ preventScroll: true }); // opening the panel must not move the page (scrollspy keeps its tab)
    } else if (returnFocus) {
      menuBtn.focus();
    }
  }
  if (header && menuBtn && nav) {
    menuBtn.addEventListener('click', function () { setMenu(!menuOpen(), false); });
    nav.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a') && menuOpen()) setMenu(false, false); });
    var desk = mq('(min-width: 861px)'); // style.css: hamburger at max-width 860px
    if (desk.addEventListener) desk.addEventListener('change', function (m) { if (m.matches && menuOpen()) setMenu(false, false); });
  }
  if (moreBtn && moreList) {
    moreBtn.addEventListener('click', function () { setMore(!moreOpen(), false); });
    // keyboard: ↓ on the button opens and focuses the first item; ↑/↓/Home/End move inside the list
    navMore.addEventListener('keydown', function (e) {
      var links = moreLinks();
      var i = links.indexOf(doc.activeElement);
      if (e.target === moreBtn && (e.key === 'ArrowDown' || e.key === 'Down')) {
        e.preventDefault(); setMore(true, false); if (links[0]) links[0].focus();
      } else if (i > -1 && (e.key === 'ArrowDown' || e.key === 'Down')) {
        e.preventDefault(); links[(i + 1) % links.length].focus();
      } else if (i > -1 && (e.key === 'ArrowUp' || e.key === 'Up')) {
        e.preventDefault(); if (i > 0) links[i - 1].focus(); else if (moreBtn.offsetParent) moreBtn.focus();
      } else if (i > -1 && e.key === 'Home') {
        e.preventDefault(); links[0].focus();
      } else if (i > -1 && e.key === 'End') {
        e.preventDefault(); links[links.length - 1].focus();
      }
    });
    moreList.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a') && !menuOpen()) setMore(false, false);
    });
    navMore.addEventListener('focusout', function (e) {
      if (!menuOpen() && moreOpen() && e.relatedTarget && !navMore.contains(e.relatedTarget)) setMore(false, false);
    });
  }
  // one Esc handler: the open dropdown closes first (focus back on "더 보기"), then the phone menu
  doc.addEventListener('keydown', function (e) {
    if (!isEsc(e)) return;
    if (moreOpen() && !menuOpen()) { e.preventDefault(); setMore(false, true); }
    else if (menuOpen()) { e.preventDefault(); setMenu(false, true); }
  });
  doc.addEventListener('click', function (e) {
    if (menuOpen()) { if (header && !header.contains(e.target)) setMenu(false, false); return; }
    if (moreOpen() && navMore && !navMore.contains(e.target)) setMore(false, false);
  });

  /* ---------- scrollspy (index only: links carry data-spy="sectionId otherId") ---------- */
  var spyLinks = toArray(doc.querySelectorAll('[data-spy]'));
  if (spyLinks.length && 'IntersectionObserver' in window) {
    var owner = {};
    var order = [];
    spyLinks.forEach(function (a) {
      (a.getAttribute('data-spy') || '').split(/\s+/).forEach(function (id) {
        var el = id && doc.getElementById(id);
        if (el) { owner[id] = a; order.push(el); }
      });
    });
    order.sort(function (a, b) { return a.compareDocumentPosition(b) & 4 ? -1 : 1; }); // document order
    var inBand = {};
    var markActive = function () {
      var active = null;
      // scrolled to the very bottom: the last section owns the tab even if it is too short to reach the band
      var atEnd = window.innerHeight + (window.pageYOffset || 0) >= doc.documentElement.scrollHeight - 4;
      if (atEnd && order.length) active = owner[order[order.length - 1].id];
      order.forEach(function (el) { if (!active && inBand[el.id]) active = owner[el.id]; });
      spyLinks.forEach(function (a) {
        if (a === active) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
      if (navMore) navMore.classList.toggle('has-current', !!(active && navMore.contains(active)));
    };
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { inBand[en.target.id] = en.isIntersecting; });
      markActive();
    }, { rootMargin: '-38% 0px -58% 0px' });
    order.forEach(function (el) { spy.observe(el); });
    window.addEventListener('scroll', function () {
      var atEnd = window.innerHeight + (window.pageYOffset || 0) >= doc.documentElement.scrollHeight - 4;
      if (atEnd !== markActive.lastEnd) { markActive.lastEnd = atEnd; markActive(); }
    }, { passive: true });
  }

  /* ---------- project filter (chips aria-pressed, 수상작만 toggle, aria-live count, ?cat= sync) ---------- */
  var archive = doc.querySelector('[data-archive]');
  if (archive) {
    var bar = archive.querySelector('[data-filters]');
    var cards = toArray(archive.querySelectorAll('[data-card]'));
    var countEl = archive.querySelector('[data-count]');
    var emptyEl = archive.querySelector('[data-empty]');
    var catBtns = bar ? toArray(bar.querySelectorAll('[data-cat]')) : [];
    var awardBtn = bar ? bar.querySelector('[data-award-toggle]') : null;
    var validCats = catBtns.map(function (b) { return b.getAttribute('data-cat'); });
    var state = { cat: 'all', award: false };
    try {
      var params = new URLSearchParams(window.location.search);
      var qc = params.get('cat');
      if (qc && validCats.indexOf(qc) > -1) state.cat = qc;
      state.award = params.get('award') === '1';
    } catch (e) { /* old browser: keep defaults */ }

    var apply = function (syncUrl) {
      var shown = 0;
      var isDefault = state.cat === 'all' && !state.award;
      cards.forEach(function (card) {
        var cats = (card.getAttribute('data-cats') || '').split(/\s+/);
        var ok = (state.cat === 'all' || cats.indexOf(state.cat) > -1) &&
                 (!state.award || card.getAttribute('data-award') === '1');
        card.hidden = !ok;
        if (ok) shown += 1;
      });
      catBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-cat') === state.cat ? 'true' : 'false'); });
      if (awardBtn) awardBtn.setAttribute('aria-pressed', state.award ? 'true' : 'false');
      if (countEl) {
        // name the active filter so the live region makes sense on its own
        var active = catBtns.filter(function (b) { return b.getAttribute('data-cat') === state.cat; })[0];
        var label = (active ? (active.getAttribute('data-label') || active.textContent) : '전체') + (state.award ? ' · 수상작' : '');
        if (isDefault) countEl.textContent = '전체 ' + cards.length + '개 프로젝트';
        else countEl.textContent = label + ': ' + cards.length + '개 중 ' + shown + '개 표시';
      }
      if (emptyEl) emptyEl.hidden = shown !== 0;
      if (syncUrl && window.history && window.history.replaceState) {
        try {
          var url = new URL(window.location.href);
          if (state.cat === 'all') url.searchParams.delete('cat'); else url.searchParams.set('cat', state.cat);
          if (state.award) url.searchParams.set('award', '1'); else url.searchParams.delete('award');
          window.history.replaceState(null, '', url.pathname + url.search + url.hash);
        } catch (e) { /* ignore */ }
      }
    };
    catBtns.forEach(function (b) {
      b.addEventListener('click', function () { state.cat = b.getAttribute('data-cat'); apply(true); });
    });
    if (awardBtn) awardBtn.addEventListener('click', function () { state.award = !state.award; apply(true); });
    toArray(archive.querySelectorAll('[data-filter-reset]')).forEach(function (b) {
      b.addEventListener('click', function () {
        state.cat = 'all'; state.award = false; apply(true);
        if (catBtns[0]) catBtns[0].focus();
      });
    });
    if (bar) bar.hidden = false;
    apply(false);
  }

  /* ---------- reveal on scroll (skipped entirely under reduced motion) ---------- */
  var revealEls = toArray(doc.querySelectorAll('.reveal'));
  if (!reduceMotion && revealEls.length && 'IntersectionObserver' in window) {
    root.classList.add('reveal-ready');
    var rio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); rio.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
    revealEls.forEach(function (el) { rio.observe(el); });
  }

  /* Full images open fitted to the available space. Links still work without dialog support. */
  (function () {
    var dlg = doc.querySelector('[data-zoom-dialog]');
    if (!dlg || typeof dlg.showModal !== 'function') return;
    var stage = dlg.querySelector('[data-zoom-stage]');
    var caption = dlg.querySelector('#zoom-caption, [data-zoom-caption]');
    var close = dlg.querySelector('[data-zoom-close]');
    var toggle = dlg.querySelector('[data-zoom-toggle]');
    var original = dlg.querySelector('[data-zoom-open]');
    var prev = dlg.querySelector('[data-zoom-prev]'), next = dlg.querySelector('[data-zoom-next]');
    var count = dlg.querySelector('[data-zoom-count]');
    var opener, image, items = [], index = 0;
    if (!stage || !caption || !close) return;
    caption.setAttribute('aria-live', 'polite');
    stage.setAttribute('aria-label', '이미지 보기');
    stage.setAttribute('role', 'region');

    function setZoom(on, point) {
      dlg.classList.toggle('is-zoomed', on);
      stage.tabIndex = on ? 0 : -1;
      if (toggle) {
        toggle.textContent = on ? '전체 보기' : '확대';
        toggle.setAttribute('aria-label', on ? '이미지 전체 보기' : '이미지 확대');
      }
      // Preserve the selected part of a fitted image when switching to original pixels.
      stage.scrollLeft = point ? point.x * image.offsetWidth - stage.clientWidth / 2 : 0;
      stage.scrollTop = point ? point.y * image.offsetHeight - stage.clientHeight / 2 : 0;
    }
    function show(i) {
      index = (i + items.length) % items.length;
      var link = items[index], thumbnail = link.querySelector('img');
      var label = link.getAttribute('data-caption') || (thumbnail && thumbnail.alt) || '이미지';
      image = doc.createElement('img');
      image.alt = (thumbnail && thumbnail.alt) || label;
      image.decoding = 'async';
      var w = Number(link.dataset.w), h = Number(link.dataset.h);
      if (w > 0 && h > 0) { image.width = w; image.height = h; }
      image.src = link.href;
      stage.replaceChildren(image);
      caption.textContent = label;
      caption.scrollTop = 0;
      if (original) {
        original.href = link.href;
        original.target = '_blank';
        original.rel = 'noopener noreferrer';
      }
      if (count) count.textContent = (index + 1) + ' / ' + items.length;
      var controls = dlg.querySelector('.zoom-controls');
      if (controls) controls.hidden = items.length < 2;
      if (prev) prev.disabled = items.length < 2;
      if (next) next.disabled = items.length < 2;
      setZoom(false);
    }
    doc.addEventListener('click', function (e) {
      var docTarget = e.target.closest && e.target.closest('a[data-show-doc]');
      var link = docTarget ? doc.querySelector('#case-originals a[data-zoom]') :
        e.target.closest && e.target.closest('a[data-zoom]');
      if (!link || dlg.open || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      e.preventDefault();
      opener = docTarget || link;
      items = toArray(doc.querySelectorAll('a[data-zoom]')).filter(function (item) {
        return item.dataset.zoomGroup === link.dataset.zoomGroup;
      });
      show(items.indexOf(link));
      dlg.showModal();
      root.classList.add('no-scroll');
      close.focus({preventScroll: true});
    });
    if (toggle) toggle.addEventListener('click', function () { setZoom(!dlg.classList.contains('is-zoomed')); });
    stage.addEventListener('click', function (e) {
      if (e.target !== image) return;
      var rect = image.getBoundingClientRect(), on = !dlg.classList.contains('is-zoomed');
      setZoom(on, on ? {x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height} : null);
    });
    if (prev) prev.addEventListener('click', function () { show(index - 1); });
    if (next) next.addEventListener('click', function () { show(index + 1); });
    dlg.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); return; } // native dialog cancel
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || items.length < 2) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (e.target === stage && stage.scrollWidth > stage.clientWidth) return;
      e.preventDefault();
      show(index + (e.key === 'ArrowLeft' ? -1 : 1));
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    close.addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('close', function () {
      if (dlg.open) return;
      root.classList.remove('no-scroll');
      stage.replaceChildren();
      if (opener && opener.isConnected) opener.focus({preventScroll: true});
      image = opener = null;
      items = [];
    });
  })();

  /* ---------- header shadow + back-to-top ---------- */
  var toTop = doc.querySelector('[data-to-top]');
  if (toTop) {
    toTop.hidden = false;
    toTop.addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      var mark = doc.querySelector('.wordmark');
      if (mark) mark.focus({ preventScroll: true });
    });
  }
  var ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.pageYOffset || doc.documentElement.scrollTop || 0;
    if (header) header.classList.toggle('is-scrolled', y > 8);
    if (toTop) toTop.classList.toggle('is-visible', y > 900);
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  /* A family of moving curves with highlights travelling along the same paths. */
  (function () {
    var hero = doc.querySelector('.hero'), cv = doc.querySelector('.data-waves');
    if (!hero || !cv || !cv.getContext) return;
    var g = cv.getContext('2d'), button = hero.querySelector('.motion-toggle');
    if (!g || !button) return;
    var motion = mq('(prefers-reduced-motion: reduce)');
    var visible = true, paused = false, tick = 0, prev = 0, seconds = 0;
    var width, height, phone, colors, px = 0, py = 0, targetX = 0, targetY = 0;
    try { paused = localStorage.getItem('ys-waves') === 'paused'; } catch (e) {}
    function paint() {
      var w = width, h = height, t = seconds, n = phone ? 24 : 40;
      if (!w || !h) return;
      g.clearRect(0, 0, w, h);
      var drift = Math.sin(t * .63), sway = Math.cos(t * .51);
      for (var i = 0; i < n; i++) {
        var u = i / (n - 1), phase = u * 3.2 + t * .72;
        var l = h * (.81 + .14 * u + .05 * Math.sin(phase));
        var crest = h * (.45 + .27 * u + .11 * Math.cos(phase)) + py;
        var y = h * (.44 + .41 * u + .10 * Math.sin(phase + 1.5));
        var end = h * (.06 + .41 * u + .14 * Math.sin(phase - 1));
        g.beginPath();
        g.moveTo(0, l);
        g.bezierCurveTo(w*.22, l-h*(.28 + .12*drift), w*.32, h*1.14, w*.51, h*(.79+.1*u+.055*sway));
        g.bezierCurveTo(w*.66+px, h*(.52+.2*u+.12*drift), w*.67+px, crest-h*.24, w*.78, y);
        g.bezierCurveTo(w*.91+px, y+h*.16, w*.96, end+h*.26, w*1.05, end);
        g.strokeStyle = colors[u < .5 ? 0 : 1];
        g.globalAlpha = .24 + .21 * Math.sin(u * Math.PI);
        g.lineWidth = i%8 ? .85 : 1.35;
        g.stroke();
        if (i%5 === 0) {
          g.setLineDash([.2, w * .17 + i*1.2]);
          g.lineDashOffset = -t * (23 + i*.7);
          g.globalAlpha = .92;
          g.lineWidth = 3 + i%3;
          g.stroke();
          g.setLineDash([]);
        }
      }
      g.globalAlpha = 1;
    }
    function size() {
      width = cv.clientWidth; height = cv.clientHeight; phone = width <= 860;
      var dpr = Math.min(phone ? 1.5 : 1.75, window.devicePixelRatio || 1);
      cv.width = Math.round(width*dpr); cv.height = Math.round(height*dpr);
      g.setTransform(dpr,0,0,dpr,0,0); g.lineCap = 'round';
      var dark = currentTheme() === 'dark';
      colors = (dark ? ['#64caff','#62efd2'] : ['#1889db','#10af9d']).map(function (c) {
        var grad = g.createLinearGradient(0,0,width,0);
        grad.addColorStop(0, c + (phone ? 'cc' : '70'));
        grad.addColorStop(.27, c + (phone ? 'b5' : '0c'));
        grad.addColorStop(.46, c + (phone ? 'bb' : '30'));
        grad.addColorStop(.72, c);
        grad.addColorStop(1, c + 'da');
        return grad;
      });
      paint();
    }
    function loop(now) {
      tick = requestAnimationFrame(loop);
      if (now - prev < 1000/30 - 1) return;
      seconds += prev ? Math.min(80,now - prev)/1000 : 0;
      prev = now;
      px += (targetX-px)*.06;
      py += (targetY-py)*.06;
      paint();
    }
    function sync() {
      var freeze = motion.matches || paused, run = visible && !doc.hidden && !freeze;
      hero.classList.toggle('is-still', freeze);
      hero.classList.toggle('is-offscreen', !visible || doc.hidden);
      button.hidden = motion.matches;
      var action = paused ? '배경 움직임 재생' : '배경 움직임 멈추기';
      button.setAttribute('aria-label', action); button.title = action;
      if (run && !tick) { prev = 0; tick = requestAnimationFrame(loop); }
      if (!run && tick) { cancelAnimationFrame(tick); tick = 0; }
    }
    button.addEventListener('click', function () {
      paused = !paused; storeSet('ys-waves', paused ? 'paused' : 'playing'); sync();
    });
    hero.addEventListener('pointermove', function (e) {
      if (!tick || phone || e.pointerType !== 'mouse') return;
      targetX = (e.clientX/width - .5)*74;
      targetY = (e.clientY/window.innerHeight - .5)*64;
    }, { passive:true });
    hero.addEventListener('pointerleave', function () { targetX = targetY = 0; });
    doc.addEventListener('visibilitychange', sync);
    if (motion.addEventListener) motion.addEventListener('change', sync);
    if (darkMq.addEventListener) darkMq.addEventListener('change', size);
    new MutationObserver(size).observe(root,{ attributes:true, attributeFilter:['data-theme'] });
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(cv);
    else window.addEventListener('resize', size);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (entries) {
      visible = entries[entries.length-1].isIntersecting; sync();
    }).observe(hero);
    size(); sync();
  })();

  /* ---------------------------------------------------------------- v2.8 periodic table: light one group */
  toArray(doc.querySelectorAll('[data-ptable]')).forEach(function (tb) {
    var els = toArray(tb.querySelectorAll('.el')), keys = toArray(tb.querySelectorAll('.pt-legend li'));
    function show(g) {
      tb.classList.add('is-focus');
      els.concat(keys).forEach(function (x) { x.classList.toggle('is-on', x.getAttribute('data-g') === g); });
    }
    function reset() { tb.classList.remove('is-focus'); els.concat(keys).forEach(function (x) { x.classList.remove('is-on'); }); }
    els.concat(keys).forEach(function (x) {
      x.addEventListener('mouseenter', function () { show(x.getAttribute('data-g')); });
      x.addEventListener('focus', function () { show(x.getAttribute('data-g')); });
      x.addEventListener('blur', reset);
    });
    tb.addEventListener('mouseleave', reset);
  });

  /* ---------------------------------------------------------------- v2.8 pointer spotlight (fine pointers) */
  if (!reduceMotion && mq('(hover: hover) and (pointer: fine)').matches) {
    doc.addEventListener('pointermove', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('.pf-card, .peak') : null;
      if (!el) return;
      var r = el.getBoundingClientRect();
      el.style.setProperty('--mx', Math.round(e.clientX - r.left) + 'px');
      el.style.setProperty('--my', Math.round(e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  /* ---------------------------------------------------------------- v3 ask panel ("talking portfolio")
     Answers come from the page's JSON (built from content.json). Typing effect; optional Korean speech.
     v3.11: a line with "audio" plays its Gemini TTS recording (one shared <audio>, unlocked by the speaker
     button's click so later lines may play on phones too); other lines fall back to the browser's voice. */
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var synth = window.speechSynthesis || null, koVoice = null, voiceOn = false;
  var player = window.Audio ? new Audio() : null, hasRec = !!doc.querySelector('[data-talk-rec]');
  if (player) player.preload = 'auto';
  function showVoice() { toArray(doc.querySelectorAll('[data-voice]')).forEach(function (b) { b.hidden = !(koVoice || (hasRec && player)); }); }
  function pickVoice() {
    if (synth) koVoice = (synth.getVoices() || []).filter(function (v) { return /^ko([-_]|$)/i.test(v.lang); })[0] || null;
    showVoice();
  }
  if (synth) { pickVoice(); if (synth.addEventListener) synth.addEventListener('voiceschanged', pickVoice); }
  showVoice();
  var current = null;
  function stopVoice() {
    if (player) { player.pause(); player.removeAttribute('src'); }
    if (synth) synth.cancel();
    if (current) { var c = current; current = null; c(); }
  }
  // speak(line): resolves when the line has been said; onStart(ms) tells the typer how long the audio runs
  function speak(line, onStart) {
    return new Promise(function (resolve) {
      var done = false, fin = function () { if (!done) { done = true; current = null; resolve(); } };
      if (!voiceOn) return resolve();
      current = fin;
      if (line.audio && player) {
        player.onended = fin; player.onerror = function () { fin(); };
        player.onloadedmetadata = function () { if (onStart && isFinite(player.duration)) onStart(player.duration * 1000); };
        player.src = line.audio;
        var pr = player.play();
        if (pr && pr.catch) pr.catch(fin);
        setTimeout(fin, 4000 + line.text.length * 400);
        return;
      }
      if (!synth || !koVoice) return fin();
      var u = new SpeechSynthesisUtterance(line.text.replace(/[→·]/g, ' '));
      u.voice = koVoice; u.lang = koVoice.lang;
      u.onend = fin; u.onerror = fin; setTimeout(fin, 1200 + line.text.length * 170);
      synth.speak(u);
    });
  }
  toArray(doc.querySelectorAll('[data-voice]')).forEach(function (b) {
    b.addEventListener('click', function () {
      voiceOn = !voiceOn;
      toArray(doc.querySelectorAll('[data-voice]')).forEach(function (x) { x.setAttribute('aria-pressed', voiceOn ? 'true' : 'false'); });
      if (voiceOn && player && hasRec) {  // unlock playback inside this click (iOS / autoplay rules)
        var first = doc.querySelector('[data-talk-rec]');
        player.src = first ? first.getAttribute('data-talk-rec') : '';
        player.muted = true;
        var pr = player.play();
        var unmute = function () { player.pause(); player.muted = false; };
        if (pr && pr.then) pr.then(unmute, unmute); else unmute();
      }
      if (!voiceOn) stopVoice();
    });
  });
  toArray(doc.querySelectorAll('[data-talk]')).forEach(function (panel) {
    var dataEl = panel.querySelector('[data-talk-data]');
    if (!dataEl) return;
    var data = JSON.parse(dataEl.textContent), cast = data.cast || {};
    var log = panel.querySelector('[data-talk-log]'), chipsEl = panel.querySelector('[data-talk-chips]');
    var status = panel.querySelector('[data-talk-status]'), idle = status ? status.getAttribute('data-idle') : '';
    var speaker = panel.querySelector('[data-speaker]');
    var busy = false, hurry = false, queued = null, started = false;
    var pause = function (ms) { return hurry ? Promise.resolve() : wait(ms); };
    function setSpeaking(on) {
      if (speaker) speaker.classList.toggle('is-speaking', on);
      panel.classList.toggle('is-busy', on);
      if (status) status.textContent = on ? (cast.me && cast.me.name ? cast.me.name + ' 님이 답변하는 중' : '답변하는 중') : idle;
    }
    function scroll() { log.scrollTop = log.scrollHeight; }
    async function say(line) {
      var mine = line.who === 'visitor';
      var row = doc.createElement('div');
      row.className = 'msg' + (mine ? ' is-me' : '');
      if (!mine) {
        var av = doc.createElement('span'); av.className = 'msg-av';
        var t = panel.querySelector('template[data-cast="me"]');
        if (t) av.appendChild(t.content.cloneNode(true));
        row.appendChild(av);
      }
      var bubble = doc.createElement('div'); bubble.className = 'msg-bubble';
      if (!mine) { var nm = doc.createElement('span'); nm.className = 'msg-name'; nm.textContent = (cast.me && cast.me.name) || ''; bubble.appendChild(nm); }
      var text = doc.createElement('span'); bubble.appendChild(text);
      row.appendChild(bubble); log.appendChild(row); scroll();
      if (mine || reduceMotion || hurry) {
        text.textContent = line.text;
        if (!mine && voiceOn && !hurry) { setSpeaking(true); await speak(line); setSpeaking(false); }
      } else {
        setSpeaking(true);
        var dots = doc.createElement('span'); dots.className = 'typing'; dots.innerHTML = '<i></i><i></i><i></i>'; dots.setAttribute('aria-hidden', 'true');
        text.appendChild(dots);
        await pause(480);
        text.textContent = ''; text.setAttribute('aria-hidden', 'true');
        var chs = Array.from(line.text), talking = voiceOn && ((line.audio && player) || koVoice);
        var per = talking ? 58 : 18, step = !talking && chs.length > 36 ? 2 : 1;
        var spoken = speak(line, function (ms) { per = Math.max(24, Math.min(140, ms * 0.92 / Math.max(1, chs.length))); });
        for (var i = step; i <= chs.length + step - 1 && !hurry; i += step) {
          text.textContent = chs.slice(0, i).join('');
          if (i % 8 === 0) scroll();
          await pause(per);
        }
        text.textContent = line.text; text.removeAttribute('aria-hidden');
        await spoken; setSpeaking(false);
      }
      if (line.link) {
        var a = doc.createElement('a'); a.className = 'msg-link'; a.href = line.link.href; a.textContent = line.link.label; bubble.appendChild(a);
      }
      scroll();
      await pause(mine ? 200 : 280);
    }
    async function run(lines) {
      busy = true;
      for (var i = 0; i < lines.length; i++) await say(lines[i]);
      busy = false; hurry = false; setSpeaking(false);
      if (queued) { var next = queued; queued = null; run(next); }
    }
    function start() { if (!started) { started = true; run(data.intro || []); } }
    (data.chips || []).forEach(function (c) {
      var b = doc.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.textContent = c.q;
      b.addEventListener('click', function () {
        var ans = (c.a || []).slice();
        if (c.link && ans.length) ans[ans.length - 1] = { who: ans[ans.length - 1].who, text: ans[ans.length - 1].text, link: c.link };
        var lines = [{ who: 'visitor', text: c.q }].concat(ans);
        start();
        if (busy) { hurry = true; queued = lines; if (voiceOn) stopVoice(); return; }
        run(lines);
      });
      chipsEl.appendChild(b);
    });
    log.setAttribute('aria-live', 'polite');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) {
        if (en.some(function (x) { return x.isIntersecting; })) { setTimeout(start, reduceMotion ? 0 : 500); io.disconnect(); }
      }, { threshold: 0.3 });
      io.observe(panel);
    } else start();
  });

  /* The project list stays usable without JS. Arrow buttons replace dragging for mouse/keyboard. */
  (function () {
    var area = doc.getElementById('portfolio');
    if (!area) return;
    var list = area.querySelector('.work-list'), prev = area.querySelector('[data-prev]'), next = area.querySelector('[data-next]');
    if (!list || !prev || !next) return;
    var items = toArray(list.children), timer;
    function update() {
      var max = list.scrollWidth - list.clientWidth;
      prev.hidden = next.hidden = max <= 1;
      prev.disabled = list.scrollLeft < 2;
      next.disabled = list.scrollLeft > max-2;
    }
    function move(delta) {
      var step = items.length < 2 ? list.clientWidth : items[1].offsetLeft - items[0].offsetLeft;
      list.scrollBy({left: step * delta, behavior: mq('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    }
    prev.addEventListener('click', function () { move(-1); });
    next.addEventListener('click', function () { move(1); });
    list.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      var step = e.key === 'ArrowLeft' ? -1 : 1;
      if (e.target === list) { move(step); return; }
      var idx = items.indexOf(e.target.closest('li')) + step;
      if (items[idx]) items[idx].querySelector('a').focus();
    });
    list.addEventListener('scroll', function () {
      if (!timer) timer = requestAnimationFrame(function () { timer = 0; update(); });
    },{passive:true});
    if ('ResizeObserver' in window) new ResizeObserver(update).observe(list);
    else window.addEventListener('resize',update);
    update();
  })();

  /* ---------------------------------------------------------------- v3 footer: name in dots, pushed by the pointer */
  toArray(doc.querySelectorAll('[data-dots]')).forEach(function (wrap) {
    var canvas = wrap.querySelector('canvas'), label = wrap.querySelector('span');
    if (!canvas || !canvas.getContext) return;
    var ctx2 = canvas.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    var pts = [], W = 0, H = 0, mouse = { x: -9999, y: -9999 }, rafD = 0, gap = 7, R = 90;
    function colours() { var cs = getComputedStyle(root); return { base: cs.getPropertyValue('--dots-base').trim() || '#C9DDE5', hot: cs.getPropertyValue('--dots-hot').trim() || '29,111,150' }; }
    var col = colours();
    function build() {
      W = wrap.clientWidth; H = wrap.clientHeight;
      if (!W || !H) return;
      canvas.width = W * dpr; canvas.height = H * dpr;
      var off = doc.createElement('canvas'); off.width = W; off.height = H;
      var o = off.getContext('2d'), fs = Math.min(H * 0.9, W / 6);
      o.font = '800 ' + fs + "px 'Pretendard Variable', Pretendard, sans-serif";
      o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillStyle = '#000';
      o.fillText(label ? label.textContent : 'Lee Yeonsoo', W / 2, H / 2 + fs * 0.04);
      var px = o.getImageData(0, 0, W, H).data;
      pts = []; gap = W < 600 ? 5 : 7;
      for (var y = gap / 2; y < H; y += gap) for (var x = gap / 2; x < W; x += gap) {
        if (px[(Math.floor(y) * W + Math.floor(x)) * 4 + 3] > 128) pts.push({ hx: x, hy: y, x: x, y: y, vx: 0, vy: 0 });
      }
      wrap.classList.add('is-live'); draw();
    }
    function draw() {
      ctx2.setTransform(dpr, 0, 0, dpr, 0, 0); ctx2.clearRect(0, 0, W, H);
      var moving = false;
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i], dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < R * R) { var d = Math.sqrt(d2) || 1, f = (1 - d / R) * 2.4; p.vx += dx / d * f; p.vy += dy / d * f; }
        p.vx += (p.hx - p.x) * 0.06; p.vy += (p.hy - p.y) * 0.06; p.vx *= 0.82; p.vy *= 0.82; p.x += p.vx; p.y += p.vy;
        if (Math.abs(p.vx) + Math.abs(p.vy) > 0.02) moving = true;
        var offd = Math.min(1, Math.sqrt((p.x - p.hx) * (p.x - p.hx) + (p.y - p.hy) * (p.y - p.hy)) / 18);
        ctx2.fillStyle = offd > 0.15 ? 'rgba(' + col.hot + ',' + (0.45 + offd * 0.55).toFixed(2) + ')' : col.base;
        ctx2.beginPath(); ctx2.arc(p.x, p.y, gap * 0.3, 0, 6.2832); ctx2.fill();
      }
      rafD = 0;
      if ((moving || mouse.x > -9000) && !reduceMotion) rafD = window.requestAnimationFrame(draw);
    }
    function kick() { if (!rafD && !reduceMotion) rafD = window.requestAnimationFrame(draw); }
    wrap.addEventListener('pointermove', function (e) { var r = wrap.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; kick(); });
    wrap.addEventListener('pointerleave', function () { mouse.x = mouse.y = -9999; kick(); });
    new MutationObserver(function () { col = colours(); draw(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(build, 150); });
    (doc.fonts && doc.fonts.ready ? doc.fonts.ready : Promise.resolve()).then(build);
  });

  /* ---------------------------------------------------------------- v3.5 archive page tabs (archive.html)
     Without JS every panel is listed; with JS one panel shows at a time, chosen by the URL hash. */
  (function () {
    var bar = doc.querySelector('[data-arch-tabs]');
    if (!bar) return;
    var tabs = toArray(bar.querySelectorAll('[data-arch-tab]')), panels = toArray(doc.querySelectorAll('[data-arch-panel]'));
    if (!tabs.length) return;
    root.classList.add('arch-js');
    function show(id, focus) {
      var target = null;
      if (!panels.some(function (p) { return p.id === id; })) {
        // a deep link such as #press-xyz: open the panel that holds it, then bring it into view
        var el = id ? doc.getElementById(id) : null;
        var host = el && el.closest ? el.closest('[data-arch-panel]') : null;
        if (host) { target = el; id = host.id; } else id = tabs[0].getAttribute('data-arch-tab');
      }
      tabs.forEach(function (t) { var on = t.getAttribute('data-arch-tab') === id; t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1; });
      panels.forEach(function (p) { p.hidden = p.id !== id; });
      if (focus) { var cur = tabs.filter(function (t) { return t.getAttribute('data-arch-tab') === id; })[0]; if (cur) cur.focus(); }
      if (target) target.scrollIntoView({ block: 'start' });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function (e) {
        e.preventDefault();
        var id = t.getAttribute('data-arch-tab');
        if (history.replaceState) history.replaceState(null, '', '#' + id);
        show(id, false);
        bar.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
      });
      t.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        n.click(); n.focus();
      });
    });
    window.addEventListener('hashchange', function () { show(location.hash.slice(1), false); });
    show(location.hash.slice(1), false);
  })();

  /* ---------------------------------------------------------------- v3.13 Vercel Web Analytics + Speed Insights
     Loads Vercel's first-party /_vercel/* beacons on production/custom HTTPS hosts only (never on localhost or
     github.io mirrors, keeping local previews and mirrors free of 404 console noise). */
  (function () {
    var host = location.hostname || '';
    if (location.protocol !== 'https:' || !host || host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || /\.github\.io$/i.test(host)) return;
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    window.si = window.si || function () { (window.siq = window.siq || []).push(arguments); };
    ['/_vercel/insights/script.js', '/_vercel/speed-insights/script.js'].forEach(function (src) {
      if (doc.querySelector('script[src="' + src + '"]')) return;
      var s = doc.createElement('script');
      s.defer = true;
      s.src = src;
      (doc.head || doc.documentElement).appendChild(s);
    });
  })();
})();
