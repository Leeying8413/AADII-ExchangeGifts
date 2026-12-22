/* =========================================================
   夜行樂園聖誕交換禮物：收件後台
   放在「繳交紀錄」試算表的 Apps Script 裡（擴充功能 → Apps Script）
   設定步驟見同資料夾的「設定說明.md」
   ========================================================= */

const CONFIG = {
  SHEET_NAME: "繳交紀錄",
  FOLDER_NAME: "AADII-ExchangeGifts 收件", // 圖片存放的雲端硬碟資料夾（第一次收件時自動建立）
  DEADLINE: "2026-12-23T23:59:59+08:00", // 收件截止，例如 '2026-12-23T23:59:59+08:00'；留空 = 不限制
  TOWNS: ["I", "D", "S"],
  ID_DIGITS: 3,
  NAME_MAX: 30,
  GIFT_TEXT_MAX: 300,
  CARD_MAX: 50,
  MAX_IMAGE_MB: 4, // 單張圖片（處理後）上限
  CODE_LEN: 5,
  CODE_CHARS: "ABCDEFGHJKMNPQRSTUVWXYZ23456789", // 排除 0 O 1 I L，避免看錯
  PAIR_SHEET: "配對",
  CLAIM_START: "2026-12-25T00:00:00+08:00", // 開放領取，例如 '2026-12-25T00:00:00+08:00'；留空 = 配對完就能領
  CLAIM_END: "2027-01-31T23:59:59+08:00", // 領取截止；留空 = 不限制
};

const HEADERS = [
  "編號",
  "鎮別",
  "角色名稱",
  "噗浪帳號",
  "驗證碼",
  "禮物盒來源",
  "禮物盒圖片",
  "禮物圖片",
  "禮物文字",
  "卡片",
  "送出次數",
  "首次送出",
  "最後更新",
  "審核狀態",
  "備註",
];
const COL = Object.fromEntries(HEADERS.map((h, i) => [h, i])); // 欄位名稱 → 索引

/* ---------- 網頁送出 ---------- */
function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply({ ok: false, error: "資料格式錯誤，請重新整理頁面後再試。" });
  }
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return reply({
      ok: false,
      error: "目前送出的人比較多，請稍等一下再試一次。",
    });
  }
  try {
    return reply(
      data.action === "claim" ? handleClaim(data) : handleSubmit(data),
    );
  } catch (err) {
    console.error(err);
    return reply({
      ok: false,
      error: err.userMessage || "後台發生錯誤，請稍後再試，或私訊主辦。",
    });
  } finally {
    lock.releaseLock();
  }
}

/* ---------- 開網址測試用：確認後台有在運作 ---------- */
function doGet() {
  return reply({
    ok: true,
    open: !isClosed(),
    claimOpen: claimState() === "open",
    message: "收件後台運作中",
  });
}

