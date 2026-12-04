/**
 * media-player.js — the shared audio/video lesson player.
 *
 * WHAT IT IS FOR. A lesson that teaches from a song needs the track, a way to sit on one line of
 * it, and the words in front of the student. The markup ships `<audio controls>`, so with no
 * JavaScript at all the student still gets play, pause and a scrub bar — this file only upgrades
 * that: a bigger target, a bar you can drag, a time readout, and the lyric line lit while sung.
 *
 * THE MARKUP IT EXPECTS (all of it in the page, nothing generated here):
 *   <h4>…who performs it…</h4>               (the block's credit line — italic by the `h4` rule)
 *   <figure class="vz-play">
 *     <audio class="vz-audio" src="../assets/<name>.mp3" controls preload="metadata"></audio>
 *     <div class="vz-controls"><button class="vz-btn">▶</button>
 *       <span class="vz-time" data-now>0:00</span>
 *       <div class="vz-bar" role="slider" tabindex="0" aria-label="…" aria-valuemin="0"
 *            aria-valuemax="100" aria-valuenow="0"><span class="vz-fill"></span>
 *         <span class="vz-knob"></span></div>
 *       <span class="vz-time" data-dur>0:00</span></div>
 *     <ol class="vz-lyrics"><li data-t="4.98">line</li>…</ol>
 *   </figure>
 *
 * A CLIP IS THE SAME PLAYER. `<video class="vz-video" src="../../assets/clips/Kids/<n>.mp4" data-duration="21.69"
 * playsinline preload="metadata"></video>` takes the place of the `<audio>` and everything else is unchanged:
 * one element, one bar, one set of timed lines. The picture has no native control, so it is also the play
 * button — a click pauses — and the bar rides on the picture and fades a second into playback. THE PICTURE
 * OPENS ON A STILL: `preload="metadata"` decodes no frame, and every clip in the house opens on a fade from
 * black, so the player parks the clip half a second in — the browser decodes and paints that frame itself —
 * while the bar still reads 0:00; playback puts the clip back at its start, so nothing is skipped. No poster
 * and no canvas: a page writes `preload="metadata"` and nothing else, and the frame on screen is the
 * browser's own, right at whatever speed the host delivers the file.
 * The words may be printed three ways, and the lesson chooses:
 *   .vz-lyrics.is-window   a four-line window that scrolls with the voice (song lines, clips)
 *   .seq                   the house dialog box: `li[data-side]`, `.who` naming the speaker, `.say` the words
 *   no list at all         the transcript is withheld because the lesson asks about those words instead
 *
 * `data-t` IS OPTIONAL AND IS SECONDS INTO THE TRACK. A line without it is still shown and read;
 * it just cannot be jumped to or lit. A build never invents a `data-t`: the number comes from the
 * recording (a silencedetect pass or a listening pass), and a line whose time is a guess is
 * written without one. Clicking a line seeks to it; playback lights the last line passed.
 *
 * SHIPPED, NOT A PROTOTYPE. `_shell.html` declares this file beside the engines, so every lesson page has
 * it, and the rules it dresses — `.vz-play`, `.vz-bar`, `.vz-lyrics` and the rest — are in style.css beside
 * the other block shapes. A page with no `.vz-play` pays one query and nothing else. The test preview,
 * tests/media-player-preview.html, loads it from engines/, exactly as a lesson does.
 */
