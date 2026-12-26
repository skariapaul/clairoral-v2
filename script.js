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

    var showSuccess = function (eyebrow, title, copy, keep) {
      success.querySelector('[data-success-eyebrow]').textContent = eyebrow;
      success.querySelector('[data-success-title]').innerHTML = title;
      success.querySelector('[data-success-copy]').textContent = copy;
      panel.hidden = true;
      success.hidden = false;
      if (!keep) form.reset();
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
        'Your message is waiting in a new email, filled in and addressed. Press send there and it reaches us. No email app? Write to mail@pharmascient.com. Your message is still in the form.',
        true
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
      // The form is novalidate, so the browser will not catch a mistyped address.
      // Without this an enquiry arrives that nobody can answer.
      if (!/^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(f.email.value.trim())) {
        errorNote.textContent = 'Please check your email address, so we can write back.';
        errorNote.hidden = false;
        f.email.focus();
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
   Sink layer (v56). Decorates markup that already reads correctly without it.
   Under a reduced-motion preference the water stays a still picture and the
   slides change without sliding.
   =========================================================================== */
(function () {
  'use strict';
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v) { return Math.max(0, Math.min(1, v)); };

  /* --- Water ----------------------------------------------------------------
     Tiles seen through moving water: two drifting cell patterns give the bright
     caustic net, and their slope bends the tile grid. Drawn at half size, 30
     frames a second at most, and only while it can actually be seen. */
  var FRAG = 'precision highp float;uniform vec2 r,m;uniform float t,u,s;uniform vec3 a,b;' +
    'vec2 h(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}' +
    'float w(vec2 p,float k){vec2 i=floor(p),f=p-i;float d=1.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(float(x),float(y));vec2 o=.5+.42*sin(k+6.28*h(i+g));vec2 q=g+o-f;d=min(d,dot(q,q));}return sqrt(d);}' +
    'float n(vec2 p){vec2 q=p+.12*sin(p.yx*2.1+t*.5);return min(w(q,t*.8),w(q*1.35+4.,t*1.05)+.08);}' +
    'void main(){vec2 p=(gl_FragCoord.xy/s-vec2(0.,r.y/s))/170.;p.y=-p.y;vec2 e=vec2(.05,0.);' +
    'vec2 d=(gl_FragCoord.xy-m)/s;float l=length(d);p+=normalize(d+.01)*sin(l*.055-t*7.)*exp(-l*.011)*.09*u;' +
    'float c=n(p);vec2 g=vec2(n(p+e)-c,n(p+e.yx)-c)/.05*smoothstep(.05,.3,c);' +
    'vec2 q=(p-g*.075)*1.5;vec2 k=abs(fract(q)-.5);float o=smoothstep(.462,.485,max(k.x,k.y));' +
    'float v=fract(sin(dot(floor(q),vec2(12.9,78.2)))*437.5)*.10;' +
    'vec3 z=mix(a,b,.28+v+c*.32);c=max(c,.1);z=mix(z,vec3(1.),o*.34);z+=pow(c,3.2)*vec3(.62,.66,.6);gl_FragColor=vec4(z,1.);}';
  var HUES = { aqua: [[.36, .85, .84], [.06, .60, .70]], grape: [[.50, .27, .90], [.22, .06, .52]] };

  function water(host) {
    var c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true');
    var gl = c.getContext('webgl', { antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    if (!gl) return;
    var pr = gl.createProgram();
    [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (x) {
      var sh = gl.createShader(x[0]); gl.shaderSource(sh, x[1]); gl.compileShader(sh); gl.attachShader(pr, sh);
    });
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;       // the still picture stays
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var at = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ['r', 'm', 't', 'u', 's', 'a', 'b'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    var hue = HUES[host.dataset.water] || HUES.aqua, S = .5, on = false, last = 0, time = 3, mx = 0, my = 0, stir = 0;
    host.prepend(c);
    var size = function () {
      c.width = Math.max(2, host.clientWidth * S | 0); c.height = Math.max(2, host.clientHeight * S | 0);
      gl.viewport(0, 0, c.width, c.height); draw();
    };
    var draw = function () {
      gl.uniform2f(U.r, c.width, c.height); gl.uniform2f(U.m, mx * S, c.height - my * S);
      gl.uniform1f(U.t, time); gl.uniform1f(U.u, stir); gl.uniform1f(U.s, S);
      gl.uniform3fv(U.a, hue[0]); gl.uniform3fv(U.b, hue[1]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    // Covered by the next scene counts as out of sight, though it still intersects.
    var scene = host.closest('.scene');
    var covered = function () { return scene && scene.getBoundingClientRect().bottom < innerHeight; };
    var loop = function (ts) {
      if (!on) return;
      requestAnimationFrame(loop);
      if (ts - last < 32 || covered()) return;
      time += Math.min(.1, (ts - last) / 1000); last = ts; stir *= .975; draw();
    };
    new ResizeObserver(size).observe(host);
    new IntersectionObserver(function (e) {
      var now = e[e.length - 1].isIntersecting; if (now && !on) requestAnimationFrame(loop); on = now;
    }).observe(host);
    host.addEventListener('pointermove', function (e) {
      var b = c.getBoundingClientRect(); mx = e.clientX - b.left; my = e.clientY - b.top; stir = Math.min(1, stir + .08);
    }, { passive: true });
  }
  if (!still) $$('[data-water]').forEach(water);

  /* --- The cabinet, and the routine it chooses ------------------------------- */
  var cab = $('.cabinet'), host = $('[data-routine]');
  if (cab && host) (function () {
    var root = host.closest('.routine'), hint = $('[data-hint]'), picks = $$('.pick', cab), inner = $('.cabinet-in', cab), opener = $('.opener', cab);
    var use = function (id, vb) { return '<svg viewBox="' + vb + '" aria-hidden="true"><use href="#' + id + '"/></svg>'; };
    var img = function (s, c) { return '<img class="' + (c || '') + '" src="' + ASSET + s + '.webp" alt="" draggable="false">'; };
    var ASSET = $('img', cab).getAttribute('src').replace(/[^\/]*$/, '');
    var P = {
      mint: { face: 'mint', tint: '#9adbbd', paste: '#e2fff0', pump: 'mint', steps: ['cap', 'pump', 'brush', 'done'] },
      peach: { face: 'peach', tint: '#f2aeb1', paste: '#ffe3e6', pump: 'peach', steps: ['cap', 'pump', 'brush', 'done'] },
      serum: { face: 'serum', tint: '#b8a0ea', paste: '#8a55e0', pump: 'serum', steps: ['cap', 'pump', 'brush', 'done'] },
      sonic: { face: 'sonic', tint: '#9ccbe8', paste: '#e2fff0', pump: 'mint', brush: 'sonic', steps: ['power', 'pump', 'brush', 'done'] },
      strips: { face: 'peach', tint: '#bfb4ea', paste: '#fff', steps: ['tear', 'peel', 'stick', 'done'] },
      flosser: { face: 'mint', tint: '#e8c55a', paste: '#c9f1ff', steps: ['fill', 'aim', 'jet', 'done'] }
    };
    var SAY = {
      cap: ['Pop the cap.', 'Tap it, or flick it up.'],
      pump: ['Two pumps.', 'Press the top. Then once more.'],
      power: ['Wake it up.', 'Press the button.'],
      brush: ['Now brush.', 'Rub all over the teeth and make it foam.'],
      fill: ['Fill the tank.', 'Press and hold. It takes 300&nbsp;ml.'],
      aim: ['Nozzle in.', 'Mouth first, power second. Tap the flosser.'],
      jet: ['Take aim.', 'Run the jet along the teeth.'],
      tear: ['Rip it open.', 'Tap the dotted line, or swipe across.'],
      peel: ['Peel the pair.', 'Tap each strip to lift it off the film.'],
      stick: ['Stick &rsquo;em on.', 'Drag them to the teeth, or just tap.'],
      done: ['Ready to&nbsp;go.', 'Look at you.']
    };
    // Every product signs off its own way.
    var BYE = {
      mint: ['Mint to&nbsp;be.', 'Go on, say hi to someone.'], peach: ['Just peachy.', 'Mwah.'],
      serum: ['Night out ready.', 'Purple looks good on you.'], sonic: ['All the buzz.', 'Two minutes, well spent.'],
      flosser: ['Make a splash.', 'Fresh out of the rain.'], strips: ['Say cheese.', 'One set down, six to go.']
    };
    // Shopify, Singapore store. v = variant id, c = price shown.
    var CART = 'https://nzsi14-wf.myshopify.com/cart/', SHOP = {
      mint: { n: 'SensiClair, breezy\u00a0mint', d: 'The green one. 60 g pump.', o: [['51311928770715:1', 'S$10.90']] },
      peach: { n: 'SensiClair\u00a0F, icy\u00a0peach', d: 'The pink one. 60 g pump.', o: [['51328874315931:1', 'S$9.30']] },
      serum: { n: 'Whitening Tooth Serum', d: 'The purple one. 30 ml pump.', o: [['51311510225051:1', 'S$29.90', 'Just the serum'], ['51311510225051:1,51311928148123:1', 'S$45', 'Serum + strips']] },
      strips: { n: 'Whitening Strips', d: 'Seven applications in a box.', o: [['51311928148123:1', 'S$19.90', 'Just the strips'], ['51311510225051:1,51311928148123:1', 'S$45', 'Strips + serum']] },
      sonic: { n: 'SoniClair 40000', d: 'Five modes, two-minute timer, USB-C.', o: [['51311928836251:1', 'S$59.50']], specs: 'soniclair-40000-sonic-toothbrush' },
      flosser: { n: 'Cordless Water Flosser', d: 'Five modes, 300 ml tank, USB-C.', o: [['51311928934555:1', 'S$98.80']], specs: 'cordless-water-flosser' }
    };
    var buy = $('.buy'), shown = {};
    // The phone buzzes along with the two products that buzz. Android browsers do
    // this; iPhones have no vibration for web pages, so there it is simply silent.
    // The motor, for ears: a low hum for the brush, a pulsing spray for the flosser.
    // Runs only while a finger does, fades out after, and can be switched off.
    // Browsers keep sound locked until a tap, so it is woken by the tap on the product.
    var SND = (function () {
      var A, kits = {}, k, t, z, on = true;
      try { on = localStorage.getItem('clair-buzz') !== 'off'; } catch (e) {}
      var make = function (jet) {
        var out = A.createGain(), low = A.createBiquadFilter(), osc = function (type, f, v) { var o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(low); o.start(); };
        out.gain.value = 0; out.connect(A.destination); low.type = 'lowpass'; low.frequency.value = jet ? 700 : 1150; low.connect(out);
        if (jet) {
          osc('sawtooth', 88, .75); osc('triangle', 176.6, .5);
          var n = A.createBufferSource(), b = A.createBuffer(1, A.sampleRate, A.sampleRate), d = b.getChannelData(0), band = A.createBiquadFilter(), pulse = A.createGain(), lfo = A.createOscillator(), depth = A.createGain();
          for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
          n.buffer = b; n.loop = true; band.type = 'bandpass'; band.frequency.value = 2600; band.Q.value = .7; pulse.gain.value = .5; lfo.frequency.value = 23; depth.gain.value = .42;
          lfo.connect(depth); depth.connect(pulse.gain); n.connect(band); band.connect(pulse); pulse.connect(out); n.start(); lfo.start();
        } else { osc('sawtooth', 132, 1); osc('square', 264.8, .45); osc('sawtooth', 133.4, .5); }
        return out.gain;
      };
      var api = {
        on: function () { return on; },
        wake: function (id) {
          var C = window.AudioContext || window.webkitAudioContext; if (!C || (id !== 'sonic' && id !== 'flosser')) { api.rest(); k = null; return; }
          try {
            // 'ambient' obeys the silent switch and leaves the visitor's music playing.
            if (navigator.audioSession) navigator.audioSession.type = 'ambient';
            clearTimeout(z); A = A || new C(); if (A.state !== 'running') A.resume(); k = kits[id] = kits[id] || make(id === 'flosser');
          } catch (e) { k = null; }
        },
        run: function (ms) {
          if (!on || !k) return; clearTimeout(z); if (A.state !== 'running') A.resume();
          k.setTargetAtTime(k === kits.flosser ? .15 : .11, A.currentTime, .03); clearTimeout(t); t = setTimeout(api.stop, ms);
        },
        stop: function () { clearTimeout(t); if (!A) return; for (var i in kits) { kits[i].cancelScheduledValues(A.currentTime); kits[i].setTargetAtTime(0, A.currentTime, .05); } },
        // Asleep only between runs: an iPhone may not let a mere drag wake it again.
        rest: function () { api.stop(); clearTimeout(z); z = setTimeout(function () { if (A && A.state === 'running') A.suspend(); }, 700); },
        flip: function () { on = !on; try { localStorage.setItem('clair-buzz', on ? 'on' : 'off'); } catch (e) {} if (on) api.run(260); else api.stop(); return on; }
      };
      document.addEventListener('visibilitychange', function () { if (document.hidden) api.rest(); });
      return api;
    })();
    var buzz = function (p) {
      if (!p) SND.stop(); else if (typeof p === 'number') SND.run(Math.max(p, 220));
      if (!still && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {}
    };
    // iPhones have no vibrate(). What they do have is a switch that ticks when a
    // finger flips it, so an invisible one lies under the finger: one tick per tap
    // on a power button, and a run of ticks while brushing. Does nothing elsewhere.
    /* ios-haptics v3.4.0, tijn.dev. MIT License, Copyright (c) 2025 tijn. */
    var TICK = (function () { function e(){return typeof navigator>`u`?!1:/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform===`MacIntel`&&navigator.maxTouchPoints>1}function t(t){return!!t&&typeof window<`u`&&e()}function n(){let e=document.createElement(`input`);return e.type=`checkbox`,e.setAttribute(`switch`,``),e.style.position=`absolute`,e.style.margin=`0`,e.addEventListener(`click`,e=>e.stopPropagation()),e}function r(e,t,n){let r=e.style.position,i=getComputedStyle(e).position===`static`;return i&&(e.style.position=`relative`),t.setAttribute(`aria-hidden`,`true`),t.style.position=`absolute`,t.style.inset=`0`,t.append(n),e.append(t),()=>{t.remove(),i&&e.style.position===`relative`&&(e.style.position=r)}}const i=new WeakMap;function a(){}function o(e){if(!t(e))return{trigger:a,destroy:a};let o=i.get(e);if(o)return o;let s=n();if(!(`switch`in s)||s.switch!==!0)return{trigger:a,destroy:a};let c=document.createElement(`div`);c.setAttribute(`data-haptic-drag`,``),Object.assign(c.style,{overflow:`clip`,pointerEvents:`none`,opacity:`0.01`}),s.tabIndex=-1,Object.assign(s.style,{top:`0`,left:`-14%`,width:`400%`,height:`100%`,direction:`ltr`,pointerEvents:`auto`,touchAction:`none`});let l=r(e,c,s),u=new AbortController,{signal:d}=u,f,p=0,m=!1,h=!1,g,_=0;function v(e){m=e,s.style.left=e?`-286%`:`-14%`}function y(){f?.abort(),f=void 0,window.clearTimeout(g),g=void 0}function b(e){if(!e.isTrusted||e.touches.length!==1)return;y(),cancelAnimationFrame(_),s.removeAttribute(`switch`),s.setAttribute(`switch`,``),v(s.checked),p=performance.now(),h=!1,f=new AbortController;let t={signal:f.signal,capture:!0,passive:!0};document.addEventListener(`touchstart`,y,t),document.addEventListener(`visibilitychange`,y,t),window.addEventListener(`blur`,y,t)}function x(){g=void 0,f&&(v(!m),s.getBoundingClientRect(),h=!0)}function S(){if(!f||g!==void 0)return;let e=225-(performance.now()-p);e>0?g=window.setTimeout(x,e):x()}function C(e){(!f||!h||e.type===`touchcancel`||e.touches.length)&&(e.cancelable&&e.preventDefault(),s.removeAttribute(`switch`)),y(),cancelAnimationFrame(_),_=requestAnimationFrame(()=>{s.setAttribute(`switch`,``),v(s.checked)})}s.addEventListener(`touchstart`,b,{passive:!0,signal:d}),s.addEventListener(`touchend`,C,{passive:!1,signal:d}),s.addEventListener(`touchcancel`,C,{passive:!1,signal:d});let w={trigger:S,destroy(){d.aborted||(u.abort(),y(),cancelAnimationFrame(_),l(),i.delete(e))}};return i.set(e,w),w}function s(e){if(!t(e)||e.querySelector(`:scope > [data-haptic-trigger]`))return;let i=document.createElement(`label`);i.setAttribute(`data-haptic-trigger`,``),i.style.touchAction=`manipulation`,i.style.setProperty(`-webkit-tap-highlight-color`,`transparent`);let a=n();Object.assign(a.style,{width:`1px`,height:`1px`,visibility:`hidden`}),r(e,i,a)} return { drag: o, tap: s }; })();
    var FOAM = new Image(); FOAM.src = ASSET.replace(/official\/$/, 'art/') + 'foam.webp';
    ['mint', 'peach', 'serum', 'sonic', 'night'].forEach(function (n) { new Image().src = ASSET + 'smile-' + n + '.webp'; });
    var cur = 'mint', at = 0, slides = [], track, pips;

    /* Doors: tap, press Enter, or pull either one. */
    inner.inert = true;
    var open = function () {
      if (cab.classList.contains('open')) return;
      cab.classList.remove('drag'); cab.classList.add('open'); cab.style.setProperty('--o', 1); inner.inert = false;
      hint.textContent = 'Pick one. We’ll do the rest together.';
      setTimeout(function () { picks[0].focus({ preventScroll: true }); picks[0].blur(); }, 50);
    };
    var gx = null;
    opener.addEventListener('pointerdown', function (e) { gx = e.clientX; opener.setPointerCapture(e.pointerId); });
    opener.addEventListener('pointermove', function (e) {
      if (gx === null) return;
      var o = Math.min(1, Math.abs(e.clientX - gx) / (cab.clientWidth * .42));
      if (o > .03) { cab.classList.add('drag'); cab.style.setProperty('--o', o); }
      if (o > .55) { gx = null; open(); }
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { opener.addEventListener(n, function () { if (gx !== null) { gx = null; cab.classList.remove('drag'); if (n === 'pointercancel') cab.style.setProperty('--o', 0); } }); });
    opener.addEventListener('click', open);

    picks.forEach(function (b) {
      b.addEventListener('click', function () {
        picks.forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        build(b.dataset.pick);
        scrollTo({ top: root.getBoundingClientRect().top + scrollY + Math.min(60, innerWidth * .04), behavior: still ? 'auto' : 'smooth' });
      });
    });

    /* Slides -------------------------------------------------------------------- */
    function build(id, first) {
      shown[id] = false; root.classList.remove('calm');
      cur = id; at = 0; var p = P[id];
      root.style.setProperty('--tint', p.tint); root.style.setProperty('--paste', p.paste);
      
      host.innerHTML = '<div class="track">' + p.steps.map(function (s) {
        var t = s === 'done' ? BYE[id] : SAY[s], extra = '';
        if (s === 'pump' && id === 'sonic') t = [t[0], 'It needs something minty. Press twice.'];
        if (s === 'brush' && id === 'sonic') t = [t[0], 'Glide over the teeth and let it buzz.'];
        if (s === 'brush' || s === 'jet') extra = '<div class="meter"><i></i></div><div class="row"><button type="button" class="textlike" data-auto>Do it for me</button></div>';
if (s === 'done') extra = '<div class="row"><button type="button" class="button button-ink" data-buy>Buy now</button><a class="button button-light" href="#featured">See the collection</a></div><div class="row"><button type="button" class="textlike" data-again>Pick something else</button></div>';
        return '<section class="slide slide-' + s + '" data-s="' + s + '" inert><div class="slide-text"><h2 class="shout" tabindex="-1">' + t[0] + '</h2><p>' + t[1] + '</p>' + extra + '</div><div class="act"></div></section>';
      }).join('') + '<div class="pips" role="group" aria-label="Steps">' + p.steps.map(function (s, i) { return '<button type="button" aria-label="Step ' + (i + 1) + ': ' + SAY[s][0].replace('&nbsp;', ' ').replace('&rsquo;', '’') + '">' + (i + 1) + '</button>'; }).join('') + (id === 'sonic' || id === 'flosser' ? '<button type="button" class="mute"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="currentColor" d="M4 9.5v5h3.6L12 18.5v-13L7.600 9.500Z"/><path class="loud" d="M15.500 9.200a4 4 0 0 1 0 5.600M18.200 6.500a7.800 7.800 0 0 1 0 11"/><path class="hush" d="m16 9.500 5 5m0-5-5 5"/></svg></button>' : '') + '</div></div>';
      track = $('.track', host); slides = $$('.slide', track); pips = $$('.pips button:not(.mute)', track);
      pips.forEach(function (b, i) { b.addEventListener('click', function () { SND.wake(cur); go(i); }); });
      var mute = $('.mute', track), say = function () { mute.classList.toggle('off', !SND.on()); mute.setAttribute('aria-label', SND.on() ? 'Turn the buzzing sound off' : 'Turn the buzzing sound on'); };
      if (mute) { say(); mute.addEventListener('click', function () { SND.wake(cur); SND.flip(); say(); }); }
      SND.wake(first ? '' : id);
      var again = $('[data-again]', track);
      again.addEventListener('click', function () { $('#cabinet').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); });
      $('[data-buy]', track).addEventListener('click', function () { offer(cur); });
      go(0, true);
    }
    function go(i, first) {
      at = i; if (!first) buzz(0);
      slides.forEach(function (s, k) { s.classList.toggle('now', k === i); s.classList.toggle('past', k < i); s.inert = k !== i; });
      pips.forEach(function (b, k) { if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      var s = slides[i], a = $('.act', s); a.innerHTML = ''; ACT[s.dataset.s](a, s, P[cur]); if (!still) a.querySelectorAll('.dot, .pumpbtn').forEach(TICK.tap);
      if (!first) $('h2', s).focus({ preventScroll: true });
    }
    // Moves on only if this slide is still the one showing.
    function next(s, ms) { setTimeout(function () { if (slides[at] === s && s.isConnected) go(at + 1); }, still ? 200 : ms); }
    function isSerum(p) { return p.pump === 'serum'; }
    function bottle(p, h, t) {
      var ar = p.pump === 'serum' ? '444/1425' : '321/1545', cap = p.pump === 'serum' ? 'serum-cap' : 'pump-cap';
      return '<div class="bottle" style="--ar:' + ar + ';--bh:' + h + '%;--bt:' + t + '%">' + img(p.pump + '-head', 'pump-head') + img(p.pump + '-body', 'pump-body') + img(cap, 'capimg') + '</div>';
    }

    var ACT = {
      cap: function (a, s, p) {
        a.innerHTML = bottle(p, p.pump === 'serum' ? 82 : 91, p.pump === 'serum' ? 11 : 5) + '<span class="pop-word" aria-hidden="true">Pop!</span>';
        var b = $('.bottle', a), c = document.createElement('button'), im = $('.capimg', b), y0 = null, y = 0, moved = false;
        b.insertAdjacentHTML('beforeend', '<span class="burst" aria-hidden="true">' + [0, 1, 2, 3, 4, 5, 6].map(function (k) { return '<i style="--k:' + k + '"></i>'; }).join('') + '</span>');
        c.type = 'button'; c.className = 'capbtn'; c.setAttribute('aria-label', 'Pop the cap off'); b.append(c);
        var pop = function () { if (b.classList.contains('popped')) return; im.style.transform = ''; b.style.setProperty('--cy', y + 'px'); b.classList.add('popped'); c.remove(); next(s, 1250); };
        c.addEventListener('pointerdown', function (e) { y0 = e.clientY; c.setPointerCapture(e.pointerId); im.style.transition = 'none'; });
        c.addEventListener('pointermove', function (e) { if (y0 === null) return; y = Math.min(0, e.clientY - y0); im.style.transform = 'translateY(' + y + 'px)'; if (y < -46) pop(); });
        c.addEventListener('click', pop);
      },
      pump: function (a, s, p) {
        var son = p.brush === 'sonic'; a.innerHTML = '<div class="side' + (son ? ' whole' : ' hand') + '"><span class="blob">' + img('paste-' + p.pump) + '</span>' + img('brush-' + (p.brush || p.pump)) + '</div><i class="drop"></i>' + bottle(p, isSerum(p) ? 128 : 150, 9);
        var b = $('.bottle', a), side = $('.side', a), blob = $('.blob', a), drop = $('.drop', a), n = 0, busy = false;
        $('.capimg', b).remove();
        var serum = p.pump === 'serum', nx = serum ? .24 : .115, ny = serum ? .075 : .066;
        // Brush and bottle are drawn to nearly one scale. The brush is the longest thing
        // here, so it is sized first, to the room there is; the bottle follows from it.
        var lay = function () {
          var W = a.clientWidth, H = a.clientHeight, ox = a.offsetLeft, slim = matchMedia('(max-aspect-ratio: 1/1), (max-width: 760px)').matches;
          var ar = serum ? 444 / 1425 : 321 / 1545, lean = slim ? 48 : 25, rad = lean / 57.3, tall = son ? 370 / 3310 : 190 / 1163, tip = son ? .942 : .913, ratio = (serum ? 1.3 : 1.12) * (son ? 1.12 : 1);
          var left = W * (slim ? .77 : .74), most = slim ? (H + 14) * (serum ? .88 : .97) : H * (serum ? 1 : 1.14), bh = most, x, w, k;
          for (k = 0; k < 4; k++) { x = left - bh * ar / 2 + bh * ar * nx - bh * .012; w = Math.min(bh * ratio, (x + ox - (slim ? 16 : (ox + W) * .27)) / Math.cos(rad) / tip, slim ? (H + 6 - Math.max(0, H + 14 - bh) * .4 - bh * (ny + .13)) / (Math.sin(rad) * tip + Math.cos(rad) * tall) : 1e4); bh = Math.min(most, Math.max(w / ratio * (slim ? 1.12 : 1), most * (slim ? .8 : .7))); }
          var top = slim ? Math.max(0, (H + 14 - bh) * .4) : Math.max(0, H * 1.13 - bh), y = top + bh * ny, fall = bh * .13;
          b.style.cssText += ';left:' + left + 'px;height:' + bh + 'px;top:' + top + 'px';
          side.style.cssText = 'width:' + w + 'px;height:' + w * tall + 'px;left:' + (x - w * tip) + 'px;top:' + (y + fall) + 'px;rotate:' + -lean + 'deg';
          drop.style.left = x + 'px'; drop.style.top = y + 'px'; drop.style.setProperty('--fall', fall + 'px');
        };
        lay(); new ResizeObserver(lay).observe(a);
        var c = document.createElement('button'); c.type = 'button'; c.className = 'pumpbtn'; c.setAttribute('aria-label', 'Press the pump'); b.append(c);
        c.addEventListener('click', function () {
          if (busy || n > 1) return; busy = true; n++;
          b.classList.add('press'); drop.classList.remove('go'); void drop.offsetWidth; drop.classList.add('go');
          setTimeout(function () { b.classList.remove('press'); }, 240);
          setTimeout(function () { blob.classList.add(n > 1 ? 'two' : 'one'); side.classList.add('hit'); setTimeout(function () { side.classList.remove('hit'); }, 160); busy = false; }, still ? 20 : 360);
          $('.slide-text p', s).textContent = n > 1 ? 'Perfect.' : 'One more.';
          if (n > 1) { b.classList.add('done-press'); next(s, 1300); }
        });
      },
      power: function (a, s) {
        a.innerHTML = '<div class="device" style="--ar:370/3310;--tilt:8deg">' + img('float-sonic-hd') + '<button type="button" class="dot" style="left:49.6%;top:67.6%;--dotc:#4aa8ee" aria-label="Turn the brush on"></button></div>';
        $('.dot', a).addEventListener('click', function () { SND.wake(cur); var d = this; d.style.visibility = 'hidden'; d.disabled = true; setTimeout(function () { d.remove(); }, 400); $('.device', a).classList.add('on'); $('.slide-text p', s).textContent = 'Bzzzzz.'; buzz(1200); next(s, 1300); });
      },
      fill: function (a, s) {
        a.innerHTML = '<div class="device" style="--ar:408/1500">' + img('float-flosser') + '<span class="water"><i></i></span><button type="button" class="tank" aria-label="Hold to fill the water tank"></button></div><span class="ml"><b>0</b><small> ml</small></span>';
        var t = $('.tank', a), w = $('.water', a), n = $('.ml b', a), v = 0, on = false, last;
        var tick = function (ts) { if (!on) return; v = Math.min(1, v + (last ? ts - last : 0) / 1500); last = ts; w.style.setProperty('--fill', v); n.textContent = Math.round(v * 300); if (v >= 1) { on = false; t.remove(); $('.slide-text p', s).textContent = 'Full.'; next(s, 900); } else requestAnimationFrame(tick); };
        var start = function () { if (!on && v < 1) { on = true; last = 0; requestAnimationFrame(tick); } }, stop = function () { on = false; };
        t.addEventListener('pointerdown', start); ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (e) { t.addEventListener(e, stop); });
        t.addEventListener('contextmenu', function (e) { e.preventDefault(); });
        t.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); start(); } });
      },
      aim: function (a, s) {
        a.innerHTML = mirror('') + '<div class="device" style="--ar:408/1500;height:74%;left:84%;top:88%;--tilt:-14deg;z-index:3">' + img('float-flosser') + '<button type="button" class="dot" style="left:23%;top:36.6%;width:190%;height:70%;margin:-35% -95%" aria-label="Move the nozzle to the mouth"></button></div>';
        var d = $('.device', a), b = $('.dot', a), p = $('.slide-text p', s), n = 0; b.style.setProperty('--dotc', 'transparent');
        b.addEventListener('click', function () {
          if (!n++) { d.style.left = '62%'; d.style.top = '86%'; p.textContent = 'Good. Now press the power button.'; b.style.cssText = 'left:23%;top:36.6%;--dotc:#fff'; b.setAttribute('aria-label', 'Turn the flosser on'); }
          else { b.style.visibility = 'hidden'; b.disabled = true; setTimeout(function () { b.remove(); }, 400); d.classList.add('on'); p.textContent = 'Here we go.'; buzz(800); next(s, 900); }
        });
      },
      brush: function (a, s, p) { scrub(a, s, p, false); },
      jet: function (a, s, p) { scrub(a, s, p, true); },
      tear: function (a, s) {
        a.innerHTML = '<div class="sachet"><span class="in">' + img('strip-top') + img('strip-low') + '</span><i class="main"></i><i class="end"></i><button type="button" class="tear" aria-label="Tear the sachet open"></button></div>';
        var k = $('.sachet', a), t = $('.tear', a), x0 = null, rip = function () { if (k.classList.contains('torn')) return; k.classList.add('torn'); t.remove(); $('.slide-text p', s).textContent = 'Rrrrip.'; next(s, 1700); };
        t.addEventListener('pointerdown', function (e) { x0 = [e.clientX, e.clientY]; t.setPointerCapture(e.pointerId); });
        t.addEventListener('pointermove', function (e) { if (x0 && Math.hypot(e.clientX - x0[0], e.clientY - x0[1]) > 60) rip(); });
        t.addEventListener('click', rip);
      },
      peel: function (a, s) {
        a.innerHTML = '<div class="card"><button type="button" aria-label="Peel the straight strip">' + img('strip-top') + '</button><button type="button" aria-label="Peel the shaped strip">' + img('strip-low') + '</button></div>';
        var n = 0; $$('button', a).forEach(function (b) { b.addEventListener('click', function () { if (b.classList.contains('off')) return; b.classList.add('off'); n++; $('.slide-text p', s).textContent = n > 1 ? 'Sticky fingers.' : 'And the other one.'; if (n > 1) next(s, 900); }); });
      },
      stick: function (a, s) {
        a.innerHTML = mirror(worn('')) + '<button type="button" class="loose" aria-label="Stick the straight strip on the top teeth">' + img('strip-top') + '</button><button type="button" class="loose" aria-label="Stick the shaped strip on the bottom teeth">' + img('strip-low') + '</button>';
        var w = $$('.worn img', a), n = 0, zone = $('.mirror', a);
        $$('.loose', a).forEach(function (b, i) {
          var g = null, moved = false, on = function () { if (b.classList.contains('stuck')) return; b.classList.add('stuck'); w[i].classList.add('on'); n++; $('.slide-text p', s).textContent = n > 1 ? 'Smooth them down. Perfect.' : 'One more to go.'; if (n > 1) next(s, 1300); };
          b.addEventListener('pointerdown', function (e) { g = [e.clientX, e.clientY]; moved = false; b.setPointerCapture(e.pointerId); });
          b.addEventListener('pointermove', function (e) { if (!g) return; var x = e.clientX - g[0], y = e.clientY - g[1]; if (Math.hypot(x, y) > 8) moved = true; b.style.translate = x + 'px ' + y + 'px'; });
          b.addEventListener('pointerup', function (e) { g = null; if (!moved) return; var r = zone.getBoundingClientRect(); if (e.clientY < r.top + r.height * .74 && e.clientY > r.top && e.clientX > r.left && e.clientX < r.right) on(); else b.style.translate = ''; });
          b.addEventListener('pointercancel', function () { g = null; b.style.translate = ''; });
          b.addEventListener('click', function () { if (!moved) on(); moved = false; });
        });
      },
      done: function (a, s) {
        END[cur](a, s); var id = cur;
        // The offer comes up by itself at the end of every run; the button brings it back.
        // If the routine is scrolled out of view it waits, then opens when it is back.
        if (shown[id]) return;
        var ask = function () {
          if (slides[at] !== s || !s.isConnected || shown[id]) return;
          var r = root.getBoundingClientRect();
          if (!buy.open && r.top < innerHeight * .5 && r.bottom > innerHeight * .4) offer(id); else setTimeout(ask, 400);
        };
        setTimeout(ask, { strips: 6200, mint: 4200 }[id] || 3000);
      }
    };

    function face(n, c) { return '<img class="face ' + (c || '') + '" src="' + ASSET + 'smile-' + n + '.webp" alt="" draggable="false">'; }
    function who(c) { return face(P[cur].face, c); }
    function mirror(x, f) { return '<div class="mirror">' + (f || who()) + x + '</div>'; }
    function worn(c) { return '<div class="worn">' + ['top', 'low'].map(function (k) { return '<img class="' + c + '" src="' + ASSET + 'smile-strip-' + k + '.webp" alt="" draggable="false">'; }).join('') + '</div>'; }
    var END = {
      // Warm breath on the glass, and a finger to write in it.
      mint: function (a) {
        a.innerHTML = mirror('<div class="glass"><svg class="fog" viewBox="0 0 1420 1000" aria-hidden="true"><defs><radialGradient id="breath"><stop stop-color="#fff" stop-opacity=".95"/><stop offset=".55" stop-color="#f1f8f6" stop-opacity=".84"/><stop offset="1" stop-color="#f1f8f6" stop-opacity="0"/></radialGradient><mask id="finger"><path fill="#fff" d="M0 0h1420v1000H0z"/><g fill="none" stroke="#000" stroke-width="52" stroke-linecap="round" stroke-linejoin="round"><path class="write" style="--w:1.9s" pathLength="1" d="M560 300c-6 150-10 280-14 420"/><path class="write" style="--w:2.5s" pathLength="1" d="M550 610c40-90 150-110 160-10 4 40 0 80-2 126"/><path class="write" style="--w:3.1s" pathLength="1" d="M860 520c-4 70-6 130-6 202"/><path class="write" style="--w:3.6s" pathLength="1" d="M866 392l2 8"/></g></mask></defs><ellipse mask="url(#finger)" cx="710" cy="520" rx="690" ry="470" fill="url(#breath)"/></svg></div>', who('settle')) +
          [[2, 70, 21, .3, -24], [80, 4, 17, .9, 38], [84, 78, 14, 1.5, 160]].map(function (k) { return '<img class="leaf" src="' + ASSET + 'mint-leaf.webp" alt="" style="--x:' + k[0] + '%;--y:' + k[1] + '%;--z:' + k[2] + '%;--w:' + k[3] + 's;--q:' + k[4] + 'deg">'; }).join('');
      },
      // Leans in, leaves a mark.
      peach: function (a) { a.innerHTML = mirror('<img class="print" src="' + ASSET + 'kiss-mark.webp" alt="">', '<div class="zoomer">' + who('lean') + '</div>'); },
      // Somebody hits the lights.
      serum: function (a) {
        a.innerHTML = mirror('<div class="glass"><i class="beam" style="--c:#ff4fc4;--w:0s"></i><i class="beam" style="--c:#4fd0ff;--w:-1.6s"></i>' + [[12, 18, 9, 0], [78, 12, 13, .7], [88, 58, 8, 1.3], [6, 62, 12, 1.9], [30, 82, 7, .4]].map(function (k, i) { return '<i class="bokeh" style="--x:' + k[0] + '%;--y:' + k[1] + '%;--z:' + k[2] + '%;--w:' + k[3] + 's;--c:' + (i % 2 ? '#5fd6ff99' : '#ff7ad199') + '"></i>'; }).join('') + '</div>', who() + face('night', 'night'));
      },
      // A trace of the buzz, running right across the glass.
      sonic: function (a) {
        buzz([220, 90, 220, 90, 420, 140, 220, 90, 220, 90, 420]);
        var d = 'M0 50'; for (var i = 1; i <= 360; i++) { var u = i % 120 / 120; d += 'L' + i * 10 + ' ' + (50 + Math.sin(u * 6.2832 * 13) * 40 * Math.pow(Math.abs(Math.sin(u * 6.2832 * 1.5)), 1.4) * (.55 + .45 * Math.sin(u * 6.2832 * 4))).toFixed(1); }
        a.innerHTML = '<i class="wave" style="--w:0s"></i><i class="wave" style="--w:.8s"></i><i class="wave" style="--w:1.6s"></i>' + mirror('<div class="glass"><span class="scope"><svg viewBox="0 0 3600 100" preserveAspectRatio="none" aria-hidden="true"><path fill="none" stroke="#1c0f1e" stroke-opacity=".45" stroke-width="7" vector-effect="non-scaling-stroke" d="' + d + '"/><path fill="none" stroke="#fff" stroke-width="3" vector-effect="non-scaling-stroke" d="' + d + '"/></svg></span></div>', who() + who('ghost') + who('ghost'));
      },
      // A sheet of water down the glass, then the drops it leaves.
      flosser: function (a) {
        a.innerHTML = mirror('<div class="glass"><i class="wet"></i>' + [[18, 2.6, 1.6], [34, 1.8, 3.1], [57, 2.9, 2.2], [71, 2, 4], [84, 2.4, 2.9]].map(function (k) { return '<i class="run" style="--x:' + k[0] + '%;--z:' + k[1] + '%;--w:' + k[2] + 's"></i>'; }).join('') + '<i class="sheet-w"></i></div>');
      },
      // Half an hour in two seconds, strips off, picture taken.
      strips: function (a, s) {
        a.innerHTML = mirror(worn('on') + '<i class="flash"></i>', who()) + '<span class="clock"><b>30:00</b></span><span class="snap"><div>' + who() + '</div><b>#clairoral</b></span>';
        var c = $('.clock', a), b = $('b', c), t0 = performance.now(), p = $('.slide-text p', s), last = p.textContent; p.textContent = 'Thirty minutes. We’ll skip ahead.';
        (function run(ts) {
          if (!c.isConnected) return; var k = Math.min(1, Math.max(0, ts - t0 - 500) / (still ? 1 : 2200)), left = Math.round((1 - k) * 1800);
          c.style.setProperty('--t', 1 - k); b.textContent = Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2);
          if (k < 1) return requestAnimationFrame(run);
          c.classList.add('gone'); $$('.worn img', a).forEach(function (x, i) { setTimeout(function () { x.classList.add('fall'); }, i * 220); });
          setTimeout(function () { $('.flash', a).classList.add('go'); $('.snap', a).classList.add('go'); p.textContent = last; }, 1150);
        })(t0);
      }
    };

    /* The offer ------------------------------------------------------------------- */
    function offer(id) {
      var o = SHOP[id], go = $('.buy-go', buy); shown[id] = true; buzz(0); SND.rest(); root.classList.add('calm');
      buy.style.setProperty('--tint', P[id].tint);
      $('.buy-art', buy).innerHTML = '<span class="pick-art">' + $('[data-pick=' + id + '] .pick-art', cab).innerHTML + '</span>';
      $('#buy-name').textContent = o.n; $('.buy-what', buy).textContent = o.d;
      $('.buy-opts', buy).innerHTML = o.o.length < 2 ? '<strong class="only">' + o.o[0][1] + '</strong>' : o.o.map(function (x, i) { return '<label><input type="radio" name="buy" value="' + x[0] + '"' + (i ? '' : ' checked') + '><span>' + x[2] + '</span><strong>' + x[1] + '</strong></label>'; }).join('');
      var sp = $('.buy-specs', buy); sp.hidden = !o.specs; if (o.specs) sp.href = 'products/' + o.specs + '/#specs';
      go.href = CART + o.o[0][0];
      if (!buy.open) buy.showModal();
    }
    buy.addEventListener('change', function (e) { $('.buy-go', buy).href = CART + e.target.value; });
    $('.buy-x', buy).addEventListener('click', function () { buy.close(); });
    buy.addEventListener('click', function (e) { if (e.target === buy) { var r = buy.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) buy.close(); } });

    /* Brushing: wherever the brush rubs, foam stays. Ten spots along each row,
       and every spot wants a few passes. The jet sprays water the same way. */
    function scrub(a, s, p, jet) {
      a.innerHTML = mirror('<div class="mouth"><div class="scrub"><canvas></canvas></div></div>');
      var z = $('.scrub', a), c = $('canvas', z), g = c.getContext('2d'), tool = document.createElement('div'), meter = $('.meter', s), W, H, D = Math.min(2, devicePixelRatio || 1);
      tool.className = 'tool ' + (jet ? 'jet' : 'brush') + (cur === 'sonic' || jet ? ' buzz' : '');
      tool.innerHTML = jet ? img('float-flosser') : img('tool-' + (p.brush || p.pump)); if (jet) tool.style.height = '120%'; z.append(tool);
      var bed = document.createElement('canvas'), top = document.createElement('canvas'), film = document.createElement('canvas'), fg = film.getContext('2d'), bg = bed.getContext('2d'), tg = top.getContext('2d'), made = 0, skin = null, foam = [], drops = [], spots = [], x = 0, y = 0, lx = null, ly, live = true, going = false, hums = jet || cur === 'sonic', hum = 0, total;
      for (var r = 0; r < 2; r++) for (var i = 0; i < 9; i++) { var u = (i - 4) / 4; spots.push({ x: .5 + u * (r ? .162 : .234), y: r ? .565 - u * u * .045 : .475 - u * u * .036, n: 0 }); }
      total = spots.length * 5;
      var fit = function () { W = z.clientWidth; H = z.clientHeight; [[c, g], [bed, bg], [top, tg], [film, fg]].forEach(function (k) { k[0].width = W * D; k[0].height = H * D; k[1].setTransform(D, 0, 0, D, 0, 0); }); if (lx === null) hand ? place(W * (W < 560 ? .62 : .42), H * .93) : place(W * .8, H * .86); paint(0); };
      var whole = !jet && p.brush === 'sonic'; if (whole) tool.classList.add('whole');
      // The hand brush swings as it moves, so its whole handle stays on the slide.
      var hand = !jet; if (hand && !whole) tool.classList.add('hand');
      var lean = function (nx, ny) {
        var b = z.getBoundingClientRect(), o = s.getBoundingClientRect(), k = W / (b.width || 1), L = tool.offsetHeight * .92, far = (o.right - b.left) * k - nx - W * .03, low = (o.bottom - b.top) * k - ny - H * .12;
        var most = Math.asin(Math.max(0, Math.min(1, far / L))) * 57.3, least = Math.acos(Math.max(0, Math.min(1, low / L))) * 57.3;
        return least > most ? (least + most) / 2 : Math.max(least, Math.min(most, 42));
      };
      var place = function (nx, ny) { x = nx; y = ny; tool.style.transform = hand ? 'translate(' + x + 'px,' + y + 'px) rotate(' + -lean(x, y).toFixed(1) + 'deg) translate(-50%,-' + (whole ? 5.6 : 8.8) + '%)' : jet ? 'translate(' + (x - H * .06) + 'px,' + y + 'px) rotate(-10deg)' : 'translate(' + x + 'px,' + y + 'px) ' + (whole ? 'rotate(-48deg) translate(-50%,-5.6%)' : 'rotate(-38deg) translate(-50%,-15%)'); };
      // Foam is one body with a surface: soft dabs build its shape, lather fills it,
      // and each dab leaves a little light above and shade below. Dabs are drawn
      // live while they swell, then stamped down, so a mouthful stays cheap.
      var dab = function (g, x, y, r, c0, c1) { var h = g.createRadialGradient(x, y, r * .1, x, y, r); h.addColorStop(0, c0); h.addColorStop(g === tg || c0 !== '#fff' ? .2 : .9, c0); h.addColorStop(1, c1); g.fillStyle = h; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
      var dot = function (g, q, k) { var r = q.r * k; dab(g, q.x, q.y, r, '#fff', '#fff0'); };
      var relief = function (g, q, k) { var r = q.r * k; if (!q.bed) return; dab(g, q.x + r * .1, q.y + r * .55, r * .8, 'rgba(96,116,140,.11)', 'rgba(96,116,140,0)'); dab(g, q.x - r * .18, q.y - r * .3, r * .62, 'rgba(255,255,255,.42)', 'rgba(255,255,255,0)'); };
      var paint = function () {
        if (!W || !H) { going = false; return; }
        g.clearRect(0, 0, W, H); var now = performance.now(), more = false;
        foam = foam.filter(function (q) { if (now - q.at < 260) return more = true; dot(bg, q, 1); relief(tg, q, 1); return false; });
        var size = function (q) { return Math.max(.05, 1 - Math.pow(1 - Math.max(0, now - q.at) / 260, 3)); };
        if (made && FOAM.complete && FOAM.naturalWidth) {
          g.drawImage(bed, 0, 0, W, H); foam.forEach(function (q) { dot(g, q, size(q)); });
          g.globalCompositeOperation = 'source-atop'; g.drawImage(top, 0, 0, W, H); foam.forEach(function (q) { relief(g, q, size(q)); });
          // 'multiply' alone would also paint outside the foam, so the lather is cut to its shape first.
          fg.globalCompositeOperation = 'copy'; fg.drawImage(c, 0, 0, W, H); fg.globalCompositeOperation = 'source-in';
          skin = skin || fg.createPattern(FOAM, 'repeat'); skin.setTransform(new DOMMatrix().scale(Math.max(200, W * .42) / 512)); fg.fillStyle = skin; fg.fillRect(0, 0, W, H);
          g.globalCompositeOperation = 'multiply'; g.drawImage(film, 0, 0, W, H); g.globalCompositeOperation = 'source-atop';
          g.globalAlpha = .1; g.fillStyle = p.paste; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        }
        drops = drops.filter(function (q) { q.x += q.vx; q.y += q.vy; q.vy += .35; return q.y < H + 20 && --q.life; });
        g.lineCap = 'round'; drops.forEach(function (q) {
          if (q.m) return dab(g, q.x, q.y, q.m * (1.6 - q.life / 16), 'rgba(255,255,255,' + q.life / 130 + ')', 'rgba(255,255,255,0)');
          g.strokeStyle = q.c; g.lineWidth = q.r; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - q.vx * 2.6, q.y - q.vy * 2.6); g.stroke();
        });
        going = more || drops.length > 0; if (going) requestAnimationFrame(paint);
      };
      var kick = function () { if (!going) { going = true; requestAnimationFrame(paint); } };
      var move = function (nx, ny) {
        if (!live) return;
        nx = Math.max(0, Math.min(W, nx)); ny = Math.max(0, Math.min(H, ny));
        if (lx === null) { lx = nx; ly = ny; }
        var d = Math.hypot(nx - lx, ny - ly); place(nx, ny);
        // Topped up while the hand keeps moving, so it stops soon after the hand does.
        if (hums && d > 1 && performance.now() - hum > 110) { hum = performance.now(); buzz(170); if (tick) tick.trigger(); }
        if (d < W * .015) return; lx = nx; ly = ny;
        var on = Math.abs(nx / W - .5) < .34 && Math.abs(ny / H - .52) < .18, rad = W * (jet ? .098 : .104), k;
        if (on) for (k = 0; k < (jet ? 14 : 8); k++) {
          if (jet) drops.push({ x: nx, y: ny, vx: (Math.random() - .5) * 13, vy: -1 - Math.random() * 8, r: .5 + Math.random() * Math.random() * W * .004, life: k ? 45 : 16, c: k % 3 ? '#ffffff8c' : '#d3efff80', m: k ? 0 : W * .035 });
          else if (made < 900) { made++; var lay = k < 4; foam.push({ bed: lay, x: nx + (Math.random() - .5) * W * .13, y: ny + (Math.random() - .5) * W * .09, r: W * (lay ? .034 + Math.random() * .026 : .004 + Math.random() * .011), at: performance.now() }); }
        }
        kick();
        spots.forEach(function (q) { if (q.n < 5 && Math.hypot(q.x * W - nx, q.y * H - ny) < rad) q.n++; });
        var v = spots.reduce(function (t, q) { return t + q.n; }, 0) / total; meter.style.setProperty('--m', v);
        if (v > .93) finish();
      };
      var finish = function () {
        if (!live) return; live = false; if (hums) buzz(0); if (tick) setTimeout(tick.destroy, 1500); meter.style.setProperty('--m', 1); $('.slide-text p', s).textContent = jet ? 'Splash.' : 'That’s foam. Rinse!';
        setTimeout(function () { z.classList.add('rinse'); }, still ? 0 : 650); next(s, 1700);
      };
      var tick = hums && !still ? TICK.drag(z) : null;
      // Fingers are followed by touch as well, in case the switch swallows pointer events.
      if (tick) z.addEventListener('touchmove', function (e) { var b = z.getBoundingClientRect(), t = e.touches[0]; if (t) move((t.clientX - b.left) * W / b.width, (t.clientY - b.top) * H / b.height); }, { passive: true });
      z.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse' && !e.buttons && e.pressure === 0) return; var b = z.getBoundingClientRect(); move((e.clientX - b.left) * W / b.width, (e.clientY - b.top) * H / b.height); });
      z.addEventListener('pointerdown', function (e) { var b = z.getBoundingClientRect(); lx = null; move(e.clientX - b.left, e.clientY - b.top); });
      $('[data-auto]', s).addEventListener('click', function () {
        SND.wake(cur);
        this.disabled = true; var t0 = performance.now();
        (function run(ts) { if (!live || !s.isConnected || slides[at] !== s) return; var k = (ts - t0) / 2600, row = k % 1 < .5 ? .465 : .555, u = Math.sin(k * 14); if (k > 4) return finish(); move(W * (.5 + .27 * u), H * (row - .036 * u * u + .025 * Math.cos(k * 31))); requestAnimationFrame(run); })(t0);
      });
      fit(); new ResizeObserver(function () { if (z.clientWidth !== W || z.clientHeight !== H) fit(); }).observe(z);
    }
    build('mint', true);
  })();

  /* --- Rise on arrival ------------------------------------------------------ */
  $$('.product-card, .feature-card, .related-card, .sg-store, .sg-note, .shelf li').forEach(function (el) {
    if (el.getBoundingClientRect().top > innerHeight) el.setAttribute('data-rise', '');
  });
  var risers = $$('[data-rise]');
  if ('IntersectionObserver' in window && !still) {
    var rise = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); rise.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    risers.forEach(function (el) { rise.observe(el); });
  } else risers.forEach(function (el) { el.classList.add('is-in'); });

  /* --- Everything tied to scroll position, in one pass ---------------------- */
  var header = $('.site-header'), lastY = scrollY, lathers = $$('.lather'), pack = $('[data-pack]'), dock = $('.dock'), ask = $('.ask'), shelf = $('.shelf');
  function onScroll() {
    var y = scrollY, vh = innerHeight;
    if (header && Math.abs(y - lastY) > 6) {
      header.classList.toggle('is-away', y > lastY && y > 260 && !$('.main-nav-open')); lastY = y;
    }
    if (dock) dock.hidden = shelf.getBoundingClientRect().top > vh * .3 || ask.getBoundingClientRect().top < vh * .75;
    if (still) return;
    lathers.forEach(function (l, i) { l.style.setProperty('--slide', ((i % 2 ? -1 : 1) * y * .12).toFixed(1)); });
    if (pack) { var b = pack.getBoundingClientRect(); pack.style.setProperty('--p', clamp((vh * .15 - b.top) / (b.height - vh * 1.15)).toFixed(3)); }
  }
  var queued = false, queue = function () { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; onScroll(); }); } };
  addEventListener('scroll', queue, { passive: true }); addEventListener('resize', queue); onScroll();
})();