function handleSubmit(d) {
  if (isClosed()) fail("收件已經截止。");

  // 基本資料
  const town = String(d.town || "").toUpperCase();
  if (CONFIG.TOWNS.indexOf(town) < 0) fail("鎮別不正確。");
  const num = String(d.num || "").replace(/\D/g, "");
  if (!num || num.length > CONFIG.ID_DIGITS) fail("編號不正確。");
  const id = town + "-" + num.padStart(CONFIG.ID_DIGITS, "0");

  const name = String(d.name || "").trim();
  if (!name) fail("請填寫角色名稱。");
  if (name.length > CONFIG.NAME_MAX)
    fail("角色名稱太長了（上限 " + CONFIG.NAME_MAX + " 字）。");
  const plurk = String(d.plurk || "").trim();
  if (!plurk) fail("請填寫活動用的噗浪帳號。");
  if (plurk.length > 60) fail("噗浪帳號太長了。");

  // 禮物與卡片
  const giftText = String(d.giftText || "").trim();
  if (giftText.length > CONFIG.GIFT_TEXT_MAX)
    fail("禮物文字超過 " + CONFIG.GIFT_TEXT_MAX + " 字。");
  const card = String(d.card || "").trim();
  if (card.length > CONFIG.CARD_MAX)
    fail("卡片超過 " + CONFIG.CARD_MAX + " 字。");

  const boxImg = parseImage(d.boxImage, "禮物盒圖片");
  if (!boxImg) fail("缺少禮物盒圖片。");
  const giftImg = parseImage(d.giftImage, "禮物圖片");
  if (!giftText && !giftImg) fail("禮物至少要有文字描述或圖片其中一種。");

  const boxMode = d.boxMode === "upload" ? "自行上傳" : "網頁編輯器";

  // 找有沒有交過
  const sheet = getSheet();
  const values = sheet.getDataRange().getValues();
  let rowIndex = -1;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][COL["編號"]]) === id) {
      rowIndex = i;
      break;
    }
  }

  const now = new Date();
  let code,
    old = null;
  if (rowIndex > 0) {
    old = values[rowIndex];
    const given = String(d.code || "")
      .trim()
      .toUpperCase();
    if (!given)
      fail("這個編號已經繳交過了。要重新繳交，請在最下面填寫原本的驗證碼。");
    if (given !== String(old[COL["驗證碼"]]).toUpperCase())
      fail("驗證碼不正確。忘記的話，請用角色的噗浪帳號私訊主辦。");
    code = String(old[COL["驗證碼"]]);
  } else {
    code = newCode(values);
  }

  // 存圖片（重交時先把舊檔案丟進垃圾桶）
  const folder = getFolder();
  if (old) {
    trashByUrl(old[COL["禮物盒圖片"]]);
    trashByUrl(old[COL["禮物圖片"]]);
  }
  const boxFile = saveImage(folder, boxImg, id + "_box");
  const giftFile = giftImg ? saveImage(folder, giftImg, id + "_gift") : null;

  const row = [];
  row[COL["編號"]] = text(id);
  row[COL["鎮別"]] = text(town);
  row[COL["角色名稱"]] = text(name);
  row[COL["噗浪帳號"]] = text(plurk);
  row[COL["驗證碼"]] = text(code);
  row[COL["禮物盒來源"]] = boxMode;
  row[COL["禮物盒圖片"]] = boxFile.getUrl();
  row[COL["禮物圖片"]] = giftFile ? giftFile.getUrl() : "";
  row[COL["禮物文字"]] = text(giftText);
  row[COL["卡片"]] = text(card);
  row[COL["送出次數"]] = old ? (Number(old[COL["送出次數"]]) || 1) + 1 : 1;
  row[COL["首次送出"]] = old ? old[COL["首次送出"]] : now;
  row[COL["最後更新"]] = now;
  row[COL["審核狀態"]] = "待審核";
  row[COL["備註"]] = old ? old[COL["備註"]] : "";

  if (rowIndex > 0) {
    sheet.getRange(rowIndex + 1, 1, 1, row.length).setValues([row]);
  } else {
    sheet.appendRow(row);
  }
  return { ok: true, id: id, code: code, resubmitted: rowIndex > 0 };
}

/* ---------- 工具 ---------- */
function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function fail(msg) {
  const e = new Error(msg);
  e.userMessage = msg;
  throw e;
}

function isClosed() {
  return !!CONFIG.DEADLINE && new Date() > new Date(CONFIG.DEADLINE);
}

// 字串前面加 ' 讓試算表一律當成文字，避免「2E345」被當成數字，或「=」開頭被當成公式
function text(s) {
  return s === "" ? "" : "'" + s;
}

function newCode(values) {
  const used = {};
  for (let i = 1; i < values.length; i++)
    used[String(values[i][COL["驗證碼"]]).toUpperCase()] = true;
  const chars = CONFIG.CODE_CHARS;
  for (let tries = 0; tries < 1000; tries++) {
    let c = "";
    for (let k = 0; k < CONFIG.CODE_LEN; k++)
      c += chars.charAt(Math.floor(Math.random() * chars.length));
    if (!used[c]) return c;
  }
  fail("暫時無法產生驗證碼，請再試一次。");
}

