// Click-to-play YouTube: the video loads only when the visitor presses play,
// so every play is visitor-started and counts as a view on the channel.
document.querySelectorAll('.player[data-youtube]').forEach(function (box) {
  var btn = box.querySelector('.play');
  if (!btn) return;
  btn.addEventListener('click', function () {
    var id = box.getAttribute('data-youtube');
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0&playsinline=1&cc_load_policy=1&cc_lang_pref=en';
    f.title = (box.getAttribute('data-title') || 'Video') + ' (video)';
    f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    f.allowFullscreen = true;
    box.appendChild(f);
    btn.remove();
    f.focus();
  });
});

// Contact brief: builds an email the visitor reviews and sends. Nothing is stored.
var form = document.getElementById('brief');
if (form) {
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = function (n) { var el = form.elements[n]; return el ? el.value.trim() : ''; };
    var note = form.querySelector('.form-note');
    var nameField = form.elements.name;
    if (!v('name')) {
      note.hidden = false;
      note.id = 'form-note';
      note.textContent = 'Please add your name so I know who to reply to.';
      nameField.setAttribute('aria-invalid', 'true');
      nameField.setAttribute('aria-describedby', 'form-note');
      nameField.focus();
      return;
    }
    nameField.removeAttribute('aria-invalid');
    nameField.removeAttribute('aria-describedby');
    var lines = [
      'Name: ' + v('name'),
      v('company') && 'Company: ' + v('company'),
      'Making: ' + v('type'),
      v('budget') && 'Budget: ' + v('budget'),
      v('location') && 'Location: ' + v('location'),
      v('timing') && 'Timing: ' + v('timing'),
      '',
      v('about')
    ].filter(function (l) { return l !== '' && l !== false; });
    var subject = 'Project: ' + v('type') + (v('company') ? ' for ' + v('company') : '');
    var href = 'mailto:' + form.getAttribute('data-email') +
      '?subject=' + encodeURIComponent(subject) +
      '&body=' + encodeURIComponent(lines.join('\n'));
    note.hidden = false;
    note.textContent = 'Your email app should open with the brief filled in. If it doesn’t, write to ' + form.getAttribute('data-email') + '.';
    window.location.href = href;
  });
}

// Photo viewer: opens a gallery photo full screen. Without JavaScript the link opens the photo.
(function () {
  var box = document.querySelector('.lightbox');
  var shots = Array.prototype.slice.call(document.querySelectorAll('.shot'));
  if (!box || !shots.length || typeof box.showModal !== 'function') return;
  var img = box.querySelector('img');
  var i = 0, opener = null;
  function show(n) {
    i = (n + shots.length) % shots.length;
    img.src = shots[i].getAttribute('href');
    img.alt = shots[i].getAttribute('data-alt') || '';
  }
  shots.forEach(function (a, n) {
    a.addEventListener('click', function (e) {
      e.preventDefault(); opener = a; show(n); box.showModal();
    });
  });
  box.querySelector('.lb-prev').addEventListener('click', function () { show(i - 1); });
  box.querySelector('.lb-next').addEventListener('click', function () { show(i + 1); });
  box.querySelector('.lb-close').addEventListener('click', function () { box.close(); });
  box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
  box.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') show(i - 1);
    if (e.key === 'ArrowRight') show(i + 1);
  });
  box.addEventListener('close', function () { img.removeAttribute('src'); if (opener) opener.focus(); });
})();

// Interview setups: click a photo (or "See them on a map") to swap the grid for a world map.
// Click a dot to bring the photos back with that place's interviews highlighted.
(function () {
  var stage = document.getElementById('iv-stage');
  if (!stage) return;
  var grid = stage.querySelector('.iv-grid'), map = stage.querySelector('.iv-map');
  var toggle = document.querySelector('.iv-toggle'), filter = document.querySelector('.iv-filter');
  var tiles = Array.prototype.slice.call(grid.querySelectorAll('.iv'));
  var dots = Array.prototype.slice.call(map.querySelectorAll('.iv-dot'));
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var busy = false;
  tiles.forEach(function (t, i) { var c = i % 5, r = Math.floor(i / 5); t.style.setProperty('--i', c + r); });
  dots.forEach(function (d, i) { d.style.setProperty('--i', i); });
  function wait(ms) { return new Promise(function (r) { setTimeout(r, still ? 0 : ms); }); }
  function lockHeight() { stage.style.height = stage.offsetHeight + 'px'; }
  function growTo(el) { stage.style.height = el.offsetHeight + 'px'; return wait(500).then(function () { stage.style.height = ''; }); }
  function clearFilter() {
    stage.classList.remove('is-filtered'); filter.hidden = true;
    tiles.forEach(function (t) { t.classList.remove('is-on'); });
  }
  function showMap() {
    if (busy || !map.hidden) return; busy = true;
    clearFilter(); lockHeight(); stage.classList.add('is-wiping');
    wait(700).then(function () {
      grid.hidden = true; map.hidden = false;
      return growTo(map);
    }).then(function () {
      map.classList.add('is-in'); toggle.textContent = 'Back to photos'; busy = false;
      if (dots[0]) dots[0].focus({preventScroll: true});
    });
  }
  function showGrid(files, label) {
    if (busy || grid.hidden === false) return; busy = true;
    lockHeight(); map.classList.remove('is-in');
    wait(400).then(function () {
      map.hidden = true; grid.hidden = false;
      if (files) {
        tiles.forEach(function (t) { t.classList.toggle('is-on', files.indexOf(t.getAttribute('data-file')) > -1); });
        stage.classList.add('is-filtered');
        filter.querySelector('span').textContent = 'Filmed in ' + label + '.';
        filter.hidden = false;
      }
      requestAnimationFrame(function () { requestAnimationFrame(function () { stage.classList.remove('is-wiping'); }); });
      return growTo(grid);
    }).then(function () {
      toggle.textContent = 'See them on a map'; busy = false;
      var first = grid.querySelector('.is-on') || tiles[0];
      if (first) first.focus({preventScroll: true});
    });
  }
  tiles.forEach(function (t) {
    t.addEventListener('click', showMap);
    t.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showMap(); } });
  });
  dots.forEach(function (d) {
    d.addEventListener('click', function () { showGrid(d.getAttribute('data-files').split(' '), d.getAttribute('data-label')); });
  });
  toggle.addEventListener('click', function () { if (grid.hidden) showGrid(); else showMap(); });
  filter.querySelector('.iv-clear').addEventListener('click', clearFilter);
})();
