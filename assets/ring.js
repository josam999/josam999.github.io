/* The ring.
   - every card rides one circle, so the whole ring turns together under a finger
   - if fewer cards than projects are ever on the ring, a card picks up the next
     project at the moment it turns edge-on, where the swap cannot be seen
   - a finger drags it, and it keeps turning after the finger lifts
   - a tap opens that project
   No libraries. Pointer events cover touch, pen and mouse with the same code. */
(function () {
  var stage = document.getElementById('stage');
  var ring = document.getElementById('ring');
  if (!stage || !ring) return;

  var dataEl = document.getElementById('ring-items');
  var ITEMS = [];
  try { ITEMS = JSON.parse(dataEl.textContent) || []; } catch (err) { ITEMS = []; }

  var cards = [].slice.call(ring.querySelectorAll('.card'));
  var M = ITEMS.length || cards.length;
  var slots = 0;              // how many cards ride the ring at once; set by layout()
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var DEG_PER_PX = 0.42;      // how far a pixel of finger travel turns the ring
  var FRICTION = 0.955;       // how fast a free spin slows down
  var MAX_V = 15;             // degrees per frame, the fastest a flick can send it
  var IDLE_AFTER = 3200;      // ms of quiet before it drifts on its own
  var IDLE_SPEED = 0.045;     // degrees per frame while drifting
  var TAP_SLOP = 9;           // px of travel that still counts as a tap
  var BOOST = 60;             // px the facing card comes forward, so it always wins the front

  var rot = 0, vel = 0, dragging = false, startX = 0, startRot = 0, lastX = 0, travel = 0;
  var lastTouch = performance.now(), suppressClick = false;

  function show(card, idx) {
    var it = ITEMS[idx];
    if (!it) return;
    card.__item = idx;
    card.setAttribute('href', it.h);
    card.setAttribute('aria-label', it.n + ': ' + it.d);
    var imgs = card.querySelectorAll('.lg');
    for (var i = 0; i < imgs.length; i++) if (imgs[i].getAttribute('src') !== it.l) imgs[i].setAttribute('src', it.l);
    var ns = card.querySelectorAll('.n'), ds = card.querySelectorAll('.d');
    for (var j = 0; j < ns.length; j++) ns[j].textContent = it.n;
    for (var k = 0; k < ds.length; k++) ds[k].textContent = it.d;
  }

  // How many cards ride the ring at once. A phone cannot hold sixteen readable
  // cards around one circle without them cutting into each other, so on a narrow
  // screen only eight ride and each one picks up the project eight places further
  // on as it turns edge-on. Desktop has the width, so all sixteen ride.
  var WIDE = window.matchMedia ? window.matchMedia('(min-width:760px)') : null;
  var PHONE_SLOTS = 8;

  function layout() {
    var wide = !!(WIDE && WIDE.matches);
    var want = wide ? cards.length : Math.min(cards.length, PHONE_SLOTS);
    if (want === slots) return;
    slots = want;
    var step = 360 / slots;
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      c.__face = null;
      if (i < slots) {
        var a = Math.round(i * step * 1000) / 1000;
        c.dataset.a = String(a);
        c.style.setProperty('--a', a);
        c.style.display = '';
        show(c, i % M);
      } else {
        c.style.display = 'none';
      }
    }
  }
  layout();
  window.addEventListener('resize', layout);

  function paint() {
    ring.style.setProperty('--rot', rot.toFixed(3));
    for (var i = 0; i < slots; i++) {
      var c = cards[i];
      var a = parseFloat(c.dataset.a) || 0;
      var facing = Math.cos((a + rot) * Math.PI / 180);   // 1 = square to the viewer
      // the card turns edge-on exactly as facing crosses zero: that is where it
      // takes the next project, so the swap happens while it has no visible width
      if (c.__face !== null && c.__face > 0 && facing <= 0) show(c, (c.__item + slots) % M);
      c.__face = facing;
      var f = Math.max(0, facing);
      c.style.setProperty('--boost', (BOOST * f * f).toFixed(1) + 'px');
      c.style.setProperty('--dimA', (0.15 * (1 - facing)).toFixed(3));
      // only the face that is turned towards you is painted. Relying on backface
      // culling alone let the hidden face bleed through as a pale panel on the card.
      // paint only the face turned towards you. The face gradient is translucent, so a
      // hidden face left in the paint tree bled through as a pale plate on the card.
      var front = facing >= 0;
      if (c.__front !== front) {
        c.__front = front;
        if (!c.__fr) { c.__fr = c.querySelector('.fr'); c.__bf = c.querySelector('.bf'); }
        c.__fr.style.display = front ? '' : 'none';
        c.__bf.style.display = front ? 'none' : '';
      }
      c.style.pointerEvents = facing > 0.3 ? 'auto' : 'none';
    }
  }

  function frame(now) {
    if (!dragging) {
      if (Math.abs(vel) > 0.02) {
        rot += vel;
        vel *= FRICTION;
      } else {
        vel = 0;
        if (!reduce && now - lastTouch > IDLE_AFTER) rot -= IDLE_SPEED;
      }
    }
    paint();
    requestAnimationFrame(frame);
  }

  stage.addEventListener('pointerdown', function (e) {
    if (e.button !== undefined && e.button !== 0) return;
    dragging = true;
    startX = lastX = e.clientX;
    startRot = rot;
    travel = 0;
    vel = 0;
    lastTouch = performance.now();
    stage.classList.add('dragging');
    if (stage.setPointerCapture) { try { stage.setPointerCapture(e.pointerId); } catch (err) {} }
  });

  stage.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var dx = e.clientX - lastX;
    lastX = e.clientX;
    travel = Math.max(travel, Math.abs(e.clientX - startX));
    rot = startRot + (e.clientX - startX) * DEG_PER_PX;
    vel = dx * DEG_PER_PX;
    lastTouch = performance.now();
    e.preventDefault();
  });

  function endDrag() {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove('dragging');
    lastTouch = performance.now();
    vel = Math.max(-MAX_V, Math.min(MAX_V, vel * 1.15));
    if (travel > TAP_SLOP) {
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 400);
    }
  }

  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('pointerleave', function (e) { if (dragging && e.buttons === 0) endDrag(); });

  // a drag must not open a project when the finger lifts
  stage.addEventListener('click', function (e) {
    if (suppressClick) { e.preventDefault(); e.stopPropagation(); suppressClick = false; }
  }, true);

  // a card that is turned away must not be reachable by keyboard either
  document.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { vel = -3; lastTouch = performance.now(); }
    if (e.key === 'ArrowRight') { vel = 3; lastTouch = performance.now(); }
  });

  paint();
  requestAnimationFrame(frame);

  // a small, read-only hook so an automated test can see where the ring is
  window.__ring = { rotation: function () { return rot; }, set: function (v) { rot = v; vel = 0; lastTouch = performance.now(); }, count: function () { return slots; }, items: M,
    shown: function () { return cards.map(function (c) { return c.getAttribute('href'); }); } };
})();