function parseImage(dataUrl, label) {
  if (!dataUrl) return null;
  const m = String(dataUrl).match(
    /^data:(image\/(png|jpeg|webp|gif));base64,(.+)$/,
  );
  if (!m) fail(label + "格式不支援。");
  const bytes = Utilities.base64Decode(m[3]);
  if (bytes.length > CONFIG.MAX_IMAGE_MB * 1024 * 1024)
    fail(label + "太大了（上限 " + CONFIG.MAX_IMAGE_MB + "MB）。");
  return { bytes: bytes, mime: m[1], ext: m[2] === "jpeg" ? "jpg" : m[2] };
}

function saveImage(folder, img, baseName) {
  const blob = Utilities.newBlob(img.bytes, img.mime, baseName + "." + img.ext);
  return folder.createFile(blob);
}

function trashByUrl(url) {
  const m = String(url || "").match(/[-\w]{25,}/);
  if (!m) return;
  try {
    DriveApp.getFileById(m[0]).setTrashed(true);
  } catch (err) {
    /* 檔案已不存在就略過 */
  }
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(CONFIG.SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
  }
  return sh;
}

function getFolder() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("FOLDER_ID");
  if (id) {
    try {
      return DriveApp.getFolderById(id);
    } catch (err) {
      /* 資料夾被刪掉了，重新建立 */
    }
  }
  const folder = DriveApp.createFolder(CONFIG.FOLDER_NAME);
  props.setProperty("FOLDER_ID", folder.getId());
  return folder;
}

/* =========================================================
   配對：收件截止、審稿完之後，從試算表上方的選單「交換禮物 → 產生配對」執行
   - 三鎮混在一起抽
   - 審核狀態是「退件」的不參加
   - 用「排成一圈、每個人送給下一個人」的方式，保證不會抽到自己
   ========================================================= */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("交換禮物")
    .addItem("產生配對", "makePairs")
    .addToUi();
}

function makePairs() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const existing = ss.getSheetByName(CONFIG.PAIR_SHEET);
  if (existing && existing.getLastRow() > 1) {
    ui.alert(
      "已經有配對了",
      "「" +
        CONFIG.PAIR_SHEET +
        "」工作表裡已經有資料。要重新配對，請先刪除整個「" +
        CONFIG.PAIR_SHEET +
        "」工作表再執行。",
      ui.ButtonSet.OK,
    );
    return;
  }
  const rows = getSheet()
    .getDataRange()
    .getValues()
    .slice(1)
    .filter((r) => r[COL["編號"]]);
  const people = rows.filter((r) => String(r[COL["審核狀態"]]) !== "退件");
  const pending = people.filter(
    (r) => String(r[COL["審核狀態"]]) !== "通過",
  ).length;
  if (people.length < 2) {
    ui.alert(
      "人數不足",
      "至少要有 2 份沒有被退件的禮物才能配對。",
      ui.ButtonSet.OK,
    );
    return;
  }
  let msg = "共 " + people.length + " 份禮物參加配對（退件的不算）。";
  if (pending)
    msg +=
      "\n\n注意：其中有 " +
      pending +
      " 份的審核狀態還不是「通過」，也會一起配對。";
  msg += "\n\n確定要產生配對嗎？";
  if (ui.alert("產生配對", msg, ui.ButtonSet.OK_CANCEL) !== ui.Button.OK)
    return;

  // 洗牌後排成一圈：第 i 個人收到第 i+1 個人的禮物
  const ids = people.map((r) => String(r[COL["編號"]]));
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const sh = existing || ss.insertSheet(CONFIG.PAIR_SHEET);
  sh.clear();
  sh.appendRow(["收禮者", "送禮者", "第一次領取", "領取次數"]);
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, 4).setFontWeight("bold");
  const out = ids.map((id, i) => [
    text(id),
    text(ids[(i + 1) % ids.length]),
    "",
    0,
  ]);
  sh.getRange(2, 1, out.length, 4).setValues(out);
  ui.alert(
    "完成",
    "已產生 " +
      out.length +
      " 組配對，寫在「" +
      CONFIG.PAIR_SHEET +
      "」工作表。",
    ui.ButtonSet.OK,
  );
}