(function () {
  'use strict';

  var roots = document.querySelectorAll('.vz-play');
  if (!roots.length) return;

  function clock(s) {
    if (!isFinite(s) || s < 0) s = 0;
    var m = Math.floor(s / 60), r = Math.floor(s % 60);
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  Array.prototype.forEach.call(roots, function (root) {
    var media = root.querySelector('audio, video');
    var bar = root.querySelector('.vz-bar');
    var btn = root.querySelector('.vz-btn');
    if (!media || !bar || !btn) return;

    var fill = bar.querySelector('.vz-fill');
    var knob = bar.querySelector('.vz-knob');
    var now = root.querySelector('[data-now]');
    var dur = root.querySelector('[data-dur]');
    /* THE WORDS MAY LIVE OUTSIDE THE PLAYER. A transcript or a dialog is its own element on the page and
       names the player it belongs to — `data-play="<the figure's id>"` — so a clip's exchange can sit in a
       cell of its own and the bar never lands on top of it. A list inside the figure (a song's sheet) is
       still read, so a page written either way works. */
    var scope = [root];
    Array.prototype.forEach.call(document.querySelectorAll('[data-play]'), function (el) {
      if (root.id && el.getAttribute('data-play') === root.id) scope.push(el);
    });
    var lines = [];
    var list = null;
    scope.forEach(function (s) {
      /* the dialog is INERT (no highlight, no seek), so `.seq li` is not collected here; subtitles are */
      Array.prototype.push.apply(lines, Array.prototype.slice.call(s.querySelectorAll('.vz-lyrics li, .vz-sub li')));
      var w = s.querySelector('.vz-lyrics.is-window') || (s.classList && s.classList.contains('is-window') ? s : null);
      if (w && !list) list = w;
    });


    /* the native control is the floor; it goes only once everything below is wired */
    root.classList.add('is-enhanced');
    media.removeAttribute('controls');
    /* a phone must play the clip inside the page, not by taking the screen over */
    if (media.tagName === 'VIDEO') media.setAttribute('playsinline', '');


    /* THE BLOCK STATES ITS OWN LENGTH. A VBR mp3's duration is an estimate: the element reports one
       from the file's bitrate, and no two browsers agree. The authoring pass measures the cut and
       writes it to `data-duration`, so the bar, the clock and End all use the length the file really
       has; a block without the attribute falls back to whatever the browser claims. */
    var declared = parseFloat(media.getAttribute('data-duration'));
    function total() {
      if (declared > 0) return declared;
      return isFinite(media.duration) ? media.duration : 0;
    }

    var parked = -1;   /* where the picture is parked for its still, or -1 */

    function paint() {
      var d = total(), t = media.currentTime;
      /* the still is not a position: while the picture is parked on it the clock reads the start */
      if (parked >= 0) t = 0;
      var p = d > 0 && isFinite(d) ? t / d : 0;
      fill.style.width = (p * 100) + '%';
      knob.style.left = (p * 100) + '%';
      bar.setAttribute('aria-valuenow', String(Math.round(p * 100)));
      bar.setAttribute('aria-valuetext', clock(t) + ' of ' + clock(d));
      if (now) now.textContent = clock(t);
      if (dur) dur.textContent = clock(d);
    }

    function label() {
      var playing = !media.paused && !media.ended;
      btn.textContent = playing ? '❚❚' : '▶';
      btn.setAttribute('aria-label', playing ? 'pause' : 'play');
      btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    }

    function light() {
      var t = media.currentTime, at = -1;
      for (var i = 0; i < lines.length; i++) {
        var v = parseFloat(lines[i].getAttribute('data-t'));
        if (!isNaN(v) && v <= t + 0.05) at = i;
      }
      for (var j = 0; j < lines.length; j++) {
        var has = !isNaN(parseFloat(lines[j].getAttribute('data-t')));
        lines[j].classList.toggle('is-now', has && j === at);
      }
      /* THE WINDOW FOLLOWS THE VOICE. The lit line is put in the middle of the window, so the student's
         eye stays in one place while the exchange runs past four lines. Measured from the two rects, so it
         holds whether the list sits inside the figure or in a cell of its own. */
      if (list && at >= 0) {
        var lit = lines[at];
        var lr = list.getBoundingClientRect();
        var cr = lit.getBoundingClientRect();
        list.scrollTop += (cr.top - lr.top) - (list.clientHeight - lit.offsetHeight) / 2;
      }
    }


    btn.addEventListener("click", function () {
      if (media.paused || media.ended) {
        var p = media.play();
        if (p && p.catch) p.catch(function () { /* a blocked play leaves the button as it was */ });
      } else {
        media.pause();
      }
    });

    /* THE PICTURE OPENS ON A STILL. A `<video preload="metadata">` has decoded no picture when the page
       draws, so the box is black (Chrome, Edge, Safari) or empty (Firefox) until the student presses play
       — a clip block that opens on a hole where its scene should be. Seeking is not enough on its own:
       EVERY CLIP IN THE HOUSE OPENS ON A FADE FROM BLACK, and the frame a tenth of a second in reads
       0.8–28 mean luma across all 34 of them, so a seek to 0.1 shows a black box that only looks like no
       fix at all. Half a second in they read 33–144. So the player PARKS the clip half a second in and
       lets the browser decode and paint that frame itself — no canvas and no poster, because a copy taken
       by script is a second thing that can be wrong (it went black on a slow host while the frame behind
       it was fine). The bar still reads 0:00: the park is not a position the student asked for. The
       moment the clip starts, it goes back to its start, so what plays is the whole of it, from the first
       frame. A page that named its own position keeps it — the park only happens at 0. */

    function park() {
      if (media.tagName !== 'VIDEO' || parked >= 0) return;
      var d = total();
      /* a clip may open at a fraction of a second rather than 0 — Chrome reports 0.06 for the first frame
         of every file cut here — so `at the start` is a threshold, not a zero test */
      if (!(d > 0) || media.currentTime > 0.3 || !media.paused) return;
      var at = Math.min(0.5, d * 0.6);   /* half a second, or most of a very short clip */
      if (!(at > 0.05)) return;
      parked = at;
      try {
        media.currentTime = at;
      } catch (e) {
        parked = -1;   /* a file that cannot seek keeps whatever frame it drew */
      }
    }

    /* playback starts where the clip does, not where the still was parked */
    function unpark() {
      if (parked < 0) return;
      var was = parked;
      parked = -1;
      try {
        if (Math.abs(media.currentTime - was) < 0.35) media.currentTime = 0;
      } catch (e) { }
    }

    /* anything that moves the clip itself ends the park: from then on the frame is the one asked for */
    function release() {
      parked = -1;
    }

    media.addEventListener("play", unpark);
    media.addEventListener("play", label);
    media.addEventListener("pause", label);
    media.addEventListener("ended", function () { label(); paint(); });
    media.addEventListener("timeupdate", function () { paint(); light(); });
    media.addEventListener("loadedmetadata", function () { paint(); label(); park(); });
    media.addEventListener("seeked", function () { paint(); light(); });

    /* THE EVENTS MAY ALREADY BE BEHIND US. A clip parsed before this file runs can already hold its
       metadata — on a fast host the whole file is there before the last `<script>` runs — and then
       `loadedmetadata` has fired with nobody listening: the bar sits at its markup value, the button
       never learns its state and the picture keeps whatever the browser drew. Whatever the element
       already knows is applied now, once. */
    if (media.readyState >= 1) {
      paint();
      label();
      park();
    }

    /* ---- the picture is the play button ------------------------------------------------ */
    /* A CLIP HAS NO NATIVE CONTROL, so the picture itself is the target: a click or a tap pauses it and
       brings the controls back, and a second one starts it again — the same toggle the button does. THE
       CONTROLS GO AFTER ONE SECOND OF PLAYING and come back on any pause, so the frame is clean while the
       student is watching and the scrub line is there the moment they want it. */
    /* A PAUSED CLIP KEEPS ITS CONTROLS. Only PLAYING hides them: a clip standing still with no bar on it
       is a photograph, and the student has no way to know it plays. The park's own seek fires `seeked`, so
       the timer is armed by a paused element too — the guard is on the media's state, never on the event. */
    var idle = null;
    function wake() {
      clearTimeout(idle);
      root.classList.remove('is-idle');
    }
    function settle() {
      clearTimeout(idle);
      if (media.paused || media.ended) return;   /* nothing is playing, so there is nothing to get out of the way */
      idle = setTimeout(function () { root.classList.add('is-idle'); }, 1000);
    }
    /* the pointer over the picture brings the bar back, and keeps it while it moves */
    root.addEventListener('pointermove', function () { wake(); settle(); });
    function toggle() {
      if (media.paused || media.ended) {
        unpark();   /* the still is where the picture was parked, not where playback starts */
        var p = media.play();
        if (p && p.catch) p.catch(function () { /* a blocked play leaves the picture as it was */ });
      } else {
        media.pause();
      }
    }
    if (media.tagName === 'VIDEO') media.addEventListener('click', toggle);
    media.addEventListener('play', settle);
    media.addEventListener('pause', wake);
    media.addEventListener('ended', wake);
    media.addEventListener('seeked', settle);

    /* ---- the bar: click, drag, and the keyboard ---------------------------------------- */
    function at(clientX) {
      var r = bar.getBoundingClientRect();
      var p = r.width ? (clientX - r.left) / r.width : 0;
      return Math.min(1, Math.max(0, p));
    }
    function seek(p) {
      var d = total();
      if (!d) return;
      release();
      media.currentTime = Math.min(p * d, d);
      paint(); light();
    }

    var dragging = false;
    bar.addEventListener("pointerdown", function (e) {
      dragging = true;
      if (bar.setPointerCapture) bar.setPointerCapture(e.pointerId);
      seek(at(e.clientX));
      e.preventDefault();
    });
    bar.addEventListener("pointermove", function (e) { if (dragging) seek(at(e.clientX)); });
    function stop(e) {
      dragging = false;
      if (bar.hasPointerCapture && e.pointerId != null && bar.hasPointerCapture(e.pointerId)) {
        bar.releasePointerCapture(e.pointerId);
      }
    }
    bar.addEventListener("pointerup", stop);
    bar.addEventListener("pointercancel", stop);

    bar.addEventListener("keydown", function (e) {
      var step = 5, d = total(), t = media.currentTime;
      if (e.key === "ArrowRight" || e.key === "ArrowUp") { release(); media.currentTime = Math.min(d, t + step); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") { release(); media.currentTime = Math.max(0, t - step); }
      else if (e.key === "Home") { release(); media.currentTime = 0; }
      else if (e.key === "End") { release(); media.currentTime = d; }
      else return;
      e.preventDefault();
      paint(); light();
    });

    /* ---- the words --------------------------------------------------------------------- */
    lines.forEach(function (li) {
      if (isNaN(parseFloat(li.getAttribute("data-t")))) return;
      li.setAttribute("role", "button");
      li.setAttribute("tabindex", "0");
      li.addEventListener("click", function () {
        release();
        media.currentTime = parseFloat(li.getAttribute("data-t"));
        paint(); light();
      });
      li.addEventListener("keydown", function (e) {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        li.click();
      });
    });

    paint();
    label();
    light();
    wake();   /* the page draws with the bar on the picture, always */
  });
}());