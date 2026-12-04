# AADII-ExchangeGifts

夜行樂園聖誕交換禮物活動頁（雛形）。

## 檔案結構

```
AADII-ExchangeGifts/
├─ index.html        活動說明頁：標題、說明、注意事項、參加方式、「開始包裝禮物」按鈕、領取入口
├─ make.html         包裝頁：繳交表單（基本資料、禮物盒、禮物、卡片、送出）和送出後的總表
├─ draw.html         領取頁：輸入編號＋驗證碼 → 開禮物盒動畫 → 禮物、卡片、收禮紀念圖
├─ css/style.css     版面與配色
├─ js/config.js      ★ 素材清單、後台網址、字數限制、領取頁是否開放：平常主要改這支
├─ js/giftArt.js     禮物盒／提袋繪圖引擎
├─ js/maker.js       製作頁：表單、製作器、畫筆、送出與總表
├─ js/index.js       說明頁：領取入口是否開放
├─ js/draw.js        領取頁：向後台領取、開盒動畫
├─ js/keepsake.js    收禮紀念圖（樂園票券、聖誕燈串、拍立得三種邊框，1080×1350）
├─ js/scene.js       背景動畫：聖誕燈串、摩天輪
├─ apps-script/      ★ 收件後台：Code.gs 和設定說明
└─ assets/
   ├─ papers/        包裝紙（固定圖案）
   ├─ decos/bow/     禮物盒的蝴蝶結：線稿拆成亮面、中間調、暗面、線條四層（會依緞帶顏色上色）
   ├─ decos/         其他可選裝飾（目前沒有）
   ├─ demo/          示範模式用的禮物盒
   ├─ scene/         背景動畫：摩天輪支架（base.png）；摩天輪本體畫在 HTML 的 SVG 裡、雪橇（sleigh.png）
   └─ bg/            背景
```

文字內容（說明、注意事項、日期）直接改 `index.html` 和 `make.html`，搜尋「【待填」就能找到所有要補的地方。

## 本機預覽

素材是用 `fetch` 讀進來的，直接雙擊 `index.html` 會讀不到素材，請開一個本機伺服器：

```
cd AADII-ExchangeGifts
python -m http.server 8000
```

然後用瀏覽器打開 http://localhost:8000 。（VS Code 的 Live Server 外掛也可以。）

## 新增素材

**包裝紙**：放一張可以無縫拼接的方形圖（SVG 或 PNG）到 `assets/papers/`，再到 `js/config.js` 的 `papers` 加一筆：

- `tile`：圖案在 400×400 畫面上重複一次的大小，數字越小圖案越密
- `base`：這張包裝紙的代表色，提袋的反折布邊和袋內顏色會用它計算
- `desc`：選到這張包裝紙時顯示的說明

## 上線（GitHub Pages）

1. 在 GitHub 建一個名為 `AADII-ExchangeGifts` 的 repository，把整個資料夾的內容推上去。
2. 到 Settings → Pages，Source 選 `main` 分支的根目錄。
3. 網址會是 `https://你的帳號.github.io/AADII-ExchangeGifts/`。

## 背景動畫

摩天輪固定在畫面左下角，雪橇只在開場標題區飛過，兩者都是一格一格跳動的。速度、透明度在 `css/style.css` 的「背景動畫」段落調整：

- 摩天輪：轉速、每格角度、車廂晃動幅度在 `js/scene.js` 最上面調整；`.wheel-wrap` 的 `opacity` 是透明度
- 雪橇：`.sleigh` 的 `28s steps(56)` 是飛一趟（含停頓）的時間和格數；`.sleigh img` 的 `1.6s` 是擺動一輪的時間

- 聖誕燈：顏色在 `css/style.css` 的 `--xmas-red`、`--xmas-green`、`--xmas-white`；閃爍速度是 `.bulb` 的 `1.8s`；燈串的段寬、下垂深度、每段燈泡數在 `js/scene.js` 上方

系統設定「減少動態效果」的使用者，動畫會自動停止。

## 收件後台

照 `apps-script/設定說明.md` 部署好 Apps Script 後，把網址貼進 `js/config.js` 的 `endpoint`。

`endpoint` 留空時是**示範模式**：頁面上會顯示提示，可以完整走一遍送出流程看總表，但資料不會送出、驗證碼也是假的。

字數上限在 `js/config.js` 的 `limits` 和 `apps-script/Code.gs` 的 `CONFIG` 各有一份，要改的話兩邊都要改。

## 領取禮物

收件截止、審稿完之後，照 `apps-script/設定說明.md` 的「配對與領取」產生配對，再把 `js/config.js` 的 `drawOpen` 改成 `true`。

`endpoint` 留空時，領取頁也是示範模式：輸入任何編號和 5 碼驗證碼，都會打開一份示範禮物，可以先看開盒動畫和紀念圖。

## 尚未完成

- 包裝紙、背景都是示意素材。