/* ---------- 領取 ---------- */
function claimState() {
  const now = new Date();
  if (CONFIG.CLAIM_START && now < new Date(CONFIG.CLAIM_START)) return "early";
  if (CONFIG.CLAIM_END && now > new Date(CONFIG.CLAIM_END)) return "ended";
  return "open";
}

function handleClaim(d) {
  const state = claimState();
  if (state === "early") fail("還沒開放領取喔，聖誕節再來吧。");
  if (state === "ended") fail("領取時間已經結束了。");

  const town = String(d.town || "").toUpperCase();
  const num = String(d.num || "").replace(/\D/g, "");
  if (CONFIG.TOWNS.indexOf(town) < 0 || !num || num.length > CONFIG.ID_DIGITS)
    fail("編號不正確。");
  const id = town + "-" + num.padStart(CONFIG.ID_DIGITS, "0");
  const code = String(d.code || "")
    .trim()
    .toUpperCase();

  const rows = getSheet().getDataRange().getValues();
  const find = (key) =>
    rows.find((r, i) => i > 0 && String(r[COL["編號"]]) === key);
  const me = find(id);
  if (!me || !code || code !== String(me[COL["驗證碼"]]).toUpperCase()) {
    fail("編號或驗證碼不正確。忘記驗證碼的話，請用角色的噗浪帳號私訊主辦。");
  }

  const pairSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(
    CONFIG.PAIR_SHEET,
  );
  if (!pairSheet) fail("禮物還在配對中，請晚點再來。");
  const pairs = pairSheet.getDataRange().getValues();
  const pi = pairs.findIndex((r, i) => i > 0 && String(r[0]) === id);
  if (pi < 0) fail("這個編號沒有參加這次的配對。有疑問的話請私訊主辦。");
  const giver = find(String(pairs[pi][1]));
  if (!giver) fail("找不到你的禮物資料，請私訊主辦。");

  // 記錄領取
  const first = pairs[pi][2] || new Date();
  const times = (Number(pairs[pi][3]) || 0) + 1;
  pairSheet.getRange(pi + 1, 3, 1, 2).setValues([[first, times]]);

  return {
    ok: true,
    me: { id: id, name: String(me[COL["角色名稱"]]) },
    giver: {
      id: String(giver[COL["編號"]]),
      name: String(giver[COL["角色名稱"]]),
    },
    boxImage: fileToDataUrl(giver[COL["禮物盒圖片"]]),
    giftImage: fileToDataUrl(giver[COL["禮物圖片"]]),
    giftText: String(giver[COL["禮物文字"]] || ""),
    card: String(giver[COL["卡片"]] || ""),
  };
}

// 圖片存在你的雲端硬碟裡不公開，領取時由後台讀出來直接傳給收禮的人
function fileToDataUrl(url) {
  const m = String(url || "").match(/[-\w]{25,}/);
  if (!m) return null;
  try {
    const blob = DriveApp.getFileById(m[0]).getBlob();
    return (
      "data:" +
      blob.getContentType() +
      ";base64," +
      Utilities.base64Encode(blob.getBytes())
    );
  } catch (err) {
    return null;
  }
}

/* ---------- 第一次設定時手動執行一次：建立工作表、資料夾並完成授權 ---------- */
function setup() {
  getSheet();
  const folder = getFolder();
  console.log("完成。圖片資料夾：" + folder.getUrl());
}
