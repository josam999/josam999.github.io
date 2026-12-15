/* Page motion: everything below only touches transform and opacity, so a weak
   phone keeps its frames. Scroll work is rAF-throttled and the reveal observer
   drops each element as soon as it has shown itself. */
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var doc = document.documentElement;

  function ready() { document.body.classList.add('ready'); }
  if (document.readyState === 'complete' || document.readyState === 'interactive') requestAnimationFrame(ready);
  else window.addEventListener('DOMContentLoaded', function () { requestAnimationFrame(ready); });

  // reveal on scroll, staggered inside each group
  var items = [].slice.call(document.querySelectorAll('.reveal'));
  if (reduce || !('IntersectionObserver' in window)) {
    for (var i = 0; i < items.length; i++) items[i].classList.add('in');
  } else {
    var io = new IntersectionObserver(function (entries) {
      for (var k = 0; k < entries.length; k++) {
        var e = entries[k];
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
    for (var j = 0; j < items.length; j++) io.observe(items[j]);
  }

  // header progress line
  var prog = document.getElementById('prog');
  var heroIn = document.getElementById('heroIn');
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      var y = window.pageYOffset || doc.scrollTop;
      var max = Math.max(1, doc.scrollHeight - window.innerHeight);
      var p = y / max; if (p < 0) p = 0; if (p > 1) p = 1;
      if (prog) prog.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      if (heroIn && !reduce) {
        var hero = heroIn.parentNode;
        var h = hero.offsetHeight || 1;
        if (y < h) heroIn.style.transform = 'translate3d(0,' + (y * 0.06).toFixed(1) + 'px,0)';
        else if (heroIn.style.transform) heroIn.style.transform = '';
      }
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  // the one number that counts up, once
  var counter = document.querySelector('[data-count]');
  if (counter) {
    var target = parseInt(counter.getAttribute('data-count'), 10) || 0;
    var started = false;
    function countUp() {
      if (started) return;
      started = true;
      if (reduce) { counter.textContent = String(target); return; }
      var t0 = 0;
      function step(now) {
        if (!t0) t0 = now;
        var k = Math.min(1, (now - t0) / 900);
        var eased = 1 - Math.pow(1 - k, 3);
        counter.textContent = String(Math.round(target * eased));
        if (k < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
    if ('IntersectionObserver' in window && !reduce) {
      var co = new IntersectionObserver(function (es) {
        for (var m = 0; m < es.length; m++) if (es[m].isIntersecting) { countUp(); co.disconnect(); }
      }, { threshold: 0.4 });
      co.observe(counter);
      setTimeout(countUp, 1200);
    } else countUp();
  }

  // anchors: smooth unless the phone asked for less motion
  var anchors = [].slice.call(document.querySelectorAll('a[href^="#"]'));
  for (var a = 0; a < anchors.length; a++) {
    anchors[a].addEventListener('click', function (ev) {
      var id = this.getAttribute('href').slice(1);
      var el = id ? document.getElementById(id) : null;
      if (!el) return;
      ev.preventDefault();
      el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    });
  }
})();
