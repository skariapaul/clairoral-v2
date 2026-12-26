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
   Sink layer (v56). Decorates markup that already reads correctly without it.
   Under a reduced-motion preference the water stays a still picture, the
   scenes are a plain stack and the pouch arrives packed.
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

  /* --- Things you can move: floating packs, polaroids ----------------------- */
  $$('.floats img, .polaroids li').forEach(function (el) {
    var x = 0, y = 0, sx, sy;
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
    el.addEventListener('pointerdown', function (e) {
      if (e.button || (el.matches('li') && e.pointerType !== 'mouse')) return;
      sx = e.clientX - x; sy = e.clientY - y; el.classList.add('held'); el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', function (e) {
      if (!el.classList.contains('held')) return;
      x = e.clientX - sx; y = e.clientY - sy;
      el.style.setProperty('--dx', x + 'px'); el.style.setProperty('--dy', y + 'px');
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { el.addEventListener(n, function () { el.classList.remove('held'); }); });
  });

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
  var header = $('.site-header'), lastY = scrollY, lathers = $$('.lather'), pack = $('[data-pack]'), dock = $('.dock'), ask = $('.ask');
  function onScroll() {
    var y = scrollY, vh = innerHeight;
    if (header && Math.abs(y - lastY) > 6) {
      header.classList.toggle('is-away', y > lastY && y > 260 && !$('.main-nav-open')); lastY = y;
    }
    if (dock) dock.hidden = $('.wall').getBoundingClientRect().top > vh * .4 || ask.getBoundingClientRect().top < vh * .75;
    if (still) return;
    lathers.forEach(function (l, i) { l.style.setProperty('--slide', ((i % 2 ? -1 : 1) * y * .12).toFixed(1)); });
    if (pack) { var b = pack.getBoundingClientRect(); pack.style.setProperty('--p', clamp((vh * .15 - b.top) / (b.height - vh * 1.15)).toFixed(3)); }
  }
  var queued = false, queue = function () { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; onScroll(); }); } };
  addEventListener('scroll', queue, { passive: true }); addEventListener('resize', queue); onScroll();
})();
