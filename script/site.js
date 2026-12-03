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

  // ----- Home page: game tiles play their video (nothing loads until it is needed) -----
  // Mouse: on hover. Touch: when the tile is well into view, one at a time.
  var canHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var saveData = navigator.connection && navigator.connection.saveData;
  function tileVideo(shot) {
    var video = null;
    return {
      play: function () {
        if (!video) {
          video = document.createElement('video');
          video.src = shot.getAttribute('data-hover-video');
          video.muted = true; video.loop = true; video.playsInline = true;
          video.setAttribute('muted', ''); video.setAttribute('playsinline', '');
          video.setAttribute('aria-hidden', 'true');
          video.addEventListener('playing', function () { shot.classList.add('is-playing'); });
          shot.appendChild(video);
        }
        var p = video.play(); if (p && p.catch) p.catch(function () {});
      },
      stop: function () {
        shot.classList.remove('is-playing');
        if (video) video.pause();
      }
    };
  }
  var hoverShots = document.querySelectorAll('[data-hover-video]');
  if (hoverShots.length && !reduceMotion && canHover) {
    hoverShots.forEach(function (shot) {
      var tile = shot.closest('.work-tile') || shot;
      var tv = tileVideo(shot), timer = null;
      function start() { timer = setTimeout(tv.play, 120); } // ignore the pointer just passing over
      function stop() { clearTimeout(timer); tv.stop(); }
      tile.addEventListener('mouseenter', start);
      tile.addEventListener('mouseleave', stop);
      tile.addEventListener('focusin', start);
      tile.addEventListener('focusout', function (e) { if (!tile.contains(e.relatedTarget)) stop(); });
    });
  } else if (hoverShots.length && !reduceMotion && !saveData && 'IntersectionObserver' in window) {
    var current = null;
    var players = new Map();
    hoverShots.forEach(function (shot) { players.set(shot, tileVideo(shot)); });
    var tio = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var tv = players.get(entry.target);
        if (entry.isIntersecting) {
          if (current && current !== tv) current.stop();
          current = tv; tv.play();
        } else {
          tv.stop();
          if (current === tv) current = null;
        }
      });
    }, { threshold: 0.75 });
    hoverShots.forEach(function (shot) { tio.observe(shot); });
  }

  // ----- Hero reel on touch screens: swipeable, drifts on its own until touched -----
  var reel = document.querySelector('.reel');
  if (reel && !canHover && !reduceMotion && window.requestAnimationFrame) {
    reel.classList.add('is-swipe');
    var pos = 0, lastSet = -1, lastT = 0, idleUntil = 0, onScreen = true, raf = 0;
    function tick(t) {
      raf = 0;
      if (!onScreen || document.hidden) return;
      var half = reel.scrollWidth / 2;            // the track holds every image twice
      var speed = half / 70;                       // same pace as the desktop animation
      var dt = lastT ? Math.min(t - lastT, 100) / 1000 : 0;
      lastT = t;
      if (lastSet >= 0 && Math.abs(reel.scrollLeft - lastSet) > 2) {
        pos = reel.scrollLeft;                     // the visitor moved it: follow, then wait
        idleUntil = t + 2500;
      }
      if (t >= idleUntil && half > reel.clientWidth) {
        pos += speed * dt;
        if (pos >= half) pos -= half;
        reel.scrollLeft = pos;
      }
      lastSet = reel.scrollLeft;
      raf = requestAnimationFrame(tick);
    }
    function wake() { if (!raf) { lastT = 0; raf = requestAnimationFrame(tick); } }
    reel.addEventListener('touchstart', function (e) { idleUntil = (e.timeStamp || performance.now()) + 2500; }, { passive: true });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { onScreen = entries[0].isIntersecting; if (onScreen) wake(); }).observe(reel);
    }
    document.addEventListener('visibilitychange', wake);
    wake();
  }

  // ----- Floating "Email me" on phones: after the hero buttons, until the contact section -----
  var fab = document.querySelector('[data-fab-email]');
  var heroActions = document.querySelector('[data-hero-actions]');
  var contact = document.getElementById('contact');
  if (fab && heroActions && contact && 'IntersectionObserver' in window) {
    var pastHero = false, atContact = false;
    function updateFab() {
      var show = pastHero && !atContact;
      fab.classList.toggle('is-shown', show);
      fab.setAttribute('aria-hidden', show ? 'false' : 'true');
      fab.tabIndex = show ? 0 : -1;
    }
    new IntersectionObserver(function (entries) {
      var e = entries[0];
      pastHero = !e.isIntersecting && e.boundingClientRect.top < 0;
      updateFab();
    }).observe(heroActions);
    new IntersectionObserver(function (entries) {
      atContact = entries[0].isIntersecting;
      updateFab();
    }, { rootMargin: '0px 0px -20% 0px' }).observe(contact);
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
