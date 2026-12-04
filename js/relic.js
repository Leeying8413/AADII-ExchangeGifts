/* 內文裡的「禮物」彩蛋
   - 自動把內文裡的「禮物」包起來，滑鼠移上去會變成紅色的「遺物」
   - 每隔一段時間，畫面上看得到的其中一個會偷偷閃一下
   - 不想被換掉的地方，在那個元素（或它的外層）加上 data-no-relic
   - 只處理網頁載入時就寫在 HTML 裡的字；之後由程式填進去的字不會被包 */
(function () {
  "use strict";

  // 間隔：最短、最長（毫秒）。想要更少見就把數字調大
  var MIN_GAP = 7000;
  var MAX_GAP = 16000;

  // 按鈕、選項這類操作用的字不換，只換說明文字
  var SKIP = "script, style, textarea, input, select, option, title, h1, button, .seg, .btn-main, .file-btn, legend, .relic, .relic-sm, [data-no-relic], svg";
  var WORD = "禮物";

  function wrapAll(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (n.nodeValue.indexOf(WORD) === -1) return NodeFilter.FILTER_REJECT;
        var el = n.parentElement;
        if (!el || el.closest(SKIP)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);

    nodes.forEach(function (node) {
      var parts = node.nodeValue.split(WORD);
      var frag = document.createDocumentFragment();
      parts.forEach(function (text, i) {
        if (text) frag.appendChild(document.createTextNode(text));
        if (i < parts.length - 1) {
          var outer = document.createElement("span");
          outer.className = "relic-sm";
          var a = document.createElement("span");
          a.className = "rs-a";
          a.textContent = WORD;
          var b = document.createElement("span");
          b.className = "rs-b";
          b.textContent = "遺物";
          b.setAttribute("aria-hidden", "true");
          outer.appendChild(a);
          outer.appendChild(b);
          frag.appendChild(outer);
        }
      });
      node.parentNode.replaceChild(frag, node);
    });
  }

  function visible(el) {
    if (!el.offsetParent) return false; // 被藏起來的區塊
    var r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  }

  function flickOne() {
    var all = Array.prototype.filter.call(document.querySelectorAll(".relic-sm"), visible);
    if (all.length) {
      var el = all[Math.floor(Math.random() * all.length)];
      el.classList.remove("flick");
      void el.offsetWidth; // 重新觸發動畫
      el.classList.add("flick");
      setTimeout(function () { el.classList.remove("flick"); }, 1000);
    }
    schedule();
  }

  function schedule() {
    setTimeout(flickOne, MIN_GAP + Math.random() * (MAX_GAP - MIN_GAP));
  }

  wrapAll(document.body);

  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!still) schedule();
})();
