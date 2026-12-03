/* Awards section — cursor-reactive liquid background.
   Lightweight stable-fluids simulation (no libraries) styled like the
   "liquid" effect on trivenipowertransmission.com: colour = flow speed,
   palette #F58220 → #FFC20E → #FFC717, auto-demo when the cursor is idle. */
(function () {
  "use strict";

  // works for both layouts: index.html (.awards__liquid) and index-option-2.html (.awards2__liquid)
  var host = document.querySelector(".awards__liquid, .awards2__liquid, .awards3__liquid, .awards4__liquid");
  var section = host && host.closest("section");
  if (!host || !section) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var OPTS = {
    colors: ["#F58220", "#FFC20E", "#FFC717"],
    cellPx: 8,           // one simulation cell ≈ 8 CSS px (finer grid = thinner wisps)
    mouseForce: 11,      // site: mouseForce 11
    cursorPx: 65,        // site: cursorSize 65 (65px radius, quadratic falloff)
    siteDt: 0.014,       // site's simulation dt — used to convert units to match its look
    autoIntensity: 2.2,  // site: autoIntensity 2.2
    iterations: 18,      // pressure solver iterations
    damping: 0.985,
    autoDemo: true,
    autoSpeed: 0.4,
    autoResumeDelay: 3000
  };

  var canvas = document.createElement("canvas");
  var ctx = canvas.getContext("2d");
  host.appendChild(canvas);

  var buf = document.createElement("canvas");   // low-res simulation image
  var bctx = buf.getContext("2d");

  var W, H, N, R, COLOR_K, u, v, u0, v0, p, div, img;
  // site adds (mouse delta / 2) * mouseForce in clip units per frame; in our
  // cells/frame units that is: delta(cells) * mouseForce * dt
  var FORCE_K = OPTS.mouseForce * OPTS.siteDt;

  function hexToRgb(h) {
    h = h.replace("#", "");
    return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
  }
  var PAL = OPTS.colors.map(hexToRgb);
  var LUT = new Uint8ClampedArray(256 * 3);     // palette lookup
  (function () {
    for (var i = 0; i < 256; i++) {
      var t = i / 255 * (PAL.length - 1);
      var k = Math.min(PAL.length - 2, Math.floor(t)), f = t - k;
      for (var c = 0; c < 3; c++) LUT[i * 3 + c] = PAL[k][c] * (1 - f) + PAL[k + 1][c] * f;
    }
  })();

  function alloc() {
    var r = host.getBoundingClientRect();
    var cw = Math.max(1, Math.round(r.width)), ch = Math.max(1, Math.round(r.height));
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    W = Math.max(60, Math.min(240, Math.round(cw / OPTS.cellPx)));
    H = Math.max(24, Math.round(W * ch / cw));
    R = OPTS.cursorPx * W / cw;          // cursor radius in cells
    // our velocity is in cells/frame; the site's is in "uv per dt".
    // site velocity = ours * (px per cell) / (dt * width) = ours / (dt * W)
    COLOR_K = 1 / (OPTS.siteDt * W);
    N = W * H;
    u = new Float32Array(N); v = new Float32Array(N);
    u0 = new Float32Array(N); v0 = new Float32Array(N);
    p = new Float32Array(N); div = new Float32Array(N);
    buf.width = W; buf.height = H;
    img = bctx.createImageData(W, H);
  }

  function IX(x, y) { return x + y * W; }

  function sample(f, x, y) {               // bilinear sample with clamped edges
    if (x < 0) x = 0; if (y < 0) y = 0;
    if (x > W - 1.001) x = W - 1.001; if (y > H - 1.001) y = H - 1.001;
    var i = x | 0, j = y | 0, s = x - i, t = y - j, k = IX(i, j);
    return (f[k] * (1 - s) + f[k + 1] * s) * (1 - t) + (f[k + W] * (1 - s) + f[k + W + 1] * s) * t;
  }

  function advect(dt) {
    u0.set(u); v0.set(v);
    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var k = IX(x, y);
        var px = x - dt * u0[k], py = y - dt * v0[k];
        u[k] = sample(u0, px, py) * OPTS.damping;
        v[k] = sample(v0, px, py) * OPTS.damping;
      }
    }
  }

  function project() {
    var x, y, k;
    for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) {
      k = IX(x, y);
      div[k] = -0.5 * (u[k + 1] - u[k - 1] + v[k + W] - v[k - W]);
      p[k] = 0;
    }
    for (var it = 0; it < OPTS.iterations; it++) {
      for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) {
        k = IX(x, y);
        p[k] = (div[k] + p[k - 1] + p[k + 1] + p[k - W] + p[k + W]) * 0.25;
      }
    }
    for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) {
      k = IX(x, y);
      u[k] -= 0.5 * (p[k + 1] - p[k - 1]);
      v[k] -= 0.5 * (p[k + W] - p[k - W]);
    }
    // edges: fade velocity out over a few cells so nothing piles up at the border
    var E = 4;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var e = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (e < E) { k = IX(x, y); var f = e / E; u[k] *= f; v[k] *= f; }
    }
  }

  function splat(gx, gy, fx, fy) {
    // same brush as the site's shader: d = 1 - min(dist/R, 1); weight = d²
    var r = R;
    var x0 = Math.max(0, Math.floor(gx - r)), x1 = Math.min(W - 1, Math.ceil(gx + r));
    var y0 = Math.max(0, Math.floor(gy - r)), y1 = Math.min(H - 1, Math.ceil(gy + r));
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var dx = x - gx, dy = y - gy;
      var dd = 1 - Math.min(Math.sqrt(dx * dx + dy * dy) / r, 1);
      if (dd <= 0) continue;
      var w = dd * dd;
      var k = IX(x, y);
      u[k] += fx * w; v[k] += fy * w;
    }
  }

  function render() {
    var d = img.data;
    for (var k = 0, q = 0; k < N; k++, q += 4) {
      // same mapping as the site's shader: colour & alpha both = clamp(|velocity|)
      var m = Math.sqrt(u[k] * u[k] + v[k] * v[k]) * COLOR_K;
      if (m > 1) m = 1;
      var li = (m * 255) | 0;
      d[q] = LUT[li * 3]; d[q + 1] = LUT[li * 3 + 1]; d[q + 2] = LUT[li * 3 + 2];
      d[q + 3] = m * 255;
    }
    bctx.putImageData(img, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(buf, 0, 0, canvas.width, canvas.height);
  }

  /* ---------- pointer + auto demo ---------- */
  var pointer = { x: 0, y: 0, px: 0, py: 0, has: false };
  var lastUser = -1e9, autoT = Math.random() * 100, autoBlend = 0;

  section.addEventListener("pointermove", function (e) {
    var r = host.getBoundingClientRect();
    var x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    if (!pointer.has) { pointer.px = x; pointer.py = y; }
    pointer.x = x; pointer.y = y; pointer.has = true;
    lastUser = performance.now();
  }, { passive: true });

  section.addEventListener("pointerleave", function () { pointer.has = false; }, { passive: true });

  function drive(now) {
    var userActive = now - lastUser < OPTS.autoResumeDelay;
    if (userActive && pointer.has) {
      autoBlend = 0;
      var fx = (pointer.x - pointer.px) * FORCE_K;
      var fy = (pointer.y - pointer.py) * FORCE_K;
      if (fx || fy) splat(pointer.x, pointer.y, fx, fy);
      pointer.px = pointer.x; pointer.py = pointer.y;
    } else if (OPTS.autoDemo) {
      autoBlend = Math.min(1, autoBlend + 0.01);     // ramp in smoothly
      autoT += 0.016 * OPTS.autoSpeed;
      var ax = W * (0.5 + 0.38 * Math.sin(autoT * 1.3) * Math.cos(autoT * 0.47));
      var ay = H * (0.5 + 0.34 * Math.sin(autoT * 0.9 + 1.7));
      var bx = W * (0.5 + 0.38 * Math.sin((autoT + 0.02) * 1.3) * Math.cos((autoT + 0.02) * 0.47));
      var by = H * (0.5 + 0.34 * Math.sin((autoT + 0.02) * 0.9 + 1.7));
      // (bx-ax) spans 0.02 of autoT; one frame advances autoT by 0.016*autoSpeed
      var perFrame = (0.016 * OPTS.autoSpeed) / 0.02;
      var k = perFrame * FORCE_K * OPTS.autoIntensity * autoBlend;
      splat(ax, ay, (bx - ax) * k, (by - ay) * k);
    }
  }

  /* ---------- loop, visibility, resize ---------- */
  var running = false, visible = true, raf = null, last = 0;

  function loop(now) {
    if (!running) return;
    var dt = Math.min(2, (now - (last || now)) / 16.67) || 1;
    last = now;
    drive(now);
    advect(dt);
    project();
    render();
    raf = requestAnimationFrame(loop);
  }

  function start() { if (running) return; running = true; last = 0; raf = requestAnimationFrame(loop); }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = null; }

  alloc();

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible && !document.hidden) start(); else stop();
    }, { threshold: 0 }).observe(host);
  } else {
    start();
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop(); else if (visible) start();
  });

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(alloc, 150);
  });
})();
