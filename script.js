/* Clair Oral Care — progressive enhancement only.
   Every product card and every link works with this file absent; nothing here
   creates content, it only filters, toggles and decorates. */
(function () {
  'use strict';

  /* --- Sticky header state ------------------------------------------------ */
  var header = document.querySelector('.site-header');
  if (header) {
    var onScroll = function () {
      header.classList.toggle('site-header-scrolled', window.scrollY > 12);
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* --- Mobile menu -------------------------------------------------------- */
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.querySelector('.main-nav');
  if (toggle && nav) {
    nav.id = nav.id || 'primary-nav';
    toggle.setAttribute('aria-controls', nav.id);

    var setMenu = function (open) {
      nav.classList.toggle('main-nav-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };

    toggle.addEventListener('click', function () {
      setMenu(!nav.classList.contains('main-nav-open'));
    });

    // Tapping a destination should close the menu behind it.
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) setMenu(false);
    });

    addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('main-nav-open')) {
        setMenu(false);
        toggle.focus();
      }
    });
  }

  /* --- Range filter -------------------------------------------------------
     Cards stay in the DOM; only their `hidden` attribute changes, so the full
     catalogue remains readable to crawlers and to anyone without JS.
     ------------------------------------------------------------------------ */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.category-row [data-filter]'));
  var cards = Array.prototype.slice.call(document.querySelectorAll('.product-card[data-category]'));
  var counter = document.querySelector('[data-range-count]');
  var total = cards.length;

  if (tabs.length && cards.length) {
    var apply = function (filter, label) {
      var shown = 0;
      cards.forEach(function (card) {
        var match = filter === 'all' || card.dataset.category === filter;
        card.hidden = !match;
        if (match) shown++;
      });

      tabs.forEach(function (tab) {
        var active = tab.dataset.filter === filter;
        tab.classList.toggle('category-active', active);
        tab.setAttribute('aria-selected', String(active));
      });

      if (counter) {
        counter.textContent = filter === 'all'
          ? 'Showing all ' + total + ' products'
          : 'Showing ' + shown + ' of ' + total + ' products — ' + label;
      }
    };

    // The count badge lives in a nested <span>; strip it for the label.
    var labelOf = function (tab) {
      var span = tab.querySelector('span');
      return tab.textContent.replace(span ? span.textContent : '', '').trim();
    };

    // The filter strip scrolls sideways on a phone - 892px of tabs in a 390px
    // window - so an active filter set from the URL can sit off-screen with no
    // sign the page is filtered at all. Bring it into view.
    var revealTab = function (tab) {
      if (tab.scrollIntoView) tab.scrollIntoView({ block: 'nearest', inline: 'center' });
    };

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var grid = document.querySelector('.product-grid');
        var run = function () {
          apply(tab.dataset.filter, labelOf(tab));
          // Deep in the list, a shorter result would otherwise sit above the fold.
          if (grid.getBoundingClientRect().top < 0) grid.scrollIntoView({ behavior: 'instant' });
        };
        if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { run(); return; }
        // Named only for the length of the change, so cards glide to their new places.
        cards.forEach(function (c) {
          c.classList.add('is-in');
          c.style.viewTransitionName = 'card-' + c.id; c.style.viewTransitionClass = 'card';
        });
        document.startViewTransition(run).finished.finally(function () {
          cards.forEach(function (c) { c.style.viewTransitionName = c.style.viewTransitionClass = ''; });
        });
      });
    });

    // Links elsewhere on the site point here with a category in the hash
    // (range.html#whitening), so honour it on load and on hash change.
    var applyHash = function () {
      var wanted = location.hash.replace('#', '');
      if (!wanted) return;
      var tab = tabs.filter(function (t) { return t.dataset.filter === wanted; })[0];
      if (tab) { apply(tab.dataset.filter, labelOf(tab)); revealTab(tab); return; }

      // The nav ribbon also links to single products (range.html#cr310). A card
      // the current filter has hidden cannot be scrolled to, so clear the filter
      // and go to it ourselves - the browser already gave up on a hidden target.
      var card = document.getElementById(wanted);
      if (card && card.classList.contains('product-card')) {
        apply('all', 'All products');
        card.scrollIntoView();
      }
    };
    applyHash();
    addEventListener('hashchange', applyHash);

    // Left/right arrows move between filters, per the tablist pattern.
    document.querySelector('.category-row').addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var i = tabs.indexOf(document.activeElement);
      if (i === -1) return;
      e.preventDefault();
      var next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      next.click();
    });
  }

  /* --- Reveal on scroll ---------------------------------------------------
     The original ran every reveal on page load, so anything below the fold had
     already finished animating by the time it was scrolled to. Deferring to an
     observer means each block animates when it actually arrives.
     ------------------------------------------------------------------------ */
  var reveals = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  var reveal = function (el) { el.classList.add('is-revealed'); };
  var inView = function (el) {
    var r = el.getBoundingClientRect();
    return r.top < (innerHeight || 0) && r.bottom > 0;
  };

  // Anything already on screen reveals synchronously. Content must never be
  // left at opacity 0 waiting on a callback that may not run — a throttled or
  // never-composited tab would otherwise render an empty hero.
  reveals.forEach(function (el) { if (inView(el)) reveal(el); });

  var pending = reveals.filter(function (el) { return !el.classList.contains('is-revealed'); });

  if (pending.length && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        reveal(entry.target);
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });

    pending.forEach(function (el) { io.observe(el); });
  } else {
    pending.forEach(reveal);
  }

  // Failsafe: whatever state the observer is in, nothing stays hidden past load.
  addEventListener('load', function () {
    reveals.forEach(function (el) { if (inView(el)) reveal(el); });
  });

  /* --- Product zoom -------------------------------------------------------
     Each card's arrow is a link to its own image file, so with this script
     absent the browser just opens the picture. Here we intercept it and show
     the image over the page instead.
     ------------------------------------------------------------------------ */
  var zoom = document.getElementById('zoom');

  if (zoom) {
    var zoomImg = zoom.querySelector('[data-zoom-image]');
    var zoomCap = zoom.querySelector('[data-zoom-caption]');
    var zoomThumbs = zoom.querySelector('[data-zoom-thumbs]');
    var zoomClose = zoom.querySelector('.zoom-close');
    var zoomOpener = null;
    var shots = [];
    var at = 0;

    var showShot = function (i) {
      at = (i + shots.length) % shots.length;
      zoomImg.src = shots[at];
      Array.prototype.forEach.call(zoomThumbs.children, function (b, n) {
        b.classList.toggle('is-current', n === at);
        b.setAttribute('aria-current', n === at ? 'true' : 'false');
      });
    };

    var closeZoom = function () {
      zoom.hidden = true;
      zoomImg.removeAttribute('src');
      document.body.style.overflow = '';
      if (zoomOpener) zoomOpener.focus();
    };

    document.addEventListener('click', function (e) {
      var trigger = e.target.closest('[data-zoom]');
      if (!trigger) return;
      e.preventDefault();
      zoomOpener = trigger;

      // The card's own picture first, then any others listed for this product.
      var more = (trigger.getAttribute('data-zoom-more') || '')
        .split('|').filter(function (v) { return v; });
      shots = [trigger.getAttribute('href')].concat(more);

      zoomImg.alt = trigger.getAttribute('data-zoom-alt') || '';
      // The label reads "View <product> larger"; the product is the middle of it.
      zoomCap.textContent = (trigger.getAttribute('aria-label') || '')
        .replace(/^View\s+/, '').replace(/\s+larger$/, '');

      // One picture needs no picker.
      zoomThumbs.innerHTML = '';
      zoomThumbs.hidden = shots.length < 2;
      if (shots.length > 1) {
        shots.forEach(function (src, n) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'zoom-thumb';
          b.setAttribute('aria-label', 'Picture ' + (n + 1) + ' of ' + shots.length);
          b.innerHTML = '<img src="' + src + '" alt="">';
          b.addEventListener('click', function () { showShot(n); });
          zoomThumbs.appendChild(b);
        });
      }

      showShot(0);
      zoom.hidden = false;
      document.body.style.overflow = 'hidden';
      zoomClose.focus();
    });

    zoom.addEventListener('click', function (e) {
      // Only a hit on the backdrop itself, or the close button, dismisses it -
      // clicks on the picture bubble up from a descendant.
      if (e.target === zoom || e.target.closest('.zoom-close')) closeZoom();
    });

    addEventListener('keydown', function (e) {
      if (zoom.hidden) return;
      if (e.key === 'Escape') { closeZoom(); return; }
      if (shots.length < 2) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); showShot(at + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); showShot(at - 1); }
    });
  }

  /* --- Enquiry modal ------------------------------------------------------
     The form posts to Formspree, which forwards it to whichever inbox the form
     is pointed at in their dashboard. The id below is the tail of the endpoint
     and is public by design - it ships in the source of every Formspree site.
     Change where mail lands in the dashboard, not here.

     If the post fails, the form falls back to composing the message in the
     visitor's own mail client, so nothing typed is lost. Every trigger also
     keeps its own mailto: href, so with this file absent the links still reach
     mail@pharmascient.com - just without the fields.
     ------------------------------------------------------------------------ */
  var FORMSPREE_ID = 'xbgrojql';
  var canPost = FORMSPREE_ID !== 'PASTE_FORM_ID' && FORMSPREE_ID !== '';

  var modal = document.getElementById('enquiry');
  var triggers = Array.prototype.slice.call(document.querySelectorAll('[data-enquiry]'));

  if (modal && triggers.length) {
    var form = modal.querySelector('.enquiry-form');
    var panel = modal.querySelector('[data-enquiry-form]');
    var success = modal.querySelector('[data-enquiry-success]');
    var errorNote = modal.querySelector('[data-form-error]');
    var topic = form.elements.topic;
    var lastFocused = null;

    var openModal = function (preset, product) {
      lastFocused = document.activeElement;
      panel.hidden = false;
      success.hidden = true;
      errorNote.hidden = true;
      modal.hidden = false;
      document.body.style.overflow = 'hidden';
      if (preset) {
        Array.prototype.forEach.call(topic.options, function (o, i) {
          if (o.text === preset) topic.selectedIndex = i;
        });
      }
      // Opened from a product page, the form should already know which product.
      if (product) form.elements.query.value = 'About the ' + product + ': ';
      form.elements.name.focus();
    };

    var closeModal = function () {
      modal.hidden = true;
      document.body.style.overflow = '';
      if (lastFocused) lastFocused.focus();
    };

    triggers.forEach(function (t) {
      t.addEventListener('click', function (e) {
        e.preventDefault();
        openModal(t.dataset.enquiry, t.dataset.enquiryProduct);
      });
    });

    modal.addEventListener('click', function (e) {
      // The backdrop is the modal element itself; clicks inside the panel bubble
      // up from a descendant, so only a direct hit should close it.
      if (e.target === modal || e.target.closest('.modal-close, [data-enquiry-close]')) closeModal();
    });

    addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) closeModal();
    });

    // Keep tabbing inside the dialog while it is open.
    modal.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var focusable = modal.querySelectorAll('button, input, select, textarea, a[href]');
      var visible = Array.prototype.filter.call(focusable, function (el) {
        return el.offsetParent !== null;
      });
      if (!visible.length) return;
      var first = visible[0], last = visible[visible.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    var showSuccess = function (eyebrow, title, copy) {
      success.querySelector('[data-success-eyebrow]').textContent = eyebrow;
      success.querySelector('[data-success-title]').innerHTML = title;
      success.querySelector('[data-success-copy]').textContent = copy;
      panel.hidden = true;
      success.hidden = false;
      form.reset();
    };

    // Fallback for a missing form id or a failed post: hand the filled-in
    // message to the visitor's own mail client instead of losing it.
    var handToMailClient = function (f) {
      var body = [
        'Name: ' + f.name.value.trim(),
        'Email: ' + f.email.value.trim(),
        'Phone: ' + (f.phone.value.trim() || '—'),
        'Enquiry type: ' + topic.value,
        '',
        f.query.value.trim(),
        '',
        '— sent from clairoral.com'
      ].join('\r\n');

      location.href = 'mailto:mail@pharmascient.com'
        + '?subject=' + encodeURIComponent('Clair Oral Care — ' + topic.value)
        + '&body=' + encodeURIComponent(body);

      showSuccess(
        'Over to your mail app',
        'Nearly<br><em>there.</em>',
        'Your message is waiting in a new email, filled in and addressed. Press send there and it reaches us.'
      );
    };

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = form.elements;
      var submit = form.querySelector('.form-submit');

      if (!f.name.value.trim() || !f.email.value.trim() || !f.query.value.trim()) {
        errorNote.textContent = 'Please fill in your name, email and question.';
        errorNote.hidden = false;
        (!f.name.value.trim() ? f.name
          : !f.email.value.trim() ? f.email : f.query).focus();
        return;
      }
      errorNote.hidden = true;

      if (!canPost || typeof fetch !== 'function') { handToMailClient(f); return; }

      var payload = new FormData(form);
      payload.append('_subject', 'Clair Oral Care — ' + topic.value);

      submit.disabled = true;
      var label = submit.firstChild;
      var wording = label.nodeValue;
      label.nodeValue = 'Sending… ';

      fetch('https://formspree.io/f/' + FORMSPREE_ID, {
        method: 'POST',
        body: payload,
        headers: { Accept: 'application/json' }
      }).then(function (res) {
        if (!res.ok) throw new Error('Formspree replied ' + res.status);
        showSuccess(
          'Message sent',
          'Thank<br><em>you.</em>',
          'Thank you for your enquiry. We will get back to you shortly at the address you gave.'
        );
      }).catch(function () {
        // The details are still in the fields, so nothing typed is lost.
        handToMailClient(f);
      }).then(function () {
        submit.disabled = false;
        label.nodeValue = wording;
      });
    });
  }
})();

