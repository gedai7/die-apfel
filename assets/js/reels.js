/* Instagram reels: nothing is loaded from Instagram until the visitor clicks (two-click privacy). */
(function () {
  'use strict';
  var loaded = false;
  function loadScript() {
    if (loaded) { if (window.instgrm) window.instgrm.Embeds.process(); return; }
    loaded = true;
    var s = document.createElement('script'); s.async = true; s.src = 'https://www.instagram.com/embed.js';
    s.onload = function () { if (window.instgrm) window.instgrm.Embeds.process(); };
    document.body.appendChild(s);
  }
  function show(box) {
    var code = box.getAttribute('data-reel');
    box.innerHTML = '<blockquote class="instagram-media" data-instgrm-permalink="https://www.instagram.com/reel/' + code +
      '/?utm_source=ig_embed" data-instgrm-version="14" style="margin:0;width:100%;min-width:0;max-width:540px"></blockquote>';
    box.classList.add('on');
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.reel-load'); if (!b) return;
    // one consent loads all videos on the page
    Array.prototype.forEach.call(document.querySelectorAll('.reel[data-reel]:not(.on)'), show);
    loadScript();
  });
})();
