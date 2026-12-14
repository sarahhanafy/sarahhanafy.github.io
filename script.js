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

  // ---------- fun carousel (About) ----------
  // Real slides are cloned at each end (first clone appended after the
  // last real slide, last clone prepended before the first) so the
  // carousel can keep scrolling in one direction forever. Once a scroll
  // lands on a clone, we silently (no animation) snap back to the real
  // slide it's standing in for, so it looks like a seamless loop.
  var funTrack = document.getElementById("funTrack");
  var funCarousel = document.getElementById("funCarousel");
  var funDotsWrap = document.getElementById("funDots");

  if (funTrack && funCarousel && funDotsWrap) {
    var allSlides = Array.prototype.slice.call(funTrack.children);
    var realCount = allSlides.length - 2; // minus the two clones
    var lastPos = allSlides.length - 1;
    var current = 1; // start on the first real slide
    var timer = null;
    var settleTimer = null;

    for (var i = 0; i < realCount; i++) {
      (function (i) {
        var dot = document.createElement("button");
        dot.type = "button";
        dot.className = "fc-dot";
        dot.setAttribute("aria-label", "Go to photo " + (i + 1));
        dot.addEventListener("click", function () { goTo(i + 1, true); });
        funDotsWrap.appendChild(dot);
      })(i);
    }
    var dots = Array.prototype.slice.call(funDotsWrap.children);

    allSlides.forEach(function (slide, pos) {
      slide.addEventListener("click", function () { goTo(pos, true); });
    });

    function realIndexOf(pos) {
      if (pos === 0) return realCount - 1;
      if (pos === lastPos) return 0;
      return pos - 1;
    }

    // Centers a slide within the track's own horizontal scroll, and
    // nothing else. scrollIntoView looked equivalent but, on a track
    // that starts the page far down, also scrolled the whole window
    // down to it on first load -- this only ever touches funTrack.
    function centerSlide(pos, smooth) {
      var el = allSlides[pos];
      var target = el.offsetLeft - (funTrack.clientWidth - el.clientWidth) / 2;
      if (smooth) funTrack.scrollTo({ left: target, behavior: "smooth" });
      else funTrack.scrollLeft = target;
    }

    function updateClasses() {
      allSlides.forEach(function (slide, pos) {
        slide.classList.remove("is-center", "is-near");
        var dist = Math.abs(pos - current);
        if (dist === 0) slide.classList.add("is-center");
        else if (dist === 1) slide.classList.add("is-near");
      });
      var realIndex = realIndexOf(current);
      var mid = Math.floor(realCount / 2);
      dots.forEach(function (dot, i) {
        dot.classList.toggle("is-active", i === realIndex);
        // Reorder (via flex order) so the active dot always sits in the
        // middle with the same number of dots wrapped around it on each
        // side -- a little cycle of its own, echoing the photo carousel.
        dot.style.order = (i - realIndex + mid + realCount) % realCount;
      });
    }

    function settle() {
      if (current === 0) {
        current = lastPos - 1;
        centerSlide(current, false);
        updateClasses();
      } else if (current === lastPos) {
        current = 1;
        centerSlide(current, false);
        updateClasses();
      }
    }

    function goTo(pos, userInitiated) {
      current = pos;
      centerSlide(current, true);
      updateClasses();
      if (userInitiated) restart();
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 500);
    }

    function restart() {
      if (timer) clearInterval(timer);
      if (reduced) return;
      timer = setInterval(function () { goTo(current + 1); }, 4000);
    }

    var prevBtn = funCarousel.querySelector(".fc-prev");
    var nextBtn = funCarousel.querySelector(".fc-next");
    if (prevBtn) prevBtn.addEventListener("click", function () { goTo(current - 1, true); });
    if (nextBtn) nextBtn.addEventListener("click", function () { goTo(current + 1, true); });

    funCarousel.addEventListener("mouseenter", function () { if (timer) clearInterval(timer); });
    funCarousel.addEventListener("mouseleave", restart);

    centerSlide(current, false);
    updateClasses();
    restart();
  }
})();
