/* micro.js — Pipeline & Co. micro-interactions. No dependencies. Load with `defer` after micro.css.
   Auto-enhances on load: [data-mi-magnetic], [data-mi-pill], .mi-skel, .mi-toggle, [data-mi-hold], .mi-search, [data-mi-tilt], .mi-heart.
   Also exposes window.MI = { magnetic, pill, skeleton, progress, menu, hold, search, tilt, heart, scan }. */
(function () {
  "use strict";
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  var once = function (el, k) { if (el["_mi" + k]) return false; el["_mi" + k] = 1; return true; };

  // 3. Magnetic Button: leans toward the cursor; the label leans further.
  function magnetic(el) {
    if (!once(el, "mag") || reduce || !fine) return;
    if (!el.querySelector(":scope > .mi-label")) {
      var s = document.createElement("span"); s.className = "mi-label";
      while (el.firstChild) s.appendChild(el.firstChild);
      el.appendChild(s);
    }
    var label = el.querySelector(":scope > .mi-label"), R = 70;
    function move(e) {
      var r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var dx = e.clientX - cx, dy = e.clientY - cy;
      if (Math.abs(dx) > r.width / 2 + R || Math.abs(dy) > r.height / 2 + R) return reset();
      el.classList.add("mi-pull");
      el.style.transform = "translate(" + dx * .18 + "px," + dy * .26 + "px)";
      label.style.transform = "translate(" + dx * .12 + "px," + dy * .16 + "px)";
    }
    function reset() { if (!el.classList.contains("mi-pull")) return; el.classList.remove("mi-pull"); el.style.transform = label.style.transform = ""; }
    var near = false;
    document.addEventListener("pointermove", function (e) {
      var r = el.getBoundingClientRect();
      var inside = e.clientX > r.left - R && e.clientX < r.right + R && e.clientY > r.top - R && e.clientY < r.bottom + R;
      if (inside) { near = true; move(e); } else if (near) { near = false; reset(); }
    }, { passive: true });
    window.addEventListener("blur", reset);
  }

  // 4. Tab Pill Glide: the leading edge moves first, the trailing edge catches up.
  //    data-mi-pill="<item selector>|<active selector>"; add data-mi-pill-line for an underline instead of a pill.
  function pill(box) {
    if (!once(box, "pill")) return;
    var spec = (box.getAttribute("data-mi-pill") || "a|.active").split("|"), items = spec[0], active = spec[1];
    var p = document.createElement("i"); p.className = "mi-pill" + (box.hasAttribute("data-mi-pill-line") ? " mi-line" : ""); p.setAttribute("aria-hidden", "true");
    box.prepend(p);
    var last = null;
    function place(target, animate) {
      if (!target) return;
      var b = box.getBoundingClientRect(), t = target.getBoundingClientRect();
      var L = t.left - b.left + box.scrollLeft, Rr = b.width - (t.right - b.left) - box.scrollLeft;
      var fast = ".2s cubic-bezier(.22,1,.36,1)", slow = ".42s cubic-bezier(.22,1,.36,1)";
      var right = last !== null && L > last;
      p.style.transition = animate && !reduce ? (right ? "right " + fast + ", left " + slow : "left " + fast + ", right " + slow) + ", top .3s, height .3s" : "none";
      p.style.left = L + "px"; p.style.right = Rr + "px"; p.style.width = "auto";
      p.style.top = t.top - b.top + "px"; p.style.height = t.height + "px";
      last = L;
    }
    var cur = function () { return box.querySelector(active); };
    box._miPlace = function (el) { place(el || cur(), true); };
    requestAnimationFrame(function () { place(cur(), false); });
    box.addEventListener("click", function (e) { var it = e.target.closest(items); if (it && box.contains(it)) setTimeout(function () { place(cur() || it, true); }, 0); });
    box.addEventListener("change", function () { place(cur(), true); });
    addEventListener("resize", function () { place(cur(), false); });
    if (document.fonts) document.fonts.ready.then(function () { place(cur(), false); });
  }

  // 5. Skeleton Handoff: the shimmer itself sweeps the content in.
  function skeleton(wrap) {
    if (!once(wrap, "skel")) return;
    var img = wrap.querySelector("img"); if (!img) return;
    function go() { if (reduce) return wrap.classList.add("mi-done"); wrap.classList.add("mi-in"); setTimeout(function () { wrap.classList.add("mi-done"); }, 750); }
    if (img.complete && img.naturalWidth) wrap.classList.add("mi-done"); else img.addEventListener("load", go, { once: true });
    img.addEventListener("error", function () { wrap.classList.add("mi-done"); }, { once: true });
  }

  // 6. Button to Progress: the button becomes the bar, fills to 100%, then morphs back.
  //    MI.progress(btn, {ms, done: "Sent"}) returns a Promise that resolves when it's back.
  function progress(btn, o) {
    o = o || {}; var ms = o.ms || 900;
    if (reduce) { flash(); return Promise.resolve(); }
    var keep = btn.innerHTML, w = btn.offsetWidth;
    btn.classList.add("mi-prog"); btn.style.width = w + "px"; btn.style.setProperty("--mi-ms", ms + "ms");
    var f = document.createElement("i"); f.className = "mi-fill"; btn.appendChild(f);
    btn.setAttribute("aria-busy", "true");
    return new Promise(function (res) {
      requestAnimationFrame(function () { requestAnimationFrame(function () { btn.classList.add("mi-bar"); }); });
      setTimeout(function () {
        btn.classList.remove("mi-bar"); btn.classList.add("mi-ok");
        if (o.done) btn.innerHTML = o.done;
        setTimeout(function () { btn.innerHTML = keep; btn.classList.remove("mi-prog", "mi-ok"); btn.style.width = ""; btn.removeAttribute("aria-busy"); res(); }, o.done ? 1400 : 300);
      }, ms + 60);
    });
    function flash() { if (o.done) { var k = btn.innerHTML; btn.innerHTML = o.done; setTimeout(function () { btn.innerHTML = k; }, 1400); } }
  }

  // 7. Origin-Aware Menu: the panel grows from the button that opened it.
  function menu(btn, panel) {
    if (!once(btn, "menu")) return;
    panel.setAttribute("data-mi-menu", ""); btn.setAttribute("aria-expanded", "false");
    function set(open) {
      var b = btn.getBoundingClientRect(), m = panel.getBoundingClientRect();
      panel.style.setProperty("--mi-ox", (b.left + b.width / 2 - m.left) + "px");
      panel.style.setProperty("--mi-oy", (b.top + b.height / 2 - m.top) + "px");
      panel.classList.toggle("mi-open", open); btn.setAttribute("aria-expanded", String(open));
    }
    btn.addEventListener("click", function (e) { e.stopPropagation(); set(!panel.classList.contains("mi-open")); });
    document.addEventListener("click", function (e) { if (!panel.contains(e.target)) set(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && panel.classList.contains("mi-open")) { set(false); btn.focus(); } });
  }

  // 2. Hold to Confirm: let go early and it drains back. Fires "mi:confirm" on the button.
  function hold(btn) {
    if (!once(btn, "hold")) return;
    var need = +btn.getAttribute("data-mi-hold") || 1200, p = 0, t0 = 0, raf = 0, down = false;
    function tick(now) {
      var dt = now - t0; t0 = now;
      p = Math.max(0, Math.min(1, p + (down ? dt / need : -dt / 350)));
      btn.style.setProperty("--mi-p", p);
      if (p >= 1) { down = false; p = 0; btn.style.setProperty("--mi-p", 0); btn.dispatchEvent(new CustomEvent("mi:confirm", { bubbles: true })); return; }
      if (down || p > 0) raf = requestAnimationFrame(tick);
    }
    function start(e) { if (e.type === "keydown" && e.key !== " " && e.key !== "Enter") return; if (e.repeat) return; e.preventDefault(); down = true; t0 = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }
    function stop() { if (!down) return; down = false; t0 = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }
    btn.addEventListener("pointerdown", start); btn.addEventListener("keydown", start);
    ["pointerup", "pointerleave", "pointercancel", "keyup", "blur"].forEach(function (n) { btn.addEventListener(n, stop); });
    btn.addEventListener("click", function (e) { e.preventDefault(); });
  }

  // 1. Toggle Squash: the knob stretches as it slides, then snaps back round.
  function toggle(lbl) {
    if (!once(lbl, "tog")) return;
    var input = lbl.querySelector("input"), track = lbl.querySelector("span"); if (!input || !track) return;
    input.addEventListener("change", function () { track.classList.remove("mi-squash"); void track.offsetWidth; track.classList.add("mi-squash"); });
  }

  // 8. Search Expand: the icon unrolls into the field and slides aside.
  function search(form) {
    if (!once(form, "search")) return;
    var btn = form.querySelector("button"), input = form.querySelector("input");
    btn.setAttribute("aria-expanded", "false");
    function set(open) { form.classList.toggle("mi-open", open); btn.setAttribute("aria-expanded", String(open)); if (open) setTimeout(function () { input.focus(); }, 120); }
    btn.addEventListener("click", function () { if (form.classList.contains("mi-open") && input.value) form.requestSubmit ? form.requestSubmit() : form.submit(); else set(!form.classList.contains("mi-open")); });
    input.addEventListener("keydown", function (e) { if (e.key === "Escape") { input.value = ""; set(false); btn.focus(); } });
    input.addEventListener("blur", function () { if (!input.value) setTimeout(function () { if (document.activeElement !== btn) set(false); }, 150); });
  }

  // 9. Velocity Tilt: the value bubble swings with drag speed, then settles upright.
  function tilt(range) {
    if (!once(range, "tilt")) return;
    var wrap = document.createElement("span"); wrap.className = "mi-tilt-wrap";
    range.parentNode.insertBefore(wrap, range); wrap.appendChild(range);
    var b = document.createElement("span"); b.className = "mi-bubble"; b.setAttribute("aria-hidden", "true"); wrap.appendChild(b);
    var fmt = range.getAttribute("data-mi-format") || "{v}", lastX = null, lastT = 0, ang = 0, vel = 0, raf = 0;
    function pos() {
      var min = +range.min || 0, max = +range.max || 100, f = (range.value - min) / (max - min), thumb = 18;
      return f * (range.offsetWidth - thumb) + thumb / 2;
    }
    function draw() { b.textContent = fmt.replace("{v}", (+range.value).toLocaleString("en-IN")); b.style.left = pos() + "px"; b.style.rotate = ang + "deg"; }
    function spring() {
      if (reduce) { ang = 0; return draw(); }
      vel += (-ang) * .18; vel *= .72; ang += vel;
      draw();
      if (Math.abs(ang) > .05 || Math.abs(vel) > .05) raf = requestAnimationFrame(spring); else { ang = 0; draw(); }
    }
    range.addEventListener("input", function () {
      var x = pos(), t = performance.now();
      if (lastX !== null && !reduce) { var v = (x - lastX) / Math.max(8, t - lastT); ang = Math.max(-28, Math.min(28, -v * 22)); }
      lastX = x; lastT = t; cancelAnimationFrame(raf); raf = requestAnimationFrame(spring);
    });
    addEventListener("resize", draw); draw();
  }

  // 10. Liquid Heart: it fills like a glass, sloshes, then settles solid.
  function heart(btn) {
    if (!once(btn, "heart")) return;
    var id = "mih" + Math.random().toString(36).slice(2, 8);
    var d = "M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3 4.5 6.6 4.5c2.1 0 3.6 1.2 4.4 2.6.8-1.4 2.3-2.6 4.4-2.6 3.6 0 5.7 3.8 4.2 7.2C19.5 16.4 12 21 12 21z";
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><clipPath id="' + id + '"><path d="' + d + '"/></clipPath></defs>' +
      '<g clip-path="url(#' + id + ')"><g class="mi-liquid"><path class="mi-wave" d="M-12 4 q4 -2.4 8 0 t8 0 t8 0 t8 0 t8 0 V30 H-12z"/></g></g><path class="mi-outline" d="' + d + '"/></svg>';
    btn.addEventListener("click", function () {
      var on = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", String(on)); btn.classList.remove("mi-fill-go");
      if (on && !reduce) { void btn.offsetWidth; btn.classList.add("mi-fill-go"); }
      btn.dispatchEvent(new CustomEvent("mi:heart", { bubbles: true, detail: { on: on } }));
    });
  }

  function scan(root) {
    root = root || document;
    root.querySelectorAll("[data-mi-magnetic]").forEach(magnetic);
    root.querySelectorAll("[data-mi-pill]").forEach(pill);
    root.querySelectorAll(".mi-skel").forEach(skeleton);
    root.querySelectorAll("[data-mi-hold]").forEach(hold);
    root.querySelectorAll(".mi-toggle").forEach(toggle);
    root.querySelectorAll(".mi-search").forEach(search);
    root.querySelectorAll("input[type=range][data-mi-tilt]").forEach(tilt);
    root.querySelectorAll(".mi-heart").forEach(heart);
  }
  window.MI = { magnetic: magnetic, pill: pill, skeleton: skeleton, progress: progress, menu: menu, hold: hold, toggle: toggle, search: search, tilt: tilt, heart: heart, scan: scan };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { scan(); }); else scan();
})();