/* --- Colourway preview on hover --------------------------------------------
   Cards whose markup says their extra shots are colourways (data-variant-kind)
   cycle through them while the pointer is over the card. A second image is
   stacked over the first and cross-faded, rather than swapping src on one image,
   so the change reads as a dissolve instead of a flicker.

   Skipped entirely on touch, where there is no hover to trigger it, and under a
   reduced-motion preference. The variants are already on the page as zoom shots,
   so this costs no new assets - only the decode, deferred until first hover. */
(function () {
  if (!window.matchMedia) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  Array.prototype.forEach.call(document.querySelectorAll('.product-card'), function (card) {
    var trigger = card.querySelector('[data-variant-kind="colour"]');
    if (!trigger) return;

    var shots = [trigger.getAttribute('href')]
      .concat((trigger.getAttribute('data-zoom-more') || '').split('|'))
      .filter(function (s) { return s; });
    if (shots.length < 2) return;

    var base = card.querySelector('.official-product-image');
    if (!base) return;

    var layer = base.cloneNode(false);
    layer.className = base.className + ' variant-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.setAttribute('alt', '');
    layer.removeAttribute('loading');
    /* The base image carries the shared name for the page transition; a copy of
       it would be a duplicate, which invalidates the whole transition. */
    layer.style.viewTransitionName = 'none';
    base.parentNode.insertBefore(layer, base.nextSibling);

    var at = 0, timer = null, warmed = false;

    function warm() {
      if (warmed) return;
      warmed = true;
      shots.forEach(function (s) { var im = new Image(); im.src = s; });
    }

    function step() {
      at = (at % (shots.length - 1)) + 1;      // the variants only, never back to the base
      var next = shots[at];
      var probe = new Image();
      probe.onload = function () {
        layer.src = next;
        layer.classList.add('is-on');
      };
      probe.src = next;
    }

    card.addEventListener('mouseenter', function () {
      warm();
      if (timer) return;
      step();
      timer = setInterval(step, 1100);
    });

    card.addEventListener('mouseleave', function () {
      clearInterval(timer);
      timer = null;
      at = 0;
      layer.classList.remove('is-on');
    });
  });
})();

/* --- Shared-element page transition ----------------------------------------
   The pack morphs from its card on the range page into the picture on the
   product page: both get the same view-transition-name, so the browser treats
   them as one element moving rather than two swapping.

   The product page declares its name in CSS - one element. The range page names
   only the card being clicked: declaring all nineteen up front would work, but
   view-transition-name forces containment on each, and those cards already carry
   contain: paint. No reason to hold nineteen permanent containment contexts to
   animate one.

   pageswap fires with the outgoing snapshot still to be taken, which is exactly
   when the name has to be in place. Browsers without it navigate as before. */
(function () {
  var grid = document.querySelector('.product-grid');
  if (!grid || !('startViewTransition' in document)) return;

  var named = null;
  function clear() {
    if (!named) return;
    named.style.viewTransitionName = '';
    named = null;
  }

  addEventListener('pageswap', function (e) {
    if (!e.viewTransition || !e.activation || !e.activation.entry) return;
    var to = e.activation.entry.url;
    var card = null;
    Array.prototype.some.call(grid.querySelectorAll('.product-card'), function (c) {
      var link = c.querySelector('.product-card-info a[href]');
      if (link && to.indexOf(link.getAttribute('href')) !== -1) { card = c; return true; }
      return false;
    });
    if (!card) return;
    var img = card.querySelector('.official-product-image:not(.variant-layer)');
    if (!img) return;
    named = img;
    img.style.viewTransitionName = 'prod-' + card.id;
  });

  /* Coming back through history the page is restored from bfcache with the name
     still set, which would leave one card containment-bound for no reason. */
  addEventListener('pagereveal', clear);
  addEventListener('pageshow', clear);
})();

