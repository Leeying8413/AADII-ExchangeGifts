/* =========================================================
   活動設定：素材清單、後台網址、字數限制、領取頁是否開放
   新增素材時，把檔案放進 assets/ 對應資料夾，再在這裡加一筆。
   ========================================================= */
window.GIFT_CONFIG = {
  // 輸出圖片尺寸（正方形，單位 px）
  exportSize: 800,

  // 編號：位數（不足會自動補 0，例如 3 → 003）
  idDigits: 3,
  towns: ["I", "D", "S"],

  // 包裝紙：固定圖案，玩家不能調色
  //  tile：圖案在 400×400 畫面上重複的大小（數字越小圖案越密）
  //  base：這張包裝紙的「代表色」，提袋的反折布邊和袋內顏色會用它來算
  //  desc：選到這張包裝紙時顯示的說明（可以寫素材來源、設計者等）
  papers: [
    {
      id: "Snow",
      name: "雪天",
      src: "assets/papers/Snow.png",
      tile: 100,
      base: "#3897c4",
      desc: "冷得要死，想都別想。",
    },
    {
      id: "mistletoe",
      name: "槲寄生",
      src: "assets/papers/mistletoe.png",
      tile: 100,
      base: "#093510",
      desc: "你說什麼叫做我要親吻這顆果子？",
    },
    {
      id: "reindeer",
      name: "馴鹿",
      src: "assets/papers/reindeer.png",
      tile: 180,
      base: "#911313",
      desc: "你剛剛叫誰麋鹿啊？蛤？",
    },
    {
      id: "pattern",
      name: "典雅花紋",
      src: "assets/papers/pattern.png",
      tile: 150,
      base: "#663207",
      desc: "經典永不過時，給喜歡外婆家壁紙的你。",
    },
    {
      id: "news",
      name: "舊報紙",
      src: "assets/papers/news.png",
      tile: 400,
      base: "#dddbd3",
      desc: "垃圾桶上撿的舊報紙，有總比沒有好，對吧？",
    },
  ],

  // 裝飾：疊在盒子／提袋上面的圖
  //  recolor: true 代表 SVG 裡的 RIBBONCOLOR／RIBBONDARK 會換成玩家選的顏色
  //  box／bag：在 400×400 畫面上的位置（x, y 是左上角，w 是寬度）
  //  只有「不加裝飾」一個選項時，頁面上的裝飾欄會自動隱藏
  //  （禮物盒的蝴蝶結是直接畫在 js/giftArt.js 的 drawBow 裡，在面板的「緞帶」勾選開關）
  //  範例：{ id: "star", name: "星星", src: "assets/decos/star.png", box: { x: 170, y: 60, w: 60 }, bag: { x: 160, y: 200, w: 60 } }
  decorations: [{ id: "none", name: "不加裝飾" }],

  // 禮物盒的蝴蝶結（線稿拆成亮面、中間調、暗面、線條四層，會依緞帶顏色上色）
  //  box：在 400×400 畫面上的位置（x, y 是左上角，w 是寬度，高度依圖片比例自動計算）
  //  圖上蝴蝶結的結大約在圖寬的 58.6%、圖高的 23.1% 處，目前在盒蓋頂端前緣 (200, 128) 往左上各移 10 的位置
  bow: {
    light: "assets/decos/bow/light.png",
    mid: "assets/decos/bow/mid.png",
    dark: "assets/decos/bow/dark.png",
    line: "assets/decos/bow/line.png",
    box: { x: 45, y: 50, w: 260 },
  },

  // 背景
  backgrounds: [
    { id: "none", name: "透明" },
    { id: "color", name: "單色" },
    { id: "night", name: "星空", src: "assets/bg/night.svg" },
    { id: "lights", name: "燈串", src: "assets/bg/lights.svg" },
  ],

  // 禮物沒有附圖時顯示的預設圖（建議 1200×900 PNG，可透明背景，1MB 以內）
  defaultGiftImage: "assets/gift-default.png",

  // 收件後台（Apps Script 網頁應用程式）的網址，結尾是 /exec
  // 留空 = 示範模式：可以走完流程，但資料不會真的送出
  endpoint:
    "https://script.google.com/macros/s/AKfycbwVCgdwgUDP7_w_WmKvDIljaQk8fH1KjiZNq3czW_Khb8NSwq8Ma1N2Y5aopYbiRgubfw/exec",

  // 字數與檔案限制（後台也會再檢查一次，兩邊數字要一致）
  limits: {
    nameMax: 30,
    giftTextMax: 300,
    cardMax: 50,
    boxFileMB: 2, // 自己上傳的禮物盒，原始檔上限
    giftFileMB: 5, // 禮物圖片，原始檔上限
    giftLongEdge: 1200, // 禮物圖片長邊超過這個像素會自動縮小
  },

  // 說明頁的「領取禮物入口」是否亮起（實際能不能領，由後台的 CLAIM_START／CLAIM_END 決定）
  drawOpen: true,
  claimStart: "2026-12-25T00:00:00+08:00", // 領取頁的「還沒開放」提示只在這個時間前出現
};
