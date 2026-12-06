/* =========================================================
   禮物包裝與繳交
   - 禮物盒：編輯器（GiftArt）或自行上傳
   - 禮物：文字、圖片
   - 卡片：50 字以內
   - 送出：傳到 Apps Script 後台，拿回驗證碼後顯示總表
   ========================================================= */
(function () {
  const C = window.GIFT_CONFIG;
  const L = C.limits;
  const $ = (s) => document.querySelector(s);

  const state = {
    town: C.towns[0],
    num: "",
    boxMode: "editor", // editor | upload
    type: "box",
    parts: {
      body: {
        mode: "color",
        color: "#c8413b",
        paper: C.papers[0] && C.papers[0].id,
      },
      lid: {
        mode: "color",
        color: "#c8413b",
        paper: C.papers[0] && C.papers[0].id,
      },
      ribbon: { color: "#f2c14e", bow: true },
      handle: { color: "#4a3f35" },
    },
    deco: { id: "none", color: "#f2c14e" },
    bg: { id: "none", color: "#e9dfc8" },
    uploadImg: null, // 自行上傳的禮物盒（Image）
    giftImage: null, // 禮物圖片（data URL）
  };
  const assets = { papers: {}, decos: {}, bgs: {} };

  const PARTS = {
    box: [
      ["body", "盒身", true],
      ["lid", "盒蓋", true],
      ["ribbon", "緞帶", false],
    ],
    bag: [
      ["body", "袋身", true],
      ["handle", "提把", false],
    ],
  };

  /* ---------- 小工具 ---------- */
  function blobToDataUrl(b) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.onerror = rej;
      fr.readAsDataURL(b);
    });
  }
  function loadImage(url) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = url;
    });
  }
  function setError(id, msg) {
    $(id).textContent = msg || "";
  }
  function idText() {
    return state.num
      ? `${state.town}-${state.num.padStart(C.idDigits, "0")}`
      : `${state.town}-${"_".repeat(C.idDigits)}`;
  }

  /* ---------- 讀取素材 ---------- */
  // 素材全部同時下載（不用一張等一張），某一張失敗也不會卡住其他的
  async function loadAssets() {
    const getBlob = async (src) => {
      const r = await fetch(src);
      if (!r.ok) throw new Error(src);
      return r.blob();
    };

    const papers = C.papers.map(async (p) => {
      try {
        assets.papers[p.id] = {
          dataUrl: await blobToDataUrl(await getBlob(p.src)),
          tile: p.tile,
          base: p.base,
        };
      } catch {
        console.warn("包裝紙讀取失敗：", p.src);
      }
    });

    const decos = C.decorations
      .filter((d) => d.src)
      .map(async (d) => {
        try {
          const r = await fetch(d.src);
          const entry = { box: d.box, bag: d.bag, recolor: !!d.recolor };
          if (d.recolor) {
            entry.text = await r.text();
            entry.dataUrl =
              "data:image/svg+xml;base64," +
              btoa(unescape(encodeURIComponent(entry.text)));
          } else {
            entry.dataUrl = await blobToDataUrl(await r.blob());
          }
          const im = await loadImage(entry.dataUrl).catch(() => null);
          entry.aspect = im
            ? (im.naturalWidth || 1) / (im.naturalHeight || 1)
            : 1;
          assets.decos[d.id] = entry;
        } catch {
          console.warn("裝飾讀取失敗：", d.src);
        }
      });

    // 蝴蝶結四層都到齊才放進 assets，避免畫到一半的蝴蝶結
    const bow = C.bow
      ? (async () => {
          const b = { box: C.bow.box };
          const keys = ["light", "mid", "dark", "line"];
          const urls = await Promise.all(
            keys.map(async (k) => blobToDataUrl(await getBlob(C.bow[k]))),
          );
          keys.forEach((k, i) => {
            b[k] = urls[i];
          });
          const im = await loadImage(b.line);
          b.aspect = im.naturalWidth / im.naturalHeight;
          assets.bow = b;
        })()
      : Promise.resolve();

    // 包裝紙和蝴蝶結各自載好就先重畫一次，不用等全部
    papers.forEach((pr) => pr.then(draw));
    bow.then(draw, () => console.warn("蝴蝶結讀取失敗"));

    await Promise.all([...papers, ...decos, bow.catch(() => {})]);
  }

  /* ---------- 預覽 ---------- */
  function draw() {
    if (state.boxMode === "editor") {
      $("#art").innerHTML = GiftArt.render(state, assets);
    } else if (state.uploadImg) {
      $("#art").innerHTML = "";
      const im = state.uploadImg.cloneNode();
      im.alt = "你上傳的禮物盒";
      im.className = "upload-preview";
      $("#art").appendChild(im);
    } else {
      $("#art").innerHTML = `<p class="stage-empty">上傳的圖片會顯示在這裡</p>`;
    }
    $("#stamp").textContent = idText();
  }

  /* ---------- 編輯器面板 ---------- */
  function buildParts() {
    const box = $("#parts");
    box.innerHTML = "";
    for (const [key, label, fillable] of PARTS[state.type]) {
      const part = state.parts[key];
      const wrap = document.createElement("div");
      wrap.className = "part";
      let html = `<div class="part-head"><span class="part-name">${label}</span>`;
      if (fillable) {
        html +=
          `<span class="seg" role="radiogroup" aria-label="${label}填色方式">` +
          `<label><input type="radio" name="mode-${key}" value="color"${part.mode === "color" ? " checked" : ""}><span>單色</span></label>` +
          `<label><input type="radio" name="mode-${key}" value="paper"${part.mode === "paper" ? " checked" : ""}><span>包裝紙</span></label></span>`;
      }
      html += `</div>`;
      if (!fillable || part.mode === "color") {
        html += `<label class="color-row"><input type="color" value="${part.color}" data-part="${key}"><span>選擇顏色</span></label>`;
        if (key === "ribbon")
          html += `<label class="switch bow-switch"><input type="checkbox" id="bow-on"${part.bow ? " checked" : ""}><span>加上蝴蝶結</span></label>`;
      } else {
        html +=
          `<div class="papers" role="radiogroup" aria-label="${label}包裝紙">` +
          C.papers
            .map(
              (p) =>
                `<label class="paper"><input type="radio" name="paper-${key}" value="${p.id}"${p.id === part.paper ? " checked" : ""}>` +
                `<span class="swatch" style="background-image:url('${p.src}')"></span><span class="paper-name">${p.name}</span></label>`,
            )
            .join("") +
          `</div><p class="paper-desc">${(C.papers.find((p) => p.id === part.paper) || {}).desc || ""}</p>`;
      }
      wrap.innerHTML = html;
      box.appendChild(wrap);
    }
    box.querySelectorAll("input[type=color]").forEach((el) =>
      el.addEventListener("input", (e) => {
        state.parts[e.target.dataset.part].color = e.target.value;
        draw();
      }),
    );
    const bowOn = box.querySelector("#bow-on");
    if (bowOn)
      bowOn.addEventListener("change", (e) => {
        state.parts.ribbon.bow = e.target.checked;
        draw();
      });
    box.querySelectorAll('input[name^="mode-"]').forEach((el) =>
      el.addEventListener("change", (e) => {
        state.parts[e.target.name.slice(5)].mode = e.target.value;
        buildParts();
        draw();
      }),
    );
    box.querySelectorAll('input[name^="paper-"]').forEach((el) =>
      el.addEventListener("change", (e) => {
        state.parts[e.target.name.slice(6)].paper = e.target.value;
        buildParts();
        draw();
      }),
    );
  }
  let syncDecoColor = () => {};
  function buildDeco() {
    $("#deco-field").hidden = C.decorations.length <= 1;
    const sel = $("#deco");
    sel.innerHTML = C.decorations
      .map((d) => `<option value="${d.id}">${d.name}</option>`)
      .join("");
    sel.value = state.deco.id;
    // 禮物盒的裝飾跟著緞帶顏色，只有提袋需要另外選顏色
    const sync = () => {
      const d = C.decorations.find((x) => x.id === state.deco.id);
      $("#deco-color-row").hidden = !(d && d.recolor && state.type === "bag");
    };
    syncDecoColor = sync;
    sel.addEventListener("change", () => {
      state.deco.id = sel.value;
      sync();
      draw();
    });
    $("#deco-color").value = state.deco.color;
    $("#deco-color").addEventListener("input", (e) => {
      state.deco.color = e.target.value;
      draw();
    });
    sync();
  }
  function buildBg() {
    // 已停用：不讓玩家選背景，一律輸出透明 PNG
    const box = $("#bgs");
    box.innerHTML = C.backgrounds
      .map(
        (b) =>
          `<label><input type="radio" name="bg" value="${b.id}"${b.id === state.bg.id ? " checked" : ""}><span>${b.name}</span></label>`,
      )
      .join("");
    const sync = () => {
      $("#bg-color-row").hidden = state.bg.id !== "color";
    };
    box.addEventListener("change", (e) => {
      state.bg.id = e.target.value;
      sync();
      draw();
    });
    $("#bg-color").value = state.bg.color;
    $("#bg-color").addEventListener("input", (e) => {
      state.bg.color = e.target.value;
      draw();
    });
    sync();
  }

  /* ---------- 自由畫筆 ---------- */
  const ink = $("#ink"),
    ictx = ink.getContext("2d");
  const strokes = [];
  let current = null;
  function redrawInk() {
    ictx.clearRect(0, 0, ink.width, ink.height);
    for (const s of strokes) {
      ictx.strokeStyle = s.color;
      ictx.lineWidth = s.size;
      ictx.lineCap = "round";
      ictx.lineJoin = "round";
      ictx.beginPath();
      s.pts.forEach((p, i) =>
        i ? ictx.lineTo(p[0], p[1]) : ictx.moveTo(p[0], p[1]),
      );
      if (s.pts.length === 1) ictx.lineTo(s.pts[0][0] + 0.1, s.pts[0][1]);
      ictx.stroke();
    }
  }
  function pointerPos(e) {
    const r = ink.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * ink.width) / r.width,
      ((e.clientY - r.top) * ink.height) / r.height,
    ];
  }
  ink.addEventListener("pointerdown", (e) => {
    if (!$("#brush-on").checked || state.boxMode !== "editor") return;
    ink.setPointerCapture(e.pointerId);
    current = {
      color: $("#brush-color").value,
      size: +$("#brush-size").value,
      pts: [pointerPos(e)],
    };
    strokes.push(current);
    redrawInk();
  });
  ink.addEventListener("pointermove", (e) => {
    if (current) {
      current.pts.push(pointerPos(e));
      redrawInk();
    }
  });
  ["pointerup", "pointercancel"].forEach((t) =>
    ink.addEventListener(t, () => {
      current = null;
    }),
  );
  $("#brush-on").addEventListener("change", (e) => {
    $(".stage").classList.toggle("drawing", e.target.checked);
  });
  $("#brush-undo").addEventListener("click", () => {
    strokes.pop();
    redrawInk();
  });
  $("#brush-clear").addEventListener("click", () => {
    strokes.length = 0;
    redrawInk();
  });
  $("#brush-size").addEventListener("input", (e) => {
    $("#brush-size-out").textContent = e.target.value;
  });

  /* ---------- 基本資料 ---------- */
  document.querySelectorAll('input[name="town"]').forEach((el) =>
    el.addEventListener("change", (e) => {
      state.town = e.target.value;
      draw();
    }),
  );
  $("#gift-num").addEventListener("input", (e) => {
    e.target.value = e.target.value.replace(/\D/g, "").slice(0, C.idDigits);
    state.num = e.target.value;
    setError("#num-error");
    $("#stamp").textContent = idText();
  });
  $("#char-name").addEventListener("input", () => setError("#name-error"));

  /* ---------- 禮物盒：編輯器／上傳 ---------- */
  document.querySelectorAll('input[name="box-mode"]').forEach((el) =>
    el.addEventListener("change", (e) => {
      state.boxMode = e.target.value;
      const up = state.boxMode === "upload";
      $("#editor-panel").hidden = up;
      $("#upload-panel").hidden = !up;
      $(".stage").classList.toggle("upload-mode", up);
      if (up) {
        $("#brush-on").checked = false;
        $(".stage").classList.remove("drawing");
      }
      setError("#box-error");
      draw();
    }),
  );
  document.querySelectorAll('input[name="type"]').forEach((el) =>
    el.addEventListener("change", (e) => {
      state.type = e.target.value;
      buildParts();
      syncDecoColor();
      draw();
    }),
  );

  $("#box-file").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    setError("#box-error");
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) {
      setError("#box-error", "請選擇 PNG、JPG 或 WebP 圖片。");
      e.target.value = "";
      return;
    }
    if (f.size > L.boxFileMB * 1024 * 1024) {
      setError("#box-error", `檔案超過 ${L.boxFileMB}MB，請先縮小再上傳。`);
      e.target.value = "";
      return;
    }
    try {
      state.uploadImg = await loadImage(await blobToDataUrl(f));
      const w = state.uploadImg.naturalWidth,
        h = state.uploadImg.naturalHeight;
      $("#box-file-name").textContent =
        `${f.name}（${w}×${h}${w === 800 && h === 800 ? "" : "，會自動縮放成 800×800"}）`;
      draw();
    } catch {
      setError("#box-error", "這張圖片讀不出來，請換一張試試。");
    }
  });

  /* ---------- 禮物 ---------- */
  $("#gift-text").addEventListener("input", (e) => {
    $("#gift-count").textContent = e.target.value.length;
    setError("#gift-error");
  });

  // 長邊超過上限就縮小；有透明的地方才存 PNG，其他一律轉成 JPG，檔案小很多
  async function shrinkGiftImage(file) {
    const im = await loadImage(await blobToDataUrl(file));
    const max = L.giftLongEdge;
    const scale = Math.min(
      1,
      max / Math.max(im.naturalWidth, im.naturalHeight),
    );
    const w = Math.round(im.naturalWidth * scale),
      h = Math.round(im.naturalHeight * scale);
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext("2d");
    ctx.drawImage(im, 0, 0, w, h);
    if (/png|gif|webp/.test(file.type) && hasTransparency(ctx, w, h))
      return cv.toDataURL("image/png");
    // JPG 沒有透明，先鋪白底再畫一次
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    return cv.toDataURL("image/jpeg", 0.88);
  }
  function hasTransparency(ctx, w, h) {
    const d = ctx.getImageData(0, 0, w, h).data;
    for (let i = 3; i < d.length; i += 16) if (d[i] < 250) return true; // 每 4 個像素抽查一次
    return false;
  }
  $("#gift-file").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    setError("#gift-error");
    if (!f) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) {
      setError("#gift-error", "請選擇 PNG、JPG、WebP 或 GIF 圖片。");
      e.target.value = "";
      return;
    }
    if (f.size > L.giftFileMB * 1024 * 1024) {
      setError("#gift-error", `檔案超過 ${L.giftFileMB}MB，請先縮小再上傳。`);
      e.target.value = "";
      return;
    }
    try {
      state.giftImage = await shrinkGiftImage(f);
      syncGiftPreview();
    } catch {
      setError("#gift-error", "這張圖片讀不出來，請換一張試試。");
    }
    e.target.value = "";
  });
  $("#gift-remove").addEventListener("click", () => {
    state.giftImage = null;
    syncGiftPreview();
  });

  // 沒有上傳圖片時顯示預設圖
  function syncGiftPreview() {
    const has = !!state.giftImage;
    $("#gift-preview").src = has ? state.giftImage : C.defaultGiftImage;
    $("#gift-preview").classList.toggle("is-default", !has);
    $("#gift-empty").hidden = has;
    $("#gift-remove").hidden = !has;
  }

  /* ---------- 卡片（署名＝角色名稱） ---------- */
  function signText() {
    const n = $("#char-name").value.trim();
    return n ? `—— ${n}` : "—— 角色名稱";
  }
  function syncCard() {
    const t = $("#card-text").value;
    $("#card-count").textContent = t.length;
    $("#card-preview-text").textContent = t || "卡片預覽";
    $("#card-preview-sign").textContent = signText();
    $("#card-preview").classList.toggle("is-empty", !t);
  }
  $("#card-text").addEventListener("input", syncCard);
  $("#char-name").addEventListener("input", syncCard);

  $("#resubmit-code").addEventListener("input", (e) => {
    e.target.value = e.target.value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 5);
  });

  /* ---------- 輸出禮物盒 PNG ---------- */
  function stampCanvas(ctx, size) {
    const text = idText(),
      fs = size * 0.034;
    ctx.font = `500 ${fs}px "LXGW WenKai TC", "Noto Sans TC", sans-serif`;
    const tw = ctx.measureText(text).width,
      pad = fs * 0.55,
      h = fs * 1.7,
      w = tw + pad * 2;
    const x = size - w - size * 0.025,
      y = size - h - size * 0.025;
    ctx.fillStyle = "rgba(255,255,255,.88)";
    ctx.strokeStyle = "#2b2b2a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#2b2b2a";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + pad, y + h / 2 + 1);
  }
  // withStamp：要不要把編號印在圖上。送到後台的不印（領取頁另外顯示編號標籤，爆開時才不會跟著炸掉）
  async function exportBox(withStamp = true) {
    const size = C.exportSize;
    const cv = document.createElement("canvas");
    cv.width = cv.height = size;
    const ctx = cv.getContext("2d");
    if (state.boxMode === "editor") {
      const svg = GiftArt.render(state, assets);
      const url = URL.createObjectURL(
        new Blob([svg], { type: "image/svg+xml" }),
      );
      const img = await loadImage(url);
      ctx.drawImage(img, 0, 0, size, size);
      URL.revokeObjectURL(url);
      ctx.drawImage(ink, 0, 0, size, size);
    } else {
      const im = state.uploadImg;
      const s = Math.min(size / im.naturalWidth, size / im.naturalHeight);
      const w = im.naturalWidth * s,
        h = im.naturalHeight * s;
      ctx.drawImage(im, (size - w) / 2, (size - h) / 2, w, h);
    }
    if (withStamp) {
      await document.fonts.ready;
      stampCanvas(ctx, size);
    }
    return cv.toDataURL("image/png");
  }
  window.__exportBox = exportBox; // 測試用

  /* ---------- 噗浪帳號：貼網址或加 @ 都可以，只留下帳號 ---------- */
  function plurkId() {
    return $("#plurk")
      .value.trim()
      .replace(/^https?:\/\/(www\.)?plurk\.com\//i, "")
      .replace(/^@/, "")
      .replace(/[\/?#].*$/, "");
  }
  $("#plurk").addEventListener("input", () => setError("#plurk-error"));

  /* ---------- 送出前檢查 ---------- */
  function validate() {
    let first = null;
    const bad = (sel, focusSel, msg) => {
      setError(sel, msg);
      if (!first) first = focusSel;
    };
    [
      "#num-error",
      "#name-error",
      "#plurk-error",
      "#box-error",
      "#gift-error",
    ].forEach((s) => setError(s));
    if (!state.num) bad("#num-error", "#gift-num", "請填寫編號。");
    const name = $("#char-name").value.trim();
    if (!name) bad("#name-error", "#char-name", "請填寫角色名稱。");
    if (!plurkId())
      bad(
        "#plurk-error",
        "#plurk",
        "請填寫活動用的噗浪帳號，有問題時主辦才聯絡得到你。",
      );
    if (state.boxMode === "upload" && !state.uploadImg)
      bad("#box-error", "#box-file", "請上傳禮物盒圖片，或改用編輯器包裝。");
    if (!$("#gift-text").value.trim() && !state.giftImage)
      bad("#gift-error", "#gift-text", "禮物至少要有文字描述或圖片其中一種。");
    if (first) {
      $(first).focus();
      return false;
    }
    return true;
  }

  /* ---------- 送出 ---------- */
  async function send(payload) {
    if (!C.endpoint) {
      // 示範模式：假裝送出成功
      await new Promise((r) => setTimeout(r, 600));
      const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
      const code =
        payload.code ||
        Array.from(
          { length: 5 },
          () => chars[Math.floor(Math.random() * chars.length)],
        ).join("");
      return {
        ok: true,
        id: idText(),
        code,
        resubmitted: !!payload.code,
        demo: true,
      };
    }
    // 用 text/plain 送出，避免瀏覽器的跨網域預檢（Apps Script 不支援）
    const res = await fetch(C.endpoint, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return res.json();
  }

  const form = $("#gift-form");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validate()) {
      $("#submit-msg").textContent = "有欄位需要補上，請看紅字提示。";
      return;
    }
    const btn = $("#btn-submit");
    btn.disabled = true;
    btn.textContent = "送出中…";
    $("#submit-msg").textContent = "";
    try {
      const boxImage = await exportBox(false);
      const payload = {
        town: state.town,
        num: state.num,
        name: $("#char-name").value.trim(),
        plurk: plurkId(),
        boxMode: state.boxMode,
        boxImage,
        giftText: $("#gift-text").value.trim(),
        giftImage: state.giftImage,
        card: $("#card-text").value.trim(),
        code: $("#resubmit-code").value.trim(),
      };
      const r = await send(payload);
      if (!r || !r.ok) {
        $("#submit-msg").textContent =
          (r && r.error) || "送出失敗，請稍後再試。";
        return;
      }
      showSummary(r, payload);
    } catch {
      $("#submit-msg").textContent =
        "連不上收件後台，請檢查網路後再試一次。一直失敗的話，請私訊主辦。";
    } finally {
      btn.disabled = false;
      btn.textContent = "送出禮物";
    }
  });

  /* ---------- 總表 ---------- */
  function showSummary(r, p) {
    $("#summary-title").textContent = r.demo
      ? "示範模式：資料沒有真的送出"
      : r.resubmitted
        ? "重新繳交完成"
        : "禮物送出了";
    $("#sum-code").textContent = r.code;
    $("#sum-id").textContent = r.id;
    $("#sum-name").textContent = p.name;
    $("#sum-plurk").textContent = p.plurk;
    $("#sum-box").src = p.boxImage;
    $("#sum-tag").textContent = r.id;
    const gi = $("#sum-gift-img");
    gi.src = p.giftImage || C.defaultGiftImage;
    gi.classList.toggle("is-default", !p.giftImage);
    $("#sum-gift-default").hidden = !!p.giftImage;
    $("#sum-gift-text").textContent = p.giftText;
    $("#sum-gift-text").hidden = !p.giftText;
    $("#sum-card-text").textContent = p.card;
    $("#sum-card-sign").textContent = `—— ${p.name}`;
    $("#sum-card").hidden = !p.card;
    $("#sum-no-card").hidden = !!p.card;
    $("#resubmit-code").value = r.code;
    form.hidden = true;
    $("#summary").hidden = false;
    $("#summary").focus();
    $("#maker").scrollIntoView({ block: "start" });
  }
  $("#btn-edit").addEventListener("click", () => {
    $("#summary").hidden = true;
    form.hidden = false;
    $("#submit-msg").textContent =
      "已經幫你填好驗證碼，修改後再按一次送出就會覆蓋前一次的內容。";
    $("#maker").scrollIntoView({ block: "start" });
  });

  /* ---------- 啟動 ---------- */
  $("#demo-note").hidden = !!C.endpoint;
  syncCard();
  syncGiftPreview();
  // 先用純色把禮物盒畫出來，素材載好再補上包裝紙和蝴蝶結
  buildParts();
  buildDeco();
  draw();
  document.body.classList.add("ready");
  loadAssets()
    .then(() => {
      draw();
      if (C.papers.length && !Object.keys(assets.papers).length)
        $("#load-error").hidden = false;
    })
    .catch(() => {
      $("#load-error").hidden = false;
    });
})();