/* ===========================================================================
   Fluid layer (v55). Everything here decorates markup that already reads
   correctly without it. Under a reduced-motion preference the colour fields
   paint a single still frame and nothing is pinned, drifting or scrubbed.
   =========================================================================== */
(function () {
  'use strict';
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v) { return Math.max(0, Math.min(1, v)); };

  /* --- Colour field --------------------------------------------------------
     One small fragment shader: three colours folded through each other. It is
     drawn at a quarter of the size and scaled up - it has no edges to lose -
     capped at 30 frames a second, and stopped while off screen. */
  var FRAG = 'precision mediump float;uniform vec2 r,m;uniform float t;uniform vec3 a,b,c;' +
    'void main(){vec2 p=gl_FragCoord.xy/r.y;vec2 q=p*1.5;' +
    'vec2 d=p-m;float k=exp(-dot(d,d)*7.);q+=d*k*1.3;' +
    'for(int i=1;i<5;i++){float f=float(i);' +
    'q.x+=.55/f*sin(f*1.5*q.y+t*.32+f*1.7);q.y+=.5/f*cos(f*1.4*q.x-t*.27+f*2.3);}' +
    'float u=.5+.5*sin(q.x*1.5+q.y*.6);float v=.5+.5*cos(q.y*1.7-q.x*.5+1.);' +
    'vec3 o=mix(a,b,smoothstep(.35,1.,u)*.85);o=mix(o,c,smoothstep(.45,1.,v)*.8);' +
    'gl_FragColor=vec4(o,1.);}';
  var rgb = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); };
  var palette = function (s) { return s.split(',').map(rgb); };

  function fluid(canvas, colors) {
    var gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) { canvas.remove(); return null; }
    var prog = gl.createProgram();
    [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (s) {
      var sh = gl.createShader(s[0]); gl.shaderSource(sh, s[1]); gl.compileShader(sh); gl.attachShader(prog, sh);
    });
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return null; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var at = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ['r', 'm', 't', 'a', 'b', 'c'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

    var now = colors.map(function (c) { return c.slice(); }), goal = colors;
    var mouse = [.8, .5], aim = [.8, .5], on = false, last = 0, time = 8, raf = 0;
    var size = function () {
      canvas.width = Math.max(2, canvas.clientWidth / 4 | 0); canvas.height = Math.max(2, canvas.clientHeight / 4 | 0);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    var draw = function () {
      for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) now[i][j] += (goal[i][j] - now[i][j]) * (still ? 1 : .09);
      mouse[0] += (aim[0] - mouse[0]) * .06; mouse[1] += (aim[1] - mouse[1]) * .06;
      gl.uniform2f(U.r, canvas.width, canvas.height); gl.uniform2f(U.m, mouse[0], mouse[1]); gl.uniform1f(U.t, time);
      gl.uniform3fv(U.a, now[0]); gl.uniform3fv(U.b, now[1]); gl.uniform3fv(U.c, now[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    var loop = function (ts) {
      if (!on) return;
      raf = requestAnimationFrame(loop);
      if (ts - last < 32) return;
      time += Math.min(.1, (ts - last) / 1000) * 1.1; last = ts; draw();
    };
    new ResizeObserver(function () { size(); draw(); }).observe(canvas);
    if (!still) {
      new IntersectionObserver(function (e) {
        on = e[e.length - 1].isIntersecting; cancelAnimationFrame(raf);
        if (on) raf = requestAnimationFrame(loop);
      }).observe(canvas);
      canvas.parentNode.addEventListener('pointermove', function (e) {
        var b = canvas.getBoundingClientRect();
        aim = [(e.clientX - b.left) / b.height, 1 - (e.clientY - b.top) / b.height];
      }, { passive: true });
    }
    return { to: function (c) { goal = c; if (still) draw(); } };
  }
  $$('canvas[data-fluid]').forEach(function (c) { fluid(c, palette(c.dataset.fluid)); });

  /* --- Header steps aside on the way down, returns on the way up ----------- */
  var header = $('.site-header'), lastY = scrollY;

  /* --- Rise on arrival ----------------------------------------------------- */
  $$('.product-card, .feature-card, .review, .related-card, .sg-store, .sg-note').forEach(function (el) {
    if (el.getBoundingClientRect().top > innerHeight) el.setAttribute('data-rise', '');
  });
  var risers = $$('[data-rise]');
  if ('IntersectionObserver' in window && !still) {
    var rise = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); rise.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    risers.forEach(function (el) { rise.observe(el); });
  } else risers.forEach(function (el) { el.classList.add('is-in'); });

  /* --- Statement, one word at a time --------------------------------------- */
  var words = [], statement = $('[data-words]');
  if (statement && !still) {
    var parts = statement.textContent.split(' ');
    statement.textContent = '';
    parts.forEach(function (w, i) {
      var s = document.createElement('span'); s.textContent = w;
      if (i) statement.append(' ');
      statement.append(s); words.push(s);
    });
  }

  /* --- The stage ------------------------------------------------------------ */
  var stage = $('.fx-stage'), panels = $$('.fx-panel'), current = -1, field, pin, tabs = [];
  if (stage && !still && innerHeight > 520) {
    pin = $('.fx-stage-pin'); stage.classList.add('is-live');
    var schemes = panels.map(function (p) { return palette(p.dataset.colors); });
    field = fluid($('.fluid', pin), schemes[0]);
    var nav = $('.fx-stage-nav'); nav.hidden = false; tabs = $$('button', nav);
    var goTo = function (i) {
      var run = stage.offsetHeight - innerHeight;
      scrollTo({ top: stage.getBoundingClientRect().top + scrollY + run * (i + .5) / panels.length, behavior: 'smooth' });
    };
    tabs.forEach(function (b, i) { b.addEventListener('click', function () { goTo(i); }); });
    // Every panel stays readable to assistive tech, so focus must bring its own into view.
    panels.forEach(function (p, i) { p.addEventListener('focusin', function () { if (i !== current) goTo(i); }); });
  }
  function showPanel(i) {
    if (i === current) return;
    current = i;
    panels.forEach(function (p, n) {
      p.classList.toggle('is-active', n === i); p.classList.toggle('is-past', n < i); p.classList.toggle('is-next', n > i);
    });
    tabs.forEach(function (b, n) { b.setAttribute('aria-current', String(n === i)); });
    pin.classList.toggle('is-dark', panels[i].hasAttribute('data-dark'));
    var c = palette(panels[i].dataset.colors);
    if (field) field.to(c); else pin.style.background = panels[i].dataset.colors.split(',')[0];
  }

  /* --- Violet over yellow ---------------------------------------------------- */
  var mix = $('#mix'), mixArt = $('.fx-mix-art'), mixHeld = false;
  if (mix) {
    var setMix = function () { mixArt.style.setProperty('--mix', mix.value / 100); };
    mix.addEventListener('input', function () { mixHeld = true; setMix(); });
    setMix();
  }

  /* --- Everything tied to scroll position, in one pass --------------------- */
  var bloom = $('.fx-bloom'), site = $('.clair-site'), tones = $$('[data-tone]', site).filter(function (e) { return e !== site; });
  function onScroll() {
    var y = scrollY, vh = innerHeight;
    if (header && Math.abs(y - lastY) > 6) {
      header.classList.toggle('is-away', y > lastY && y > 260 && !$('.main-nav-open'));
      lastY = y;
    }
    if (tones.length) {
      var tone = tones[0].dataset.tone;
      tones.forEach(function (s) { if (s.getBoundingClientRect().top < vh * .6) tone = s.dataset.tone; });
      site.dataset.tone = tone;
    }
    if (still) return;
    if (bloom) bloom.style.setProperty('--p', clamp((vh * .78 - bloom.getBoundingClientRect().top) / (vh * .7)).toFixed(3));
    if (words.length) {
      var b = statement.getBoundingClientRect();
      var n = clamp((vh * .82 - b.top) / (b.height + vh * .3)) * words.length;
      words.forEach(function (w, i) { w.classList.toggle('on', i < n); });
    }
    if (pin) {
      var s = stage.getBoundingClientRect();
      var f = clamp(-s.top / (s.height - vh)) * panels.length;
      var i = Math.min(panels.length - 1, Math.floor(f));
      showPanel(i);
      panels[i].style.setProperty('--drift', ((f - i) * 2 - 1).toFixed(3));
    }
    if (mix && !mixHeld) {
      var m = mixArt.getBoundingClientRect();
      mix.value = clamp((vh * .8 - m.top) / (vh * .75)) * 88; setMix();
    }
  }
  var queued = false;
  var queue = function () { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; onScroll(); }); } };
  addEventListener('scroll', queue, { passive: true }); addEventListener('resize', queue);
  onScroll();

  /* --- Ticker: drifts, and leans into the scroll ---------------------------- */
  var track = $('.fx-ticker-track');
  if (track && !still) {
    var items = $$('li', track);
    for (var k = 0; k < 2; k++) items.forEach(function (li) {
      var c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); $('a', c).tabIndex = -1; track.append(c);
    });
    var x = 0, push = 0, ty = scrollY, prev = 0, seen = false, hold = false;
    new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; if (seen) { prev = 0; ty = scrollY; requestAnimationFrame(tick); } }).observe(track.parentNode);
    track.addEventListener('pointerenter', function () { hold = true; });
    track.addEventListener('pointerleave', function () { hold = false; });
    track.addEventListener('focusin', function () { hold = true; x = 0; });
    track.addEventListener('focusout', function () { hold = false; });
    var tick = function (ts) {
      if (!seen) return;
      var dt = prev ? Math.min(.05, (ts - prev) / 1000) : 0; prev = ts;
      push += ((scrollY - ty) * 9 - push) * .08; ty = scrollY;
      var w = track.scrollWidth / 3;
      x -= (hold ? 0 : 60 + push) * dt;
      x = ((x % w) - w) % w;
      track.style.transform = 'translate3d(' + x + 'px,0,0)';
      requestAnimationFrame(tick);
    };
  }

  /* --- Category rail: native scroller, plus buttons and mouse drag ----------- */
  var rail = $('.fx-rail');
  if (rail) {
    var rn = $('.fx-rail-nav'), rb = $$('button', rn); rn.hidden = false;
    var stepBy = function (d) { rail.scrollBy({ left: d * Math.min(rail.clientWidth * .7, 720), behavior: still ? 'auto' : 'smooth' }); };
    rb[0].addEventListener('click', function () { stepBy(-1); }); rb[1].addEventListener('click', function () { stepBy(1); });
    var ends = function () { rb[0].disabled = rail.scrollLeft < 8; rb[1].disabled = rail.scrollLeft > rail.scrollWidth - rail.clientWidth - 8; };
    rail.addEventListener('scroll', ends, { passive: true }); addEventListener('resize', ends); ends();
    var from = null, start = 0;
    rail.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse' && !e.button) { from = e.clientX; start = rail.scrollLeft; } });
    addEventListener('pointermove', function (e) {
      if (from === null) return;
      if (Math.abs(e.clientX - from) > 6) rail.classList.add('is-drag');
      if (rail.classList.contains('is-drag')) rail.scrollLeft = start - (e.clientX - from);
    });
    addEventListener('pointerup', function () { from = null; setTimeout(function () { rail.classList.remove('is-drag'); }); });
    rail.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }
})();
