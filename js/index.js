/* =========================================================
   活動說明頁：依設定切換「領取禮物」入口
   ========================================================= */
(function () {
  const C = window.GIFT_CONFIG;
  const link = document.querySelector("#draw-link");
  if (!link) return;
  if (C.drawOpen) {
    link.removeAttribute("aria-disabled");
    document.querySelector("#draw-status").textContent = "已開放";
  } else {
    link.addEventListener("click", e => e.preventDefault());
  }
})();
