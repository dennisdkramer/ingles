/**
 * engines/lesson-flip-cards.js — the flipCard primitive (capability map #flip).
 *
 * WHAT IT IS FOR. Rote training on single words and short phrases: one prompt stands at the top of
 * the block, and the student picks the card that answers it. A right pick turns the card and tints
 * its back green; a wrong pick turns the card, tints it red, and LEAVES IT TURNED, so every card the
 * student has already ruled out stays on the table until they find the one that answers. Four seconds
 * after the right card is found the deck goes back and the next prompt crossfades in — the wait is the
 * reading time for the answer just found. The prompt is drawn from the cards themselves, so a set of
 * four works as well as a set of twelve.
 *
 * THE PART OF SPEECH IS SHOWN ONLY WHERE IT EARNS ITS PLACE. A card's `.dim` says what the word is —
 * verb, noun, phrase — and it is drawn only when another card in the same deck carries the SAME
 * SPELLING under a DIFFERENT one ("book" the noun beside "book" the verb). Read alone, a word needs no
 * label, and a label on every card is noise the student learns to skip. An author may write "the verb";
 * the article is never drawn.
 *
 * THE MARKUP IT EXPECTS (all of it in the page, nothing generated here):
 *   <div class="block" data-look="stripes" id="flip">
 *     <h4 class="flip-ask" aria-live="polite">…</h4>
 *     <div class="flip-grid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px">
 *       <label class="flip" style="--flip-h:112px">
 *         <input type="checkbox">
 *         <span class="card3d">
 *           <span class="face" style="text-align:center"><b>the item</b><span class="dim">verb</span></span>
 *           <span class="face back" style="text-align:center"><b>what it means</b></span>
 *         </span>
 *       </label>
 *       …
 *     </div>
 *   </div>
 *
 * THE PROMPT IS A BACK'S OWN TEXT. The answer of every card is its `.back`, so the block needs no
 * second copy of the answers and no attribute: edit the back and the prompt follows. A block with
 * no `.flip-ask`, or with fewer than two cards, is left alone — it prints as a plain grid of cards
 * and the page still reads.
 *
 * SHIPPED, NOT A PROTOTYPE. `_shell.html` declares this file beside the engines, so every lesson
 * page has it. A page with no `.flip-grid` pays one query and nothing else.
 */
(function () {
  'use strict';

  /* WHAT THE AUTHOR WROTE GOES BACK BEFORE THE PAGE IS SAVED. A deck empties the `.dim` of every card
     that does not need a label, and a save serialises the page as it stands — so without this the file
     would keep no part of speech at all, and the next load could not tell a noun from a verb and would
     have nothing to show where one IS needed. The authored text rides on `data-dim` until this runs.
     Declared before the early return so a page with no deck still has a clean function to call. */
  window.FlipCards = {
    clean: function (root) {
      if (!root || !root.querySelectorAll) return 0;
      var dims = root.querySelectorAll('.dim[data-dim]'), n = 0;
      Array.prototype.forEach.call(dims, function (d) {
        d.textContent = d.getAttribute('data-dim');
        d.removeAttribute('data-dim');
        n++;
      });
      return n;
    }
  };

  var grids = document.querySelectorAll('.flip-grid');
  if (!grids.length) return;

  /* the prompt's own fade, in the sheet; with motion off it is instant and so is this */
  var FADE = document.documentElement.classList.contains('motion') ? 200 : 0;
  /* the answer stays on screen this long before the deck moves on */
  var HOLD = 4000;

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i];
      a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function tidy(el) {
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
  }

  Array.prototype.forEach.call(grids, function (grid) {
    var block = grid.closest('.block');
    if (!block) return;
    var ask = block.querySelector('.flip-ask');
    if (!ask) return;

    var cards = Array.prototype.slice.call(grid.querySelectorAll('.flip'));
    if (cards.length < 2) return;

    var fronts = cards.map(function (c) { return c.querySelector('.face:not(.back)'); });
    var backs = cards.map(function (c) { return tidy(c.querySelector('.face.back')); });
    var words = fronts.map(function (f) { return tidy(f && f.querySelector('b')).toLowerCase(); });
    var kinds = fronts.map(function (f) {
      return tidy(f && f.querySelector('.dim')).replace(/^the\s+/i, '');
    });

    /* WHICH LABELS THE DECK EARNS — one pass over the cards, then each `.dim` is either its part of
       speech or nothing at all. `seen` counts the distinct parts of speech each spelling carries. */
    var seen = {};
    words.forEach(function (w, i) {
      if (!w) return;
      seen[w] = seen[w] || [];
      if (seen[w].indexOf(kinds[i]) < 0) seen[w].push(kinds[i]);
    });
    fronts.forEach(function (f, i) {
      var dim = f && f.querySelector('.dim');
      if (!dim) return;
      var earns = !!(words[i] && seen[words[i]] && seen[words[i]].length > 1);
      var authored = dim.textContent;
      dim.textContent = earns ? kinds[i] : '';
      /* WHAT THE AUTHOR WROTE IS KEPT BESIDE WHAT THE DECK SHOWS. A save serialises the page as it
         stands, so an emptied label would leave the file with no part of speech at all and the next
         deck could not tell a noun from a verb. `data-dim` holds the authored text until a save
         writes it back (`FlipCards.clean`, called by fullPageHTML) and drops the attribute. */
      if (dim.textContent !== authored) dim.setAttribute('data-dim', authored);
    });

    var pool = [], turn = -1, lock = 0, spent = [], said = 0;

    function say(text) {
      if (!said) { ask.textContent = text; said = 1; return; }
      if (!FADE) { ask.textContent = text; return; }
      ask.style.opacity = '0';
      setTimeout(function () {
        ask.textContent = text;
        ask.style.opacity = '1';
        /* THE INLINE OPACITY IS THE FADE'S INSTRUMENT, NOT THE PAGE'S. Once the prompt has faded back
           in the property goes away, so the page in memory — and therefore any save taken from it —
           carries the author's h4 and not the engine's state. */
        setTimeout(function () { ask.style.removeProperty('opacity'); }, FADE);
      }, FADE);
    }

    function next() {
      if (!pool.length) pool = shuffle(cards.map(function (_, i) { return i; }));
      turn = pool.pop();
      say(backs[turn]);
    }

    function paint(card, ok) {
      var back = card.querySelector('.face.back');
      if (back) back.style.background = 'color-mix(in oklab, var(' + (ok ? '--ok' : '--err') + ') 26%, var(--paper))';
    }

    function put() {
      cards.forEach(function (c) {
        var input = c.querySelector('input');
        if (input) input.checked = false;
        var back = c.querySelector('.face.back');
        if (back) back.style.background = '';
      });
    }

    cards.forEach(function (card, i) {
      card.addEventListener('click', function (e) {
        e.preventDefault();
        if (lock || spent[i]) return;
        var input = card.querySelector('input');
        if (input) input.checked = true;
        if (i !== turn) {
          /* WRONG: turned, tinted, and LEFT TURNED. It takes no second press — the student has already
             been told this card is not the answer, and turning it back would hide the evidence. */
          paint(card, false);
          spent[i] = 1;
          return;
        }
        paint(card, true);
        lock = 1;
        setTimeout(function () {
          /* the deck goes back and the prompt moves on together: the turn-back of every card and the
             fade-out of the answer start on the same frame */
          put();
          spent = [];
          lock = 0;
          next();
        }, HOLD);
      });
    });

    next();
  });
})();
