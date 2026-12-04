/* =========================================================
   收禮紀念圖：1080×1350（直式 4:5），三種邊框
   ticket   樂園票券
   lights   聖誕燈串
   polaroid 拍立得
   ========================================================= */
(function () {
  const W = 1080, H = 1350;
  const SERIF = '"Noto Serif TC", "Songti TC", serif';
  const HAND = '"LXGW WenKai TC", "Kaiti TC", serif';
  const SANS = '"Noto Sans TC", "PingFang TC", sans-serif';
  const LIME = "#bcff3f", SAGE = "#d4deb6", OLIVE = "#69833a", INK = "#e8ecdc";

  function loadImage(src) {
    return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
  }
  async function fontsReady() {
    try {
      await Promise.all([
        document.fonts.load(`900 60px ${SERIF}`), document.fonts.load(`40px ${HAND}`), document.fonts.load(`30px ${SANS}`)
      ]);
    } catch { /* 字型讀不到就用備用字型 */ }
  }

  // 中文逐字換行；超過行數時最後一行加「…」
  function wrap(ctx, text, maxW, maxLines) {
    const lines = [];
    for (const para of String(text || "").split("\n")) {
      let line = "";
      for (const ch of para) {
        if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; }
        else line += ch;
      }
      lines.push(line);
    }
    if (lines.length > maxLines) {
      const cut = lines.slice(0, maxLines);
      let last = cut[maxLines - 1];
      while (last && ctx.measureText(last + "…").width > maxW) last = last.slice(0, -1);
      cut[maxLines - 1] = last + "…";
      return cut;
    }
    return lines;
  }
  function drawLines(ctx, lines, x, y, lh, align = "left") {
    ctx.textAlign = align;
    lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
    ctx.textAlign = "left";
  }
  // 圖片等比例放進框裡、置中
  function drawContain(ctx, im, x, y, w, h) {
    const s = Math.min(w / im.naturalWidth, h / im.naturalHeight);
    const dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function smoke(ctx, bg) {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    for (const [x, y, r, a] of [[200, 260, 520, .35], [880, 760, 560, .3], [420, 1250, 600, .28]]) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(70,82,68,${a})`); g.addColorStop(1, "rgba(70,82,68,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
  }
  // 卡片：橫線便條紙
  function paperNote(ctx, x, y, w, h, rot, card, sign) {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot * Math.PI / 180); ctx.translate(-w / 2, -h / 2);
    ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
    ctx.fillStyle = "#fbf4e2"; ctx.fillRect(0, 0, w, h);
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "rgba(122,90,60,.2)"; ctx.lineWidth = 2;
    for (let ly = 70; ly < h - 20; ly += 46) { ctx.beginPath(); ctx.moveTo(24, ly); ctx.lineTo(w - 24, ly); ctx.stroke(); }
    ctx.fillStyle = "#3b2f25"; ctx.font = `36px ${HAND}`;
    drawLines(ctx, wrap(ctx, card, w - 64, Math.floor((h - 110) / 46)), 32, 60, 46);
    ctx.fillStyle = "#6b5a48"; ctx.font = `30px ${HAND}`;
    ctx.textAlign = "right"; ctx.fillText(sign, w - 32, h - 28); ctx.textAlign = "left";
    ctx.restore();
  }
  function bulb(ctx, x, y, color, ang) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = "#4a5546"; ctx.fillRect(-7, -2, 14, 14);
    ctx.shadowColor = color; ctx.shadowBlur = 26;
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, 30, 11, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function stringLights(ctx, y0, flip) {
    const colors = ["#ff5151", "#3fd46a", "#fff6dc"];
    const spans = 4, sw = W / spans, sag = flip ? -60 : 60;
    ctx.strokeStyle = "#4a5546"; ctx.lineWidth = 3;
    let n = 0;
    for (let s = 0; s < spans; s++) {
      const x0 = s * sw, x1 = x0 + sw, cx = (x0 + x1) / 2, cy = y0 + sag * 2;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y0); ctx.stroke();
      for (let k = 0; k < 5; k++) {
        const t = (k + 0.5) / 5, m = 1 - t;
        const x = m * m * x0 + 2 * m * t * cx + t * t * x1, y = m * m * y0 + 2 * m * t * cy + t * t * y0;
        bulb(ctx, x, y, colors[n++ % 3], flip ? Math.PI : 0);
      }
    }
  }
  const fromLine = d => `來自 ${d.giver.id} ${d.giver.name}　給 ${d.me.id} ${d.me.name}`;

  /* ---------- 樂園票券 ---------- */
  function ticket(ctx, im, d) {
    smoke(ctx, "#0b0d0a");
    const x = 70, y = 70, w = W - 140, h = H - 140, tear = 975;
    ctx.fillStyle = "#1c211d"; roundRect(ctx, x, y, w, h, 28); ctx.fill();
    ctx.strokeStyle = LIME; ctx.lineWidth = 4; roundRect(ctx, x + 14, y + 14, w - 28, h - 28, 20); ctx.stroke();
    // 撕線兩側的半圓缺口
    ctx.fillStyle = "#0b0d0a";
    for (const cx of [x, x + w]) { ctx.beginPath(); ctx.arc(cx, tear, 34, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = OLIVE; ctx.lineWidth = 3; ctx.setLineDash([14, 12]);
    ctx.beginPath(); ctx.moveTo(x + 50, tear); ctx.lineTo(x + w - 50, tear); ctx.stroke(); ctx.setLineDash([]);
    // 標題
    ctx.textAlign = "center";
    ctx.fillStyle = SAGE; ctx.font = `30px ${SERIF}`; ctx.fillText("夜 行 樂 園", W / 2, 158);
    ctx.shadowColor = "rgba(188,255,63,.6)"; ctx.shadowBlur = 24;
    ctx.fillStyle = LIME; ctx.font = `900 72px ${SERIF}`; ctx.fillText("聖誕交換禮物", W / 2, 248);
    ctx.shadowBlur = 0; ctx.textAlign = "left";
    // 禮物圖
    const ix = 150, iy = 290, iw = W - 300, ih = 480;
    ctx.fillStyle = "#0f1210"; roundRect(ctx, ix, iy, iw, ih, 12); ctx.fill();
    drawContain(ctx, im, ix + 16, iy + 16, iw - 32, ih - 32);
    ctx.strokeStyle = OLIVE; ctx.lineWidth = 2; roundRect(ctx, ix, iy, iw, ih, 12); ctx.stroke();
    // 禮物文字
    ctx.fillStyle = INK; ctx.font = `32px ${SANS}`;
    drawLines(ctx, wrap(ctx, d.giftText, iw, 3), ix, iy + ih + 56, 46);
    // 票根：卡片
    ctx.fillStyle = INK; ctx.font = `38px ${HAND}`;
    if (d.card) {
      drawLines(ctx, wrap(ctx, d.card, w - 220, 2), x + 110, tear + 80, 52);
      ctx.fillStyle = SAGE; ctx.font = `32px ${HAND}`; ctx.textAlign = "right";
      ctx.fillText(`—— ${d.giver.name}`, x + w - 110, tear + 190); ctx.textAlign = "left";
    }
    ctx.fillStyle = OLIVE; ctx.font = `26px ${SANS}`; ctx.textAlign = "center";
    ctx.fillText(fromLine(d), W / 2, y + h - 44); ctx.textAlign = "left";
  }

  /* ---------- 聖誕燈串 ---------- */
  function lights(ctx, im, d) {
    smoke(ctx, "#0b0d0a");
    stringLights(ctx, 0, false);
    stringLights(ctx, H, true);
    ctx.textAlign = "center";
    ctx.fillStyle = SAGE; ctx.font = `30px ${SERIF}`; ctx.fillText("夜 行 樂 園", W / 2, 230);
    ctx.shadowColor = "rgba(255,246,220,.5)"; ctx.shadowBlur = 20;
    ctx.fillStyle = "#fff6dc"; ctx.font = `900 66px ${SERIF}`; ctx.fillText("聖誕交換禮物", W / 2, 312);
    ctx.shadowBlur = 0; ctx.textAlign = "left";
    // 禮物圖：白框照片，微微傾斜
    ctx.save(); ctx.translate(W / 2 - 90, 640); ctx.rotate(-2.5 * Math.PI / 180);
    const pw = 600, ph = 470;
    ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
    ctx.fillStyle = "#f4efe2"; ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "#1a1d19"; ctx.fillRect(-pw / 2 + 18, -ph / 2 + 18, pw - 36, ph - 36);
    drawContain(ctx, im, -pw / 2 + 30, -ph / 2 + 30, pw - 60, ph - 60);
    ctx.restore();
    // 禮物文字
    ctx.fillStyle = INK; ctx.font = `30px ${SANS}`;
    drawLines(ctx, wrap(ctx, d.giftText, 560, 4), 120, 950, 44);
    // 卡片便條
    if (d.card) paperNote(ctx, 690, 800, 300, 300, 4, d.card, `—— ${d.giver.name}`);
    ctx.fillStyle = SAGE; ctx.font = `26px ${SANS}`; ctx.textAlign = "center";
    ctx.fillText(fromLine(d), W / 2, H - 170); ctx.textAlign = "left";
  }

  /* ---------- 拍立得 ---------- */
  function polaroid(ctx, im, d) {
    ctx.fillStyle = "#2f3631"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(212,222,182,.06)";
    for (let y = 0; y < H; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < W; x += 8) ctx.fillRect(x, y, 2, 2);
    // 相紙
    ctx.save(); ctx.translate(W / 2, 560); ctx.rotate(-2 * Math.PI / 180);
    const pw = 780, ph = 900;
    ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
    ctx.fillStyle = "#fbf8f0"; ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
    ctx.shadowColor = "transparent";
    const win = pw - 80;
    ctx.fillStyle = "#1f221e"; ctx.fillRect(-win / 2, -ph / 2 + 40, win, win);
    drawContain(ctx, im, -win / 2 + 14, -ph / 2 + 54, win - 28, win - 28);
    // 相紙下緣的手寫字
    ctx.fillStyle = "#3b2f25"; ctx.font = `34px ${HAND}`;
    drawLines(ctx, wrap(ctx, d.giftText, win - 20, 2), -win / 2 + 10, -ph / 2 + win + 96, 44);
    // 紙膠帶
    ctx.fillStyle = "rgba(220,205,160,.75)";
    ctx.save(); ctx.translate(0, -ph / 2); ctx.rotate(3 * Math.PI / 180); ctx.fillRect(-110, -26, 220, 52); ctx.restore();
    ctx.restore();
    // 卡片便條，壓在相紙右下角
    if (d.card) paperNote(ctx, 640, 1020, 370, 250, 5, d.card, `—— ${d.giver.name}`);
    ctx.fillStyle = SAGE; ctx.font = `26px ${SANS}`;
    ctx.fillText("夜行樂園聖誕交換禮物", 80, H - 70);
    ctx.fillStyle = "rgba(212,222,182,.7)"; ctx.font = `24px ${SANS}`;
    ctx.fillText(fromLine(d), 80, H - 32);
  }

  const FRAMES = { ticket, lights, polaroid };

  async function render(frame, data) {
    await fontsReady();
    const im = await loadImage(data.giftImage);
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    (FRAMES[frame] || ticket)(cv.getContext("2d"), im, data);
    return cv;
  }

  window.Keepsake = { render };
})();
