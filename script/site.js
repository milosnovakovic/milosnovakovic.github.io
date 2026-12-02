// Shared behaviour for every page. No dependencies.
(function () {
  var root = document.documentElement;

  // ----- Theme toggle (dark by default) -----
  var toggle = document.querySelector('[data-theme-toggle]');
  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    if (toggle) {
      toggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
      toggle.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
    }
  }
  applyTheme(root.getAttribute('data-theme') || 'dark');
  if (toggle) {
    toggle.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { localStorage.setItem('theme', next); } catch (e) {}
    });
  }

  // ----- Mobile menu -----
  var menuBtn = document.querySelector('[data-menu-button]');
  var menu = document.getElementById('mobile-menu');
  if (menuBtn && menu) {
    function setMenu(open) {
      menu.hidden = !open;
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    menuBtn.addEventListener('click', function () { setMenu(menu.hidden); });
    menu.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  }

  // ----- Current section highlight in nav (home page) -----
  var navLinks = document.querySelectorAll('[data-nav] a[href^="#"]');
  if (navLinks.length && 'IntersectionObserver' in window) {
    var byId = {};
    navLinks.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (a) { a.removeAttribute('aria-current'); });
        var link = byId[entry.target.id];
        if (link) link.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(byId).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) io.observe(el);
    });
  }

  // ----- Footer year -----
  document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  // ----- Muted inline promo videos: play only while on screen, never with reduced motion -----
  var inlineVideos = document.querySelectorAll('video[data-inline-video]');
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (inlineVideos.length && !reduceMotion && 'IntersectionObserver' in window) {
    var vio = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var v = entry.target;
        if (entry.isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else v.pause();
      });
    }, { threshold: 0.35 });
    inlineVideos.forEach(function (v) { v.preload = 'metadata'; vio.observe(v); });
  }

  // "Watch trailer" buttons open the video item of their gallery
  document.querySelectorAll('[data-lb-open]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var link = document.querySelector('[data-gallery="' + btn.getAttribute('data-lb-open') + '"] a[data-lb="video"]');
      if (link) link.click();
    });
  });

  // ----- Home page: game tiles play their video on hover (mouse only, nothing loads until then) -----
  var canHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (canHover && !reduceMotion) {
    document.querySelectorAll('[data-hover-video]').forEach(function (shot) {
      var tile = shot.closest('.work-tile') || shot;
      var video = null, timer = null;
      function start() {
        timer = setTimeout(function () {
          if (!video) {
            video = document.createElement('video');
            video.src = shot.getAttribute('data-hover-video');
            video.muted = true; video.loop = true; video.playsInline = true;
            video.setAttribute('aria-hidden', 'true');
            video.addEventListener('playing', function () { shot.classList.add('is-playing'); });
            shot.appendChild(video);
          }
          var p = video.play(); if (p && p.catch) p.catch(function () {});
        }, 120); // ignore the pointer just passing over
      }
      function stop() {
        clearTimeout(timer);
        shot.classList.remove('is-playing');
        if (video) video.pause();
      }
      tile.addEventListener('mouseenter', start);
      tile.addEventListener('mouseleave', stop);
      tile.addEventListener('focusin', start);
      tile.addEventListener('focusout', function (e) { if (!tile.contains(e.relatedTarget)) stop(); });
    });
  }

  // ----- Lightbox for galleries -----
  var items = Array.prototype.slice.call(document.querySelectorAll('[data-gallery] a[data-lb]'));
  if (!items.length || typeof HTMLDialogElement !== 'function') return;

  var dlg = document.createElement('dialog');
  dlg.className = 'lb';
  dlg.setAttribute('aria-label', 'Image viewer');
  dlg.innerHTML =
    '<div class="lb-stage" data-stage></div>' +
    '<p class="absolute bottom-4 left-0 right-0 text-center text-sm text-white/70" data-caption></p>' +
    '<button class="lb-btn right-4 top-4" data-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
    '<button class="lb-btn left-3 top-1/2 -translate-y-1/2" data-prev aria-label="Previous"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 5l-7 7 7 7"/></svg></button>' +
    '<button class="lb-btn right-3 top-1/2 -translate-y-1/2" data-next aria-label="Next"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5l7 7-7 7"/></svg></button>';
  document.body.appendChild(dlg);

  var stage = dlg.querySelector('[data-stage]');
  var caption = dlg.querySelector('[data-caption]');
  var group = [], index = 0;

  function show(i) {
    index = (i + group.length) % group.length;
    var a = group[index];
    stage.innerHTML = '';
    var media;
    if (a.dataset.lb === 'video') {
      media = document.createElement('video');
      media.src = a.getAttribute('href');
      media.controls = true;
      media.autoplay = true;
      media.playsInline = true;
    } else {
      media = document.createElement('img');
      media.src = a.getAttribute('href');
      media.alt = (a.querySelector('img') || {}).alt || '';
    }
    stage.appendChild(media);
    caption.textContent = (a.dataset.title ? a.dataset.title + '  ' : '') + (index + 1) + ' / ' + group.length;
    var multi = group.length > 1;
    dlg.querySelector('[data-prev]').hidden = !multi;
    dlg.querySelector('[data-next]').hidden = !multi;
  }

  items.forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      group = Array.prototype.slice.call(a.closest('[data-gallery]').querySelectorAll('a[data-lb]'));
      show(group.indexOf(a));
      dlg.showModal();
    });
  });

  dlg.querySelector('[data-close]').addEventListener('click', function () { dlg.close(); });
  dlg.querySelector('[data-prev]').addEventListener('click', function () { show(index - 1); });
  dlg.querySelector('[data-next]').addEventListener('click', function () { show(index + 1); });
  stage.addEventListener('click', function (e) { if (e.target === stage) dlg.close(); });
  dlg.addEventListener('close', function () { stage.innerHTML = ''; });
  dlg.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
  });

  // Swipe on touch screens
  var x0 = null;
  dlg.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  dlg.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
    x0 = null;
  });
})();
