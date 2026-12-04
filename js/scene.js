/* =========================================================
   背景摩天輪：輪框一格一格轉，車廂永遠朝下，
   每轉一格車廂會因為慣性晃幾下再停住（也是一格一格的）。
   ========================================================= */
/* ---------- 開場頂端的聖誕燈串 ----------
   電線一段一段往下垂，燈泡紅、綠、白輪流排；
   依畫面寬度重新排列，所以手機、電腦都會剛好鋪滿。 */
(function () {
  const svg = document.querySelector(".string-lights");
  if (!svg) return;
  const COLORS = ["red", "green", "white"];
  const SPAN = 260;      // 每一段電線的寬度（px）
  const SAG = 44;        // 電線下垂的深度
  const PER_SPAN = 6;    // 每段掛幾顆燈泡

  function build() {
    const w = svg.clientWidth || window.innerWidth;
    const spans = Math.max(2, Math.round(w / SPAN));
    const sw = w / spans;
    let wire = "", bulbs = "", n = 0;
    for (let s = 0; s < spans; s++) {
      const x0 = s * sw, x1 = x0 + sw, top = 6;
      // 二次貝茲曲線：兩端固定在上方，中間垂下來
      const cx = (x0 + x1) / 2, cy = top + SAG * 2;
      wire += `M${x0.toFixed(1)} ${top} Q${cx.toFixed(1)} ${cy} ${x1.toFixed(1)} ${top} `;
      for (let k = 0; k < PER_SPAN; k++) {
        const t = (k + 0.5) / PER_SPAN, m = 1 - t;
        const x = m * m * x0 + 2 * m * t * cx + t * t * x1;
        const y = m * m * top + 2 * m * t * cy + t * t * top;
        const dx = 2 * m * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * m * (cy - top) + 2 * t * (top - cy);
        const ang = Math.atan2(dy, dx) * 180 / Math.PI * 0.6;   // 燈泡跟著電線方向稍微歪
        const c = COLORS[n % 3];
        bulbs += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)})">` +
          `<rect class="socket" x="-4.5" y="-1" width="9" height="9" rx="2"/>` +
          `<ellipse class="bulb c-${c} g${n % 3}" cx="0" cy="19" rx="7.5" ry="11.5"/></g>`;
        n++;
      }
    }
    svg.setAttribute("viewBox", `0 0 ${w} 130`);
    svg.innerHTML = `<path class="wire" d="${wire}"/>${bulbs}`;
  }
  build();
  let t;
  window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(build, 150); });
})();

(function () {
  const svg = document.querySelector(".wheel");
  if (!svg) return;

  const C = 450;             // 輪軸中心（SVG 座標）
  const R = 350;             // 車廂掛點所在的外圈半徑
  const CABINS = 12;
  const STEP_DEG = 7.5;      // 每一格轉幾度（360 / 7.5 = 48 格一圈）
  const FRAME_MS = 200;      // 一格畫面的時間
  const FRAMES_PER_STEP = 5; // 每轉一格，中間放幾格晃動畫面（5 × 200ms = 1 秒轉一格）
  const SWING = [7, -4.5, 2.5, -1, 0]; // 晃動角度（度）：剛轉完晃最大，慢慢停下

  const frame = svg.querySelector(".wheel-frame");
  const cabins = [...svg.querySelectorAll(".cab")];
  let angle = 0, tick = 0;

  function draw(swing) {
    frame.setAttribute("transform", `rotate(${angle} ${C} ${C})`);
    cabins.forEach((cab, i) => {
      const t = (angle + i * (360 / CABINS)) * Math.PI / 180;
      const x = C + R * Math.sin(t), y = C - R * Math.cos(t);
      // 掛點往右移動時（輪子上半部），車廂底部會落後，往左晃；下半部相反
      const tilt = swing * Math.cos(t);
      cab.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${tilt.toFixed(2)})`);
    });
  }

  draw(0);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  setInterval(() => {
    const f = tick % FRAMES_PER_STEP;
    if (f === 0) angle = (angle + STEP_DEG) % 360;
    draw(SWING[f]);
    tick++;
  }, FRAME_MS);
})();
