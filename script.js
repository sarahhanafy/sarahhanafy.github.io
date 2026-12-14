/* Sarah Hanafy — personal site
   Renders the notes grid and list from data/entries.json. */

(function () {
  "use strict";

  var MIN_WEEKS = 10;
  var MAX_WEEKS = 26;
  var COLLAPSED = 5;

  // Parse "YYYY-MM-DD" as a local date; new Date(str) would read it as UTC
  // and land on the previous day in western timezones.
  function parseDate(str) {
    var p = str.split("-");
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  function keyOf(d) {
    return d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }

  function addDays(d, n) {
    var c = new Date(d.getTime());
    c.setDate(c.getDate() + n);
    return c;
  }

  var MONTHS = ["January", "February", "March", "April", "May", "June",
                "July", "August", "September", "October", "November", "December"];

  function prettyDate(d) {
    return MONTHS[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear();
  }

  /* ---------- tooltip ---------- */

  var tooltip = document.getElementById("tooltip");

  function showTip(target, title, body) {
    if (!tooltip) return;
    tooltip.innerHTML = "";
    var b = document.createElement("b");
    b.textContent = title;
    tooltip.appendChild(b);
    tooltip.appendChild(document.createTextNode(body));

    var box = target.getBoundingClientRect();
    tooltip.hidden = false;
    tooltip.style.left = (box.left + box.width / 2) + "px";
    tooltip.style.top = box.top + "px";
    requestAnimationFrame(function () { tooltip.classList.add("show"); });
  }

  function hideTip() {
    if (!tooltip) return;
    tooltip.classList.remove("show");
    setTimeout(function () { tooltip.hidden = true; }, 150);
  }

  /* ---------- data ---------- */

  fetch("data/entries.json?_=" + Date.now())
    .then(function (r) { return r.json(); })
    .then(function (entries) {
      entries.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      showStreak(entries);
      buildGrid(entries);
      buildNotes(entries);
    })
    .catch(function () {
      var list = document.getElementById("timeline");
      if (list) list.innerHTML = "<li class='muted'>Notes are unavailable right now.</li>";
    });

  function currentStreak(entries) {
    var byDate = {};
    entries.forEach(function (e) { byDate[e.date] = e; });

    var today = new Date();
    today.setHours(0, 0, 0, 0);

    // Count back from today; if today's note hasn't been generated yet,
    // the streak still runs through yesterday rather than reading as zero.
    var streak = 0;
    var cursor = byDate[keyOf(today)] ? new Date(today.getTime()) : addDays(today, -1);
    while (byDate[keyOf(cursor)]) {
      streak++;
      cursor = addDays(cursor, -1);
    }
    return streak;
  }

  // Runs on every page -- the home page shows the streak in a stat band
  // even though the grid and the notes themselves live on notes.html.
  function showStreak(entries) {
    var streak = currentStreak(entries);

    var statNum = document.getElementById("streak-num");
    if (statNum) statNum.textContent = streak > 0 ? streak : entries.length;

    var caption = document.getElementById("streak-count");
    if (caption) {
      caption.textContent = streak > 1
        ? streak + " days in a row \u2014 " + entries.length + " notes total"
        : entries.length + " notes so far";
    }
  }

  function buildGrid(entries) {
    var grid = document.getElementById("heatmap");
    if (!grid) return;

    var byDate = {};
    entries.forEach(function (e) { byDate[e.date] = e; });

    var today = new Date();
    today.setHours(0, 0, 0, 0);

    // Start at the week the notes began so the grid reads full from day one,
    // then let it grow until it hits the cap and starts sliding.
    var end = addDays(today, 6 - today.getDay());
    var first = entries.length ? parseDate(entries[0].date) : today;
    var start = addDays(first, -first.getDay());

    var weeks = Math.round((end - start) / (7 * 86400000)) + 1;
    if (weeks < MIN_WEEKS) start = addDays(end, -(MIN_WEEKS * 7 - 1));
    if (weeks > MAX_WEEKS) start = addDays(end, -(MAX_WEEKS * 7 - 1));

    var frag = document.createDocumentFragment();

    for (var d = start; d <= end; d = addDays(d, 1)) {
      var key = keyOf(d);
      var cell = document.createElement("span");
      cell.className = "cell";

      var entry = byDate[key];
      if (entry) {
        cell.classList.add("filled");
        cell.tabIndex = 0;
        cell.dataset.date = key;
        cell.dataset.entry = entry.entry;
        cell.setAttribute("aria-label", prettyDate(parseDate(key)) + ": " + entry.entry);
      } else if (d > today) {
        cell.classList.add("future");
      }

      frag.appendChild(cell);
    }

    grid.appendChild(frag);

    function handleEnter(e) {
      var cell = e.target.closest(".cell.filled");
      if (!cell) return;
      showTip(cell, prettyDate(parseDate(cell.dataset.date)), cell.dataset.entry);
    }

    grid.addEventListener("mouseover", handleEnter);
    grid.addEventListener("focusin", handleEnter);
    grid.addEventListener("mouseout", hideTip);
    grid.addEventListener("focusout", hideTip);

    if (grid.scrollWidth > grid.clientWidth) grid.scrollLeft = grid.scrollWidth;
  }

  function buildNotes(entries) {
    var list = document.getElementById("timeline");
    var button = document.getElementById("show-more");
    if (!list) return;

    var recent = entries.slice().reverse();
    var expanded = false;

    function render() {
      var show = expanded ? recent : recent.slice(0, COLLAPSED);
      list.innerHTML = "";

      show.forEach(function (e) {
        var li = document.createElement("li");

        var date = document.createElement("span");
        date.className = "note-date";
        date.textContent = prettyDate(parseDate(e.date));

        var text = document.createElement("p");
        text.className = "note-text";
        text.textContent = e.entry;

        li.appendChild(date);
        li.appendChild(text);
        list.appendChild(li);
      });
    }

    render();

    if (button && recent.length > COLLAPSED) {
      button.hidden = false;
      button.addEventListener("click", function () {
        expanded = !expanded;
        button.textContent = expanded ? "SHOW FEWER NOTES" : "SHOW ALL NOTES";
        render();
      });
    }
  }
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- ticker ---------- */
  // Each ticker only has one copy of its phrase in the HTML. Clone it
  // enough times that the track is comfortably wider than the window
  // (2.5x), then shift the whole animation by exactly one copy's pixel
  // width -- so however long the phrase is, and however wide the
  // screen, it reads as the same phrase repeating with no blank gap.
  (function () {
    var tracks = [].slice.call(document.querySelectorAll(".ticker-track"));
    if (!tracks.length) return;

    function fill(track) {
      var template = track.children[0];
      if (!template) return;
      while (track.children.length > 1) track.removeChild(track.lastElementChild);
      if (reduced) return; // one copy, no animation, nothing to fill
      var copyWidth = template.getBoundingClientRect().width;
      if (!copyWidth) return;
      var target = window.innerWidth * 2.5;
      while (track.scrollWidth < target) track.appendChild(template.cloneNode(true));
      track.style.setProperty("--ticker-shift", -copyWidth + "px");
    }

    function fillAll() { tracks.forEach(fill); }

    fillAll();
    var resizeTimer;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(fillAll, 200);
    });
  })();

  /* ---------- scroll reveal ---------- */
  var targets = [].slice.call(document.querySelectorAll(".band .inner, .stat"));

  targets.forEach(function (el) { el.classList.add("reveal"); });

  function revealPass() {
    var limit = window.innerHeight - 60;
    targets = targets.filter(function (el) {
      if (el.getBoundingClientRect().top < limit) {
        el.classList.add("in");
        return false;
      }
      return true;
    });
    if (!targets.length) window.removeEventListener("scroll", onScroll);
  }

  var queued = false;
  function onScroll() {
    if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; revealPass(); }); }
  }

  if (reduced) {
    targets.forEach(function (el) { el.classList.add("in"); });
  } else {
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    revealPass();
    setTimeout(revealPass, 400);
    // Never let a missed frame leave a section invisible.
    setTimeout(function () { targets.forEach(function (el) { el.classList.add("in"); }); }, 3000);
  }

  // ---------- fun carousel (beside the name in the hero) ----------
  // A constant drift, not a step-then-pause slideshow: the track's
  // scrollLeft is driven every frame at a fixed speed. The real slides
  // are cloned (whole sets, back to back) until the track comfortably
  // outruns the window, and once scrolled exactly one set-width we
  // silently subtract that width -- same seamless-loop trick as the
  // ticker, just applied to a row of photos instead of text. On every
  // frame, whichever slide is nearest the track's center is scaled up
  // and brightened, so the "current" photo is just whatever's drifting
  // through the middle right now.
  var funTrack = document.getElementById("funTrack");
  var funCarousel = document.getElementById("funCarousel");

  if (funTrack && funCarousel && funTrack.children.length) {
    var realSlides = Array.prototype.slice.call(funTrack.children);
    var realCount = realSlides.length;
    var SPEED = 22; // px/sec -- slow and ambient, not a slideshow

    if (reduced) {
      // Leave it as a single still row; nothing to animate.
    } else {
      // How wide one full lap is, measured once after the DOM holds at
      // least two laps' worth of slides.
      function lapWidth() {
        var afterOneLap = funTrack.children[realCount];
        return afterOneLap ? afterOneLap.offsetLeft - funTrack.children[0].offsetLeft : funTrack.scrollWidth;
      }

      while (funTrack.scrollWidth < window.innerWidth * 1.2 + lapWidth()) {
        realSlides.forEach(function (s) {
          var clone = s.cloneNode(true);
          clone.setAttribute("aria-hidden", "true");
          funTrack.appendChild(clone);
        });
      }

      var loop = lapWidth();
      var pos = 0;
      var last = null;
      var paused = false;

      funCarousel.addEventListener("mouseenter", function () { paused = true; });
      funCarousel.addEventListener("mouseleave", function () { paused = false; });

      function frame(ts) {
        if (last === null) last = ts;
        var dt = ts - last;
        last = ts;
        if (!paused) {
          pos += (SPEED * dt) / 1000;
          if (pos >= loop) pos -= loop;
          funTrack.scrollLeft = pos;
        }

        var rect = funTrack.getBoundingClientRect();
        var centerX = rect.left + rect.width / 2;
        Array.prototype.forEach.call(funTrack.children, function (slide) {
          var r = slide.getBoundingClientRect();
          var dist = Math.abs(r.left + r.width / 2 - centerX);
          var t = Math.max(0, 1 - dist / (rect.width * 0.6));
          slide.style.transform = "scale(" + (0.82 + 0.26 * t).toFixed(3) + ")";
          slide.style.opacity = (0.45 + 0.55 * t).toFixed(2);
        });

        requestAnimationFrame(frame);
      }

      requestAnimationFrame(frame);

      window.addEventListener("resize", function () { loop = lapWidth(); });
    }
  }
})();
