/* =========================================================
   領取禮物
   輸入編號＋驗證碼 → 看到禮物盒 → 點一下：膨脹、爆開、白光 → 禮物內容和卡片
   ========================================================= */
(function () {
  const C = window.GIFT_CONFIG;
  const $ = (s) => document.querySelector(s);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let gift = null; // 後台回傳的禮物資料

  $("#demo-note").hidden = !!C.endpoint;

  /* ---------- 輸入 ---------- */
  $("#claim-num").addEventListener("input", (e) => {
    e.target.value = e.target.value.replace(/\D/g, "").slice(0, C.idDigits);
  });
  $("#claim-code").addEventListener("input", (e) => {
    e.target.value = e.target.value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 5);
  });

  async function fetchGift(town, num, code) {
    if (!C.endpoint) {
      // 示範模式
      await new Promise((r) => setTimeout(r, 500));
      return {
        ok: true,
        demo: true,
        me: {
          id: `${town}-${num.padStart(C.idDigits, "0")}`,
          name: "你的角色",
        },
        giver: { id: "I-003", name: "十九先生" },
        boxImage: "assets/demo/box.png",
        giftImage: null,
        giftText:
          "一個會在半夜自己哼歌的音樂盒，發條鑰匙不見了。打開蓋子的時候，好像聞得到很久以前的雪。",
        card: "聖誕快樂。願你今晚的夢裡有旋轉木馬。",
      };
    }
    const res = await fetch(C.endpoint, {
      method: "POST",
      body: JSON.stringify({ action: "claim", town, num, code }),
    });
    return res.json();
  }

  $("#claim-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const town = document.querySelector('input[name="town"]:checked').value;
    const num = $("#claim-num").value,
      code = $("#claim-code").value;
    const msg = $("#claim-msg");
    if (!num) {
      msg.textContent = "請填寫編號。";
      $("#claim-num").focus();
      return;
    }
    if (code.length !== 5) {
      msg.textContent = "驗證碼是 5 碼英文數字。";
      $("#claim-code").focus();
      return;
    }
    msg.textContent = "";
    const btn = $("#btn-claim");
    btn.disabled = true;
    btn.textContent = "尋找你的禮物…";
    try {
      const r = await fetchGift(town, num, code);
      if (!r || !r.ok) {
        msg.textContent = (r && r.error) || "打不開，請稍後再試。";
        return;
      }
      gift = r;
      showBox();
    } catch {
      msg.textContent = "連不上後台，請檢查網路後再試一次。";
    } finally {
      btn.disabled = false;
      btn.textContent = "打開禮物";
    }
  });

  /* ---------- 禮物盒 ---------- */
  function showBox() {
    $("#box-img").src = gift.boxImage;
    $("#box-tag").textContent = gift.giver.id;
    $("#claim").hidden = true;
    $("#result").hidden = true;
    const box = $("#gift-box");
    box.className = "gift-box";
    box.disabled = false;
    $("#unbox").hidden = false;
    $("#unbox").scrollIntoView({ block: "center" });
    box.focus({ preventScroll: true });
  }

  // 爆開時噴出的小碎片（紅、綠、白、螢光綠）
  function burstSparks() {
    const box = $("#sparks");
    box.innerHTML = "";
    const colors = ["#ff5151", "#3fd46a", "#fff6dc", "#bcff3f"];
    for (let i = 0; i < 42; i++) {
      const s = document.createElement("span");
      const a = Math.random() * Math.PI * 2,
        d = 140 + Math.random() * 260;
      s.style.setProperty("--dx", `${Math.cos(a) * d}px`);
      s.style.setProperty("--dy", `${Math.sin(a) * d}px`);
      s.style.setProperty("--rot", `${Math.random() * 720 - 360}deg`);
      s.style.background = colors[i % colors.length];
      s.style.animationDelay = `${Math.random() * 0.08}s`;
      box.appendChild(s);
    }
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  $("#gift-box").addEventListener("click", async () => {
    const box = $("#gift-box");
    if (box.disabled) return;
    box.disabled = true;
    if (!reduced) {
      document.body.classList.add("unboxing"); // 背景摩天輪先暗下去
      box.classList.add("inflate"); // 膨脹、抖動
      await wait(2400);
      box.classList.add("burst"); // 爆開
      burstSparks();
      $("#flash").classList.add("on"); // 白光
      await wait(650);
    }
    showResult();
    if (!reduced) {
      await wait(250);
      $("#flash").classList.remove("on"); // 白光慢慢退掉
      document.body.classList.remove("unboxing");
    }
  });

  /* ---------- 禮物內容 ---------- */
  function showResult() {
    $("#unbox").hidden = true;
    $("#result-from").textContent =
      `來自 ${gift.giver.id} ${gift.giver.name} 的禮物`;
    $("#gift-img").src = gift.giftImage || C.defaultGiftImage;
    $("#gift-text").textContent = gift.giftText;
    $("#gift-text").hidden = !gift.giftText;
    $("#card-text").textContent = gift.card;
    $("#card-sign").textContent = `—— ${gift.giver.name}`;
    $("#card-box").hidden = !gift.card;
    $("#no-card").hidden = !!gift.card;
    $("#result").hidden = false;
    $("#result").scrollIntoView({ block: "start" });
    $("#result").focus({ preventScroll: true });
    renderKeepsake();
  }

  /* ---------- 紀念圖 ---------- */
  let keepsakeUrl = "";
  async function renderKeepsake() {
    const frame = document.querySelector('input[name="frame"]:checked').value;
    const canvas = await Keepsake.render(frame, {
      me: gift.me,
      giver: gift.giver,
      giftImage: gift.giftImage || C.defaultGiftImage,
      giftText: gift.giftText,
      card: gift.card,
    });
    keepsakeUrl = canvas.toDataURL("image/png");
    $("#keepsake-preview").src = keepsakeUrl;
  }
  $("#frames").addEventListener("change", renderKeepsake);
  $("#btn-save").addEventListener("click", () => {
    if (!keepsakeUrl) return;
    const a = document.createElement("a");
    a.href = keepsakeUrl;
    a.download = `夜行樂園_收到的禮物_${gift.me.id}.png`;
    a.click();
  });
  $("#btn-replay").addEventListener("click", showBox);

  window.__keepsake = () => keepsakeUrl; // 測試用
})();
/* 0 點前顯示「還沒開放」的提示，時間到自動藏起來 */
(function () {
  const el = document.getElementById("early-note");
  const start = Date.parse((window.GIFT_CONFIG || {}).claimStart || "");
  if (!el || isNaN(start)) return;
  const tick = () => {
    el.hidden = Date.now() >= start;
    if (!el.hidden) setTimeout(tick, 30000); // 每 30 秒檢查一次，頁面開著跨過 0 點也會消失
  };
  tick();
})();
