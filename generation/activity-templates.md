# Activity templates (seed)

This file is the Pass-2 activity markup reference. It is a **seed**, not the completed migration of
the Capability Map. Add the minimum shared conventions here while the media/activity templates are
extracted deliberately.

## Item rules

- One `.qitem` is one item. Number it with `.qnum`.
- A typed field carries its accepted answer in `data-answer`; separate alternatives with `|`.
- A radio/checkbox item carries `data-a` naming the correct input's `value`.
- Use the class for presentation. Do not write raw game DOM and do not name a game.
- Pass 3 owns rows, cells, grid layout, looks, and block placement.

## Gap-fill item

```html
<div class="qitem">
  <div class="qline"><span class="qnum">1.</span>
    <span class="qstem">She <input class="gap" data-answer="works" style="--gap-w:5.5em"> here.</span>
  </div>
</div>
```

## Multiple-choice item

```html
<div class="qitem" data-a="b">
  <div class="qline"><span class="qnum">1.</span><span class="qstem">Choose the correct form.</span></div>
  <div class="qopts">
    <label><input type="radio" name="q1" value="a">go</label>
    <label><input type="radio" name="q1" value="b">goes</label>
  </div>
</div>
```

## Media figure

Audio and video share one player, `engines/media-player.js`. The media element is
the no-JavaScript fallback; the script enhances it with the lesson controls.

```html
<figure class="vz-play" id="clip-example">
  <div class="vz-frame">
    <video class="vz-video" src="../../../assets/clips/kids/example.mp4"
           data-duration="10.00" playsinline preload="metadata"></video>
    <div class="vz-controls"><button class="vz-btn">▶</button>
      <span class="vz-time" data-now>0:00</span>
      <div class="vz-bar" role="slider" tabindex="0" aria-label="seek" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span class="vz-fill"></span><span class="vz-knob"></span></div>
      <span class="vz-time" data-dur>0:00</span></div>
    <ol class="vz-sub">
      <li data-t="0.25">The line heard at this time.</li>
    </ol>
  </div>
</figure>
```

The full markup extraction is intentionally deferred; do not treat this seed as a complete replacement
for the Capability Map.