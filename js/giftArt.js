/* =========================================================
   禮物盒／提袋繪圖引擎
   render(state, assets) 會回傳一段 400×400 的 SVG 字串，
   畫面預覽和輸出 PNG 都用同一段 SVG，所以兩邊看起來會一致。

   畫風：線條用各部位填色的深色版，邊緣加蠟筆毛邊濾鏡；
         背光面（右側）自動疊暗色。
   ========================================================= */
(function () {
  const OW = 5,
    OV = 0.6; // 最外圈輪廓：粗細、粗細起伏
  const CW = 2.6; // 盒底緞帶唇邊的外框粗細
  const SIDE = 0.72; // 暗面的暗度（色彩增值，越小越暗）
  const SHADOW = 0.76; // 盒蓋下方陰影的暗度

  // 目前畫線用的顏色（畫每個部位前切換）
  let ink = "#2b2b2a";

  /* ---------- 顏色工具 ---------- */
  function shade(h, p) {
    const n = parseInt(h.slice(1), 16),
      r = n >> 16,
      g = (n >> 8) & 255,
      b = n & 255;
    const f = (c) =>
      Math.max(
        0,
        Math.min(255, Math.round(p < 0 ? c * (1 + p) : c + (255 - c) * p)),
      );
    return (
      "#" +
      ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1)
    );
  }
  function mul(a, b) {
    const x = parseInt(a.slice(1), 16),
      y = parseInt(b.slice(1), 16);
    const c = (s) => Math.round((((x >> s) & 255) * ((y >> s) & 255)) / 255);
    return (
      "#" +
      ((1 << 24) + (c(16) << 16) + (c(8) << 8) + c(0)).toString(16).slice(1)
    );
  }
  // 線條色：同色相，降低亮度與彩度（粉紅 → 深粉橘、黃 → 芥末黃）；亮度最多 0.62，淺色包裝紙也看得到線
  function lineOf(hex) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) / 255,
      g = ((n >> 8) & 255) / 255,
      b = (n & 255) / 255;
    const max = Math.max(r, g, b),
      min = Math.min(r, g, b);
    let h = 0,
      s = 0,
      l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      h =
        max === r
          ? (g - b) / d + (g < b ? 6 : 0)
          : max === g
            ? (b - r) / d + 2
            : (r - g) / d + 4;
      h /= 6;
    }
    l = Math.max(0.12, Math.min(0.62, l * 0.8 - 0.02));
    s = s * 0.8;
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s,
      p = 2 * l - q;
    const f = (t) => {
      t = (t + 1) % 1;
      return t < 1 / 6
        ? p + (q - p) * 6 * t
        : t < 1 / 2
          ? q
          : t < 2 / 3
            ? p + (q - p) * (2 / 3 - t) * 6
            : p;
    };
    const to = (v) =>
      Math.round(v * 255)
        .toString(16)
        .padStart(2, "0");
    return "#" + to(f(h + 1 / 3)) + to(f(h)) + to(f(h - 1 / 3));
  }

  // 同色系的暗色濾鏡：主要的色光少暗一點、次要的多暗一點，
  // 疊上去後會是「深一點的同色」，而不是灰濛濛的顏色。
  // 灰、白、黑這類沒有色相的顏色，就用一般的灰色。
  function tint(base, g) {
    const n = parseInt(base.slice(1), 16),
      ch = [n >> 16, (n >> 8) & 255, n & 255].map((v) => v / 255);
    const max = Math.max(...ch),
      min = Math.min(...ch);
    const TINT = 0.6; // 0 = 純灰、1 = 最飽和的同色暗面
    const m =
      max - min < 0.04
        ? ch.map(() => g)
        : ch.map(
            (c) =>
              g * (1 - TINT) +
              TINT * 0.85 * (g + ((1 - g) * (c - min)) / (max - min)),
          );
    return (
      "#" +
      m
        .map((v) =>
          Math.round(Math.min(1, v) * 255)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")
    );
  }

  /* ---------- 手繪線條工具 ---------- */
  function rng(s) {
    return () => {
      s |= 0;
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const U = (a, b) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l, l];
  };

  // 圓角＋輕微彎曲的多邊形
  function rpath(pts, r, amp, seed) {
    const R = rng(seed),
      n = pts.length,
      ins = [],
      outs = [],
      res = [];
    for (let i = 0; i < n; i++) {
      const P = pts[i],
        A = pts[(i - 1 + n) % n],
        B = pts[(i + 1) % n];
      const a = U(P, A),
        b = U(P, B),
        rr = Math.min(r, a[2] / 2.5, b[2] / 2.5);
      ins.push([P[0] + a[0] * rr, P[1] + a[1] * rr]);
      outs.push([P[0] + b[0] * rr, P[1] + b[1] * rr]);
    }
    for (let i = 0; i < n; i++) {
      const P = pts[i],
        p0 = ins[i],
        p2 = outs[i];
      for (let j = 0; j <= 6; j++) {
        const t = j / 6,
          m = 1 - t;
        res.push([
          m * m * p0[0] + 2 * m * t * P[0] + t * t * p2[0],
          m * m * p0[1] + 2 * m * t * P[1] + t * t * p2[1],
        ]);
      }
      const q = ins[(i + 1) % n],
        d = U(p2, q),
        steps = Math.max(3, Math.round(d[2] / 4)),
        bow = amp * (R() * 2 - 1);
      for (let j = 1; j < steps; j++) {
        const t = j / steps,
          off = bow * Math.sin(Math.PI * t);
        res.push([
          p2[0] + (q[0] - p2[0]) * t - d[1] * off,
          p2[1] + (q[1] - p2[1]) * t + d[0] * off,
        ]);
      }
    }
    return res;
  }
  const D = (p) =>
    "M" + p.map((q) => q[0].toFixed(1) + "," + q[1].toFixed(1)).join("L") + "Z";

  // 外輪廓筆刷（粗細沿線緩慢起伏）
  function ring(p, base, vari, seed) {
    const R = rng(seed),
      n = p.length,
      ph = R() * 6;
    let per = 0;
    const s = [0];
    for (let i = 1; i < n; i++) {
      per += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      s.push(per);
    }
    per += Math.hypot(p[0][0] - p[n - 1][0], p[0][1] - p[n - 1][1]);
    const o = [],
      inn = [];
    for (let i = 0; i < n; i++) {
      const a = p[(i - 1 + n) % n],
        b = p[(i + 1) % n],
        d = U(a, b);
      const w =
        (base + vari * Math.sin(((2 * Math.PI * s[i]) / per) * 3 + ph)) / 2;
      o.push([p[i][0] - d[1] * w, p[i][1] + d[0] * w]);
      inn.push([p[i][0] + d[1] * w, p[i][1] - d[0] * w]);
    }
    return `<path d="${D(o)} ${D(inn)}" fill="${ink}" fill-rule="evenodd"/>`;
  }

  // 兩端收尖的線
  function taper(A, B, w, bow = 1.5, a = 0, b = 1) {
    const N = 16,
      dx = B[0] - A[0],
      dy = B[1] - A[1],
      len = Math.hypot(dx, dy),
      nx = -dy / len,
      ny = dx / len,
      L = [],
      Rr = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N,
        u = a + (b - a) * t,
        bo = bow * Math.sin(Math.PI * u);
      const x = A[0] + dx * u + nx * bo,
        y = A[1] + dy * u + ny * bo;
      const hw = (w * Math.pow(Math.sin(Math.PI * t), 0.55) + 0.4) / 2;
      L.push([x + nx * hw, y + ny * hw]);
      Rr.unshift([x - nx * hw, y - ny * hw]);
    }
    return `<path d="${D(L.concat(Rr))}" fill="${ink}"/>`;
  }
  const brk = (A, B, w, parts, bow) =>
    parts.map((p) => taper(A, B, w, bow, p[0], p[1])).join("");
  const FILL = (pts, f, r, amp, seed) =>
    `<path d="${D(rpath(pts, r, amp, seed))}" fill="${f}"/>`;
  const DARK = (pts, c, seed) =>
    `<path d="${D(rpath(pts, 6, 0.6, seed))}" fill="${c}" style="mix-blend-mode:multiply"/>`;
  const P = (pts, c) => `<path d="${D(pts)}" fill="${c}"/>`;
  const POLY = (d, w) =>
    `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const CRAYON = (s) => `<g filter="url(#crayon)">${s}</g>`;

  // 蠟筆毛邊：讓線條邊緣輕微抖動，並在邊緣挖出細小的顆粒
  const CRAYON_FILTER =
    `<filter id="crayon" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">` +
    `<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="wob"/>` +
    `<feDisplacementMap in="SourceGraphic" in2="wob" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="moved"/>` +
    `<feTurbulence type="fractalNoise" baseFrequency="2.2" numOctaves="1" seed="9" result="grain"/>` +
    `<feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -4 3.1" result="mask"/>` +
    `<feComposite in="moved" in2="mask" operator="in"/>` +
    `</filter>`;

  /* ---------- 填色：單色或包裝紙 ---------- */
  function fillPattern(id, part, transform, assets) {
    if (part.mode === "paper" && assets.papers[part.paper]) {
      const pp = assets.papers[part.paper],
        t = pp.tile;
      return (
        `<pattern id="${id}" width="${t}" height="${t}" patternUnits="userSpaceOnUse" patternTransform="${transform}">` +
        // 圖片比格子大一點點，蓋掉格子之間的細縫
        `<image href="${pp.dataUrl}" x="-0.3" y="-0.3" width="${t + 0.6}" height="${t + 0.6}" preserveAspectRatio="none"/></pattern>`
      );
    }
    return `<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="${part.color}"/></pattern>`;
  }
  function baseColor(part, assets) {
    if (part.mode === "paper" && assets.papers[part.paper])
      return assets.papers[part.paper].base;
    return part.color;
  }

  /* ---------- 禮物盒（對角視角） ----------
     座標說明（400×400）：盒子正前方的直角在 x=200，左右兩面對稱，
     水平邊的斜率約 0.25。 */
  const BOX_LM = "matrix(0.97,0.24,0,1,0,0)"; // 左面花紋方向
  const BOX_RM = "matrix(0.97,-0.24,0,1,0,0)"; // 右面花紋方向
  const BOX_TM = "matrix(0.97,0.24,0.97,-0.24,0,0)"; // 頂面花紋方向

  function drawBox(s, assets) {
    const bodyBase = baseColor(s.parts.body, assets),
      lidBase = baseColor(s.parts.lid, assets);
    const rc = s.parts.ribbon.color;
    const cF = rc,
      cS = mul(rc, tint(rc, SIDE)),
      cL = mul(rc, tint(rc, SHADOW)),
      cSL = mul(cS, tint(rc, SHADOW));
    const inkBody = lineOf(bodyBase),
      inkLid = lineOf(lidBase),
      inkRib = lineOf(rc);
    const gap = shade(bodyBase, -0.62);

    // 盒身
    const bH = [
      [75, 164],
      [325, 164],
      [325, 314],
      [200, 345],
      [75, 314],
    ];
    const bL = [
      [75, 164],
      [200, 195],
      [200, 345],
      [75, 314],
    ];
    const bR = [
      [200, 195],
      [325, 164],
      [325, 314],
      [200, 345],
    ];
    // 盒蓋
    const lH = [
      [63, 124],
      [200, 90],
      [337, 124],
      [337, 172],
      [200, 206],
      [63, 172],
    ];
    const lL = [
      [63, 124],
      [200, 158],
      [200, 206],
      [63, 172],
    ];
    const lR = [
      [200, 158],
      [337, 124],
      [337, 172],
      [200, 206],
    ];
    const lT = [
      [200, 158],
      [337, 124],
      [200, 90],
      [63, 124],
    ];
    const bHp = rpath(bH, 14, 0.8, 11),
      lHp = rpath(lH, 12, 0.8, 23);

    const defs =
      CRAYON_FILTER +
      fillPattern("bL", s.parts.body, BOX_LM, assets) +
      fillPattern("bR", s.parts.body, BOX_RM, assets) +
      fillPattern("lL", s.parts.lid, BOX_LM, assets) +
      fillPattern("lR", s.parts.lid, BOX_RM, assets) +
      fillPattern("lT", s.parts.lid, BOX_TM, assets) +
      `<clipPath id="bodyclip"><path d="${D(bHp)}"/></clipPath>`;

    /* ----- 盒身：色塊 ----- */
    let o =
      `<path d="${D(bHp)}" fill="url(#bL)"/>` +
      FILL(bR, "url(#bR)", 8, 0.6, 12);
    o += DARK(bR, tint(bodyBase, SIDE), 15);
    // 緞帶（左面亮、右面暗）
    o += P(
      [
        [126.5, 201.8],
        [148.5, 207.2],
        [148.5, 332.2],
        [126.5, 326.8],
      ],
      cF,
    );
    o += P(
      [
        [251.5, 207.2],
        [273.5, 201.8],
        [273.5, 326.8],
        [251.5, 332.2],
      ],
      cS,
    );
    // 從蓋緣垂下、斜斜貼回盒身的那段
    o += P(
      [
        [120.5, 186.3],
        [142.5, 191.7],
        [148.5, 208.5],
        [126.5, 203.1],
      ],
      cF,
    );
    o += P(
      [
        [257.5, 191.7],
        [279.5, 186.3],
        [273.5, 203.1],
        [251.5, 208.5],
      ],
      cS,
    );
    // 盒蓋下方的陰影
    o += `<path clip-path="url(#bodyclip)" d="M60,172 L200,207 L340,172 L340,190 L200,225 L60,190Z" fill="${tint(bodyBase, SHADOW)}" style="mix-blend-mode:multiply"/>`;
    // 緞帶懸空的三角空隙
    o +=
      P(
        [
          [142.5, 191.7],
          [149.5, 193.4],
          [148.5, 207.2],
        ],
        gap,
      ) +
      P(
        [
          [257.5, 191.7],
          [250.5, 193.4],
          [251.5, 207.2],
        ],
        gap,
      );

    /* ----- 盒身：線條 ----- */
    let ln = "";
    ink = inkBody;
    ln += brk(
      [200, 214],
      [200, 343],
      4,
      [
        [0, 0.45],
        [0.55, 1],
      ],
      1.2,
    );
    ln += ring(bHp, OW, OV, 31);
    ink = inkRib;
    ln +=
      brk(
        [126.5, 204],
        [126.5, 326],
        2.8,
        [
          [0, 0.55],
          [0.65, 1],
        ],
        0.6,
      ) +
      brk(
        [148.5, 209],
        [148.5, 331],
        2.8,
        [
          [0, 0.35],
          [0.45, 1],
        ],
        -0.6,
      );
    ln +=
      brk(
        [251.5, 209],
        [251.5, 331],
        2.8,
        [
          [0, 0.6],
          [0.7, 1],
        ],
        0.6,
      ) +
      brk(
        [273.5, 204],
        [273.5, 326],
        2.8,
        [
          [0, 0.4],
          [0.5, 1],
        ],
        -0.6,
      );
    ln +=
      taper([120.5, 187], [126.5, 203], 2.4, 0) +
      taper([142.5, 192.5], [148.5, 208], 2.4, 0);
    ln +=
      taper([279.5, 187], [273.5, 203], 2.4, 0) +
      taper([257.5, 192.5], [251.5, 208], 2.4, 0);
    o += CRAYON(ln);

    /* ----- 緞帶繞過盒底（蓋住外框） ----- */
    let lip = P(
      [
        [126.5, 326.8],
        [148.5, 332.2],
        [148.5, 338],
        [126.5, 332.6],
      ],
      cL,
    );
    lip += P(
      [
        [126.5, 320.5],
        [148.5, 325.9],
        [148.5, 332.2],
        [126.5, 326.8],
      ],
      cF,
    );
    lip += P(
      [
        [251.5, 332.2],
        [273.5, 326.8],
        [273.5, 332.6],
        [251.5, 338],
      ],
      cSL,
    );
    lip += P(
      [
        [251.5, 325.9],
        [273.5, 320.5],
        [273.5, 326.8],
        [251.5, 332.2],
      ],
      cS,
    );
    o += lip;
    ink = inkRib;
    o += CRAYON(
      POLY("M126.5,324 L126.5,332.6 L148.5,338 L148.5,329.5", CW) +
        POLY("M251.5,329.5 L251.5,338 L273.5,332.6 L273.5,324", CW),
    );

    /* ----- 盒蓋：色塊 ----- */
    o +=
      `<path d="${D(lHp)}" fill="url(#lL)"/>` +
      FILL(lT, "url(#lT)", 8, 0.6, 24) +
      FILL(lR, "url(#lR)", 6, 0.5, 25);
    o += DARK(lR, tint(lidBase, SIDE), 30);

    /* ----- 盒蓋：線條（先畫，緞帶再蓋在上面） ----- */
    ln = "";
    ink = inkLid;
    ln += taper([200, 160], [200, 204], 4, 0.6);
    ln += brk(
      [65, 124.5],
      [200, 158],
      4,
      [
        [0, 0.41],
        [0.6, 1],
      ],
      -1,
    );
    ln += brk(
      [200, 158],
      [335, 124.5],
      4,
      [
        [0, 0.4],
        [0.59, 1],
      ],
      1,
    );
    ln += ring(lHp, OW, OV, 41);
    o += CRAYON(ln);

    /* ----- 緞帶：一律在最上層 ----- */
    // 從蓋緣垂下的那段（重畫一次，蓋住盒蓋下緣的輪廓線）
    o += P(
      [
        [120.5, 186.3],
        [142.5, 191.7],
        [148.5, 208.5],
        [126.5, 203.1],
      ],
      cF,
    );
    o += P(
      [
        [257.5, 191.7],
        [279.5, 186.3],
        [273.5, 203.1],
        [251.5, 208.5],
      ],
      cS,
    );
    // 盒蓋側面
    o += P(
      [
        [120.5, 138.3],
        [142.5, 143.7],
        [142.5, 191.7],
        [120.5, 186.3],
      ],
      cF,
    );
    o += P(
      [
        [257.5, 143.7],
        [279.5, 138.3],
        [279.5, 186.3],
        [257.5, 191.7],
      ],
      cS,
    );
    // 頂面的十字緞帶：越過後緣的地方稍微往外推，蓋住盒蓋外框的內半邊
    // （先畫右前→左後那條，再畫左前→右後那條壓在上面）
    const A1 = [120, 107.6],
      A2 = [142, 102.2]; // 左後端（外推後）
    const B1 = [258, 102.2],
      B2 = [280, 107.6]; // 右後端（外推後）
    o += P([[257.5, 143.7], [279.5, 138.3], A2, A1], cF);
    o += P([[120.5, 138.3], [142.5, 143.7], B2, B1], cF);

    ln = "";
    ink = inkRib;
    ln +=
      taper([120.5, 187], [126.5, 203], 2.4, 0) +
      taper([142.5, 192.5], [148.5, 208], 2.4, 0);
    ln +=
      taper([279.5, 187], [273.5, 203], 2.4, 0) +
      taper([257.5, 192.5], [251.5, 208], 2.4, 0);
    ln +=
      brk([120.5, 140], [120.5, 186], 2.4, [[0, 1]], 0) +
      brk([142.5, 145.5], [142.5, 191], 2.4, [[0, 1]], 0);
    ln +=
      brk([257.5, 145.5], [257.5, 191], 2.4, [[0, 1]], 0) +
      brk([279.5, 140], [279.5, 186], 2.4, [[0, 1]], 0);
    ln +=
      brk(
        [257.5, 143.7],
        A1,
        2.6,
        [
          [0.05, 0.4],
          [0.6, 1],
        ],
        0.8,
      ) +
      brk(
        [279.5, 138.3],
        A2,
        2.6,
        [
          [0.05, 0.35],
          [0.55, 1],
        ],
        -0.8,
      );
    ln +=
      brk([120.5, 138.3], B1, 2.6, [[0.05, 1]], 0.8) +
      brk(
        [142.5, 143.7],
        B2,
        2.6,
        [
          [0.05, 0.45],
          [0.55, 1],
        ],
        -0.8,
      );
    // 緞帶翻過後緣的外框
    ln += POLY(`M${A1} L${A2}`, 2.8) + POLY(`M${B1} L${B2}`, 2.8);
    o += CRAYON(ln);
    if (s.parts.ribbon.bow !== false) o += drawBowArt(rc, assets);
    return { defs, body: o };
  }

  /* ---------- 蝴蝶結（主辦提供的線稿） ----------
     線稿拆成四層：亮面、中間調、暗面（緞帶捲到背面的部分）、線條，
     每一層依緞帶顏色上色，所以玩家換緞帶顏色，蝴蝶結也跟著換。 */
  function drawBowArt(rc, assets) {
    const b = assets.bow;
    if (!b) return "";
    const p = b.box,
      h = p.w / b.aspect;
    const layers = [
      ["light", rc],
      ["mid", mul(rc, tint(rc, 0.78))],
      ["dark", mul(rc, tint(rc, 0.58))],
      ["line", lineOf(rc)],
    ];
    let defs = "",
      o = "";
    for (const [k, c] of layers) {
      defs += `<filter id="bow-${k}" color-interpolation-filters="sRGB"><feFlood flood-color="${c}"/><feComposite in2="SourceAlpha" operator="in"/></filter>`;
      const img = `<image href="${b[k]}" x="${p.x}" y="${p.y}" width="${p.w}" height="${h.toFixed(1)}" filter="url(#bow-${k})"/>`;
      // 線條層加上跟盒子一樣的蠟筆毛邊
      o += k === "line" ? CRAYON(img) : img;
    }
    return `<defs>${defs}</defs>${o}`;
  }

  /* ---------- 提袋 ---------- */
  const FM = "matrix(1,0,0,1,0,0)";
  const BAG_SIDE = "matrix(0.87,-0.5,0,1,0,0)";
  function drawBag(s, assets) {
    const base = baseColor(s.parts.body, assets);
    const hc = s.parts.handle.color,
      hem = shade(base, -0.3),
      inner = shade(base, -0.72);
    const inkBag = lineOf(base),
      inkHandle = lineOf(hc);
    const H = [
      [110, 140],
      [160, 112],
      [320, 112],
      [320, 312],
      [270, 340],
      [110, 340],
    ];
    const Hp = rpath(H, 14, 0.8, 51),
      S = [
        [270, 140],
        [320, 112],
        [320, 312],
        [270, 340],
      ];
    const defs =
      CRAYON_FILTER +
      fillPattern("gF", s.parts.body, FM, assets) +
      fillPattern("gS", s.parts.body, BAG_SIDE, assets) +
      `<clipPath id="bagclip"><path d="${D(Hp)}"/></clipPath>`;
    const handle = (d) =>
      CRAYON(
        `<path d="${d}" stroke="${inkHandle}" stroke-width="13" fill="none" stroke-linecap="round"/>`,
      ) +
      `<path d="${d}" stroke="${hc}" stroke-width="8" fill="none" stroke-linecap="round"/>`;
    let o = handle("M201 114 C199 52 281 50 280 114");
    o += `<path d="${D(Hp)}" fill="url(#gF)"/>`;
    o += FILL(S, "url(#gS)", 8, 0.6, 53) + DARK(S, tint(base, SIDE), 54);
    o +=
      `<g clip-path="url(#bagclip)">` +
      P(
        [
          [100, 141],
          [270, 141],
          [330, 107],
          [150, 100],
        ],
        inner,
      );
    o +=
      P(
        [
          [100, 139.4],
          [270.4, 139.4],
          [270.4, 156],
          [100, 156],
        ],
        hem,
      ) +
      P(
        [
          [269.6, 139.8],
          [326, 107.8],
          [326, 125],
          [269.6, 156.3],
        ],
        mul(hem, tint(hem, SIDE)),
      ) +
      `</g>`;
    ink = inkBag;
    let ln = brk(
      [295, 130],
      [295, 326],
      2.6,
      [
        [0.05, 0.45],
        [0.55, 0.95],
      ],
      1.2,
    );
    ln +=
      brk(
        [112, 156],
        [270, 156],
        3,
        [
          [0.04, 0.6],
          [0.7, 0.96],
        ],
        -1.2,
      ) +
      brk([270, 156], [319, 128], 2.6, [[0.05, 0.9]], 0.8) +
      brk(
        [270, 142],
        [270, 340],
        4,
        [
          [0, 0.5],
          [0.6, 1],
        ],
        1.5,
      );
    ln += ring(Hp, OW, OV, 61);
    o += CRAYON(ln);
    o += handle("M151 142 C148 72 232 68 229 142");
    // 提袋本體橫跨 110～320，往左挪 15 讓它置中於畫面
    return { defs, body: `<g transform="translate(-15 0)">${o}</g>` };
  }

  /* ---------- 背景與裝飾 ---------- */
  function drawBackground(s, assets) {
    const bg = s.bg;
    if (bg.id === "color")
      return `<rect width="400" height="400" fill="${bg.color}"/>`;
    if (assets.bgs[bg.id])
      return `<image href="${assets.bgs[bg.id]}" width="400" height="400" preserveAspectRatio="xMidYMid slice"/>`;
    return "";
  }
  function drawDecoration(s, assets) {
    const d = assets.decos[s.deco.id];
    if (!d) return "";
    const pos = d[s.type];
    if (!pos) return "";
    let href = d.dataUrl;
    if (d.recolor) {
      // 禮物盒：跟著緞帶顏色；提袋：用玩家另外選的裝飾顏色
      const c = s.type === "box" ? s.parts.ribbon.color : s.deco.color;
      const svg = d.text
        .replace(/RIBBONDARK/g, mul(c, tint(c, SIDE)))
        .replace(/RIBBONLIGHT/g, shade(c, 0.45))
        .replace(/RIBBONLINE/g, lineOf(c))
        .replace(/RIBBONCOLOR/g, c);
      href =
        "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svg)));
    }
    const h = pos.w / d.aspect;
    const img = `<image href="${href}" x="${pos.x}" y="${pos.y}" width="${pos.w}" height="${h.toFixed(1)}"/>`;
    if (!pos.skew) return img;
    // 斜放：以蝴蝶結的結（圖的 50%, 40% 處）為中心，讓橫向順著盒面的斜度，垂直方向不變
    const kx = pos.x + pos.w * 0.5,
      ky = pos.y + h * 0.4;
    return `<g transform="translate(${kx.toFixed(1)} ${ky.toFixed(1)}) skewY(${pos.skew}) translate(${(-kx).toFixed(1)} ${(-ky).toFixed(1)})">${img}</g>`;
  }

  function render(state, assets) {
    const art =
      state.type === "bag" ? drawBag(state, assets) : drawBox(state, assets);
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400" style="isolation:isolate">` +
      `<defs>${art.defs}</defs>` +
      drawBackground(state, assets) +
      `<g>${art.body}</g>` +
      drawDecoration(state, assets) +
      `</svg>`
    );
  }

  window.GiftArt = { render, shade, mul };
})();
