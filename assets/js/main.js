// Highlights the section in view in the top menu and the bottom tab bar.
(function () {
  var links = Array.prototype.slice.call(document.querySelectorAll('[data-sec]'));
  var ids = ['behandlungen', 'rituale', 'daniela', 'buchen', 'gutscheine', 'kontakt'];
  var secs = ids.map(function (id) { return document.getElementById(id); }).filter(Boolean);
  if (!links.length || !secs.length || !('IntersectionObserver' in window)) return;
  function mark(id) {
    links.forEach(function (a) {
      var on = a.getAttribute('data-sec') === id || (id === 'gutscheine' && a.getAttribute('data-sec') === 'buchen' && a.closest('.tabbar'));
      a.classList.toggle('active', !!on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  var visible = {};
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { visible[e.target.id] = e.isIntersecting; });
    var cur = ids.filter(function (id) { return visible[id]; })[0] || '';
    mark(cur);
  }, { rootMargin: '-40% 0px -50% 0px' });
  secs.forEach(function (s) { io.observe(s); });
})();
