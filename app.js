/* SOLA AÇAÍ：画面の操作
   ボウルの名前と値段は index.html の article（data-name / data-price）、
   トッピングは .toppings の label が元データ。
   値段を直すときは、data-price と画面に出ている数字の両方を直す。
   営業時間を直すときは、下の数字と画面の文章の両方を直す。 */
(() => {
  "use strict";

  const OPEN = 8 * 60;          // 開店 8:00
  const LAST_ORDER = 17 * 60 + 30;
  const CLOSE = 18 * 60;
  const CLOSED_DAY = 3;         // 水曜
  const BOOKABLE_DAYS = 60;
  const LARGE_EXTRA = 300;
  const SEASONAL_START = "2026-12-01";   // 限定ボウルの販売開始日
  const SLIDE_MS = 5000;                  // styles.css の progress と同じ時間

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const num = (n) => n.toLocaleString("ja-JP");
  const yen = (n) => num(n) + "円";
  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };

  const readItems = (selector, key) =>
    new Map($$(selector).map((n) => [n.dataset[key], { name: n.dataset.name, price: Number(n.dataset.price) }]));
  const bowls = readItems("article[data-bowl]", "bowl");
  const toppings = readItems("label[data-topping]", "topping");

  /* ---------- 日本時間の今日と現在時刻 ---------- */
  function tokyoNow() {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      }).formatToParts(new Date()).map((p) => [p.type, p.value])
    );
    return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
  }
  const weekday = (iso) => new Date(iso + "T00:00:00Z").getUTCDay();
  const addDays = (iso, days) => {
    const d = new Date(iso + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };
  const jpDate = (iso, withYear = false) => {
    const [y, m, d] = iso.split("-").map(Number);
    return `${withYear ? y + "年" : ""}${m}月${d}日（${"日月火水木金土"[weekday(iso)]}）`;
  };
  function nextOpenDate() {
    let d = addDays(tokyoNow().date, 1);
    while (weekday(d) === CLOSED_DAY) d = addDays(d, 1);
    return d;
  }

  /* ---------- 営業状況とお知らせ ---------- */
  function showToday() {
    const node = $("#openStatus");
    const { date, minutes } = tokyoNow();
    const next = () => `次は${jpDate(nextOpenDate())}8:00に開きます`;
    let parts;   // 画面が狭いときは、この区切りで改行する
    if (weekday(date) === CLOSED_DAY) parts = ["今日は定休日です。", next()];
    else if (minutes < OPEN) parts = ["今日は8:00に開きます"];
    else if (minutes < LAST_ORDER) parts = ["営業中です。", "ラストオーダーは17:30"];
    else if (minutes < CLOSE) parts = ["今日のラストオーダーは終わりました"];
    else parts = ["今日の営業は終わりました。", next()];
    node.replaceChildren(...parts.map((t) => el("span", { className: "nw", textContent: t })));
    node.classList.toggle("is-open", weekday(date) !== CLOSED_DAY && minutes >= OPEN && minutes < LAST_ORDER);
    node.hidden = false;

    // 販売開始日を過ぎたら「始めます」の表示を直す
    if (date >= SEASONAL_START) {
      $("#seasonalLead").textContent = "12月1日（火）から販売しています。";
      $("#stripText").textContent = "国産いちごとピスタチオの冬の限定ボウルを、1日20食で販売しています";
      $("#newsTitle").replaceChildren(...["冬の限定ボウルを、", "1日20食で", "販売しています"].map((t) => el("span", { className: "nw", textContent: t })));
    }
  }
  showToday();
  setInterval(showToday, 60_000);

  /* ---------- ヘッダーの色 ---------- */
  const header = $("#header");
  const hero = $("#top");
  const themeMeta = $('meta[name="theme-color"]');
  function paintHeader() {
    const scrolled = window.scrollY > 8;
    header.classList.toggle("is-scrolled", scrolled);
    header.dataset.color = hero.dataset.color;
  }
  addEventListener("scroll", paintHeader, { passive: true });

  /* ---------- 最初の画面のボウル切り替え ---------- */
  const slides = $$("#stage img");
  const picks = $$(".pick");
  const toggle = $("#slideToggle");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let current = 0;
  let timer = null;

  function showSlide(index) {
    current = index;
    const id = slides[index].dataset.slide;
    const bowl = bowls.get(id);
    slides.forEach((img, i) => {
      img.classList.toggle("is-current", i === index);
      img.setAttribute("aria-hidden", String(i !== index));
    });
    picks.forEach((p) => p.setAttribute("aria-pressed", String(p.dataset.pick === id)));
    hero.dataset.color = id;
    $("#heroName").textContent = bowl.name;
    $("#heroPrice").textContent = yen(bowl.price);
    $("#heroTag").href = `#bowl-${id}`;
    paintHeader();
    themeMeta.content = getComputedStyle(document.documentElement).getPropertyValue(`--${id}`).trim();
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!document.hidden) showSlide((current + 1) % slides.length);
      schedule();
    }, SLIDE_MS);
  }
  function setPlaying(playing) {
    clearTimeout(timer);
    timer = null;
    hero.classList.remove("is-playing");
    if (playing) {
      void hero.offsetWidth;                 // 進み具合の線を最初から
      hero.classList.add("is-playing");
      schedule();
    }
    toggle.classList.toggle("is-paused", !playing);
    toggle.setAttribute("aria-label", playing ? "ボウルの自動切り替えを止める" : "ボウルの自動切り替えを再開する");
  }
  picks.forEach((p) => p.addEventListener("click", () => {
    setPlaying(false);                       // 自分で選んだら、そのまま止める
    showSlide(slides.findIndex((s) => s.dataset.slide === p.dataset.pick));
  }));
  toggle.addEventListener("click", () => setPlaying(timer === null));
  document.addEventListener("visibilitychange", () => { if (!document.hidden && timer !== null) setPlaying(true); });
  reduced.addEventListener("change", () => setPlaying(!reduced.matches));
  showSlide(0);
  setPlaying(!reduced.matches);

  /* ---------- 金額の確認 ---------- */
  const calc = $("#calc");
  const calcView = $("#calcView");
  let first = true;
  bowls.forEach((bowl, id) => {
    const input = el("input", { type: "radio", name: "bowl", value: id, checked: first });
    const img = el("img", { src: `././bowl-${id}-s.webp`, width: 320, height: 320, alt: "" });
    const label = el("label", {}, input, img, el("span", { textContent: bowl.name }));
    label.dataset.color = id;
    $("#calcBowls").append(label);
    first = false;
  });

  const totalOf = (bowlId, size, extraIds) =>
    bowls.get(bowlId).price + (size === "large" ? LARGE_EXTRA : 0) + extraIds.reduce((sum, id) => sum + toppings.get(id).price, 0);
  const calcState = () => {
    const data = new FormData(calc);
    return { bowl: data.get("bowl"), size: data.get("size"), extras: data.getAll("topping") };
  };
  const sizeName = (size) => (size === "large" ? "大きめ 350g" : "標準 250g");

  function renderCalc() {
    const s = calcState();
    $("#calcTotal").replaceChildren(el("b", { textContent: num(totalOf(s.bowl, s.size, s.extras)) }), "円", el("small", { textContent: "（税込）" }));
    $("#calcDetail").textContent = [bowls.get(s.bowl).name, sizeName(s.size), ...s.extras.map((id) => toppings.get(id).name)].join("、");
    calcView.dataset.color = s.bowl;
    calcView.classList.toggle("is-large", s.size === "large");
    const src = `././bowl-${s.bowl}.webp`;
    if ($("#calcImg").getAttribute("src") !== src) $("#calcImg").src = src;
    $("#calcSizeLabel").textContent = sizeName(s.size);
  }
  calc.addEventListener("change", renderCalc);
  calc.addEventListener("submit", (e) => e.preventDefault());
  renderCalc();

  /* ---------- 開閉 ---------- */
  const drawer = $("#drawer");
  const reserve = $("#reserve");
  $("#drawerOpen").addEventListener("click", () => drawer.showModal());
  [drawer, reserve].forEach((dialog) => {
    // 外側（背景）を押したら閉じる。押し始めも外側のときだけ。
    let downOnBackdrop = false;
    dialog.addEventListener("pointerdown", (e) => { downOnBackdrop = e.target === dialog; });
    dialog.addEventListener("click", (e) => { if (e.target === dialog && downOnBackdrop) dialog.close(); });
    $$("[data-close]", dialog).forEach((b) => b.addEventListener("click", () => dialog.close()));
  });
  $$("a", drawer).forEach((a) => a.addEventListener("click", () => drawer.close()));

  /* ---------- 住所のコピー ---------- */
  const copyButton = $("#copyAddress");
  if (navigator.clipboard) {
    copyButton.hidden = false;
    copyButton.addEventListener("click", async () => {
      const status = $("#copyStatus");
      try {
        await navigator.clipboard.writeText($("#address").textContent);
        status.textContent = "住所をコピーしました";
      } catch {
        status.textContent = "コピーできませんでした。住所を長押しして選んでください";
      }
    });
  }

  /* ---------- 予約（見本） ---------- */
  const form = $("#reserveForm");
  const fields = form.elements;
  const dateInput = $("#date");
  const timeSelect = $("#time");
  const bowlSelect = $("#bowl");
  let extras = [];
  let finished = false;

  bowlSelect.append(new Option("店で選ぶ", ""));
  bowls.forEach((b, id) => bowlSelect.append(new Option(`${b.name}（${yen(b.price)}）`, id)));

  function showStep(step) {
    $$("[data-step]", reserve).forEach((n) => { n.hidden = n.dataset.step !== step; });
    reserve.scrollTop = 0;
    const heading = step === "input" ? $("#reserveTitle") : $(`[data-step="${step}"] h3`, reserve);
    heading.focus({ preventScroll: true });
  }

  function dateProblem(value) {
    const today = tokyoNow().date;
    const last = addDays(today, BOOKABLE_DAYS);
    if (!value) return "来店する日を選んでください";
    if (value < today) return "過ぎた日付です。今日より後の日か、今日を選んでください";
    if (value > last) return `予約できるのは${jpDate(last)}までです`;
    if (weekday(value) === CLOSED_DAY) return "水曜は定休日です。ほかの曜日を選んでください";
    return "";
  }

  /* 30分刻み。当日は30分後以降だけを出す */
  function availableTimes(value) {
    const now = tokyoNow();
    const times = [];
    for (let m = OPEN; m <= LAST_ORDER; m += 30) {
      if (value === now.date && m < now.minutes + 30) continue;
      times.push(`${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`);
    }
    return times;
  }

  function setError(input, message) {
    const error = $(`#${input.id}Error`);
    error.textContent = message;
    error.hidden = !message;
    input.setAttribute("aria-invalid", String(Boolean(message)));
  }

  function refreshTimes() {
    const keep = timeSelect.value;
    const value = dateInput.value;
    const valid = value && !dateProblem(value);
    const times = valid ? availableTimes(value) : [];
    let placeholder = "時刻を選ぶ";
    if (!valid) placeholder = "先に日付を選ぶ";
    else if (!times.length) placeholder = "この日の受付は終わりました";
    timeSelect.replaceChildren(new Option(placeholder, ""), ...times.map((t) => new Option(t, t)));
    if (times.includes(keep)) timeSelect.value = keep;
    setError(timeSelect, valid && !times.length ? "この日の受付は終わりました。明日より後の日を選んでください" : "");
  }

  function renderExtras() {
    $("#sizeField").disabled = !bowlSelect.value;
    $("#extras").hidden = extras.length === 0;
    $("#extrasNames").textContent = extras.map((id) => toppings.get(id).name).join("、");
  }

  function openReserve({ bowl = "", size = "regular", toppingIds = null } = {}) {
    if (drawer.open) drawer.close();
    if (finished) { form.reset(); extras = []; finished = false; }
    const today = tokyoNow().date;
    dateInput.min = today;
    dateInput.max = addDays(today, BOOKABLE_DAYS);
    if (bowl) {
      // 別のボウルを押したときは、前に選んだ大きさとトッピングを引き継がない
      if (toppingIds || bowlSelect.value !== bowl) { fields.size.value = size; extras = toppingIds || []; }
      bowlSelect.value = bowl;
    }
    [dateInput, fields.name].forEach((n) => setError(n, ""));
    refreshTimes();
    renderExtras();
    $("#guestsField").hidden = fields.type.value !== "店内で食べる";
    reserve.showModal();
    showStep("input");
  }

  $$("[data-reserve]").forEach((b) => b.addEventListener("click", () => openReserve({ bowl: b.dataset.reserve })));
  $("#calcReserve").addEventListener("click", () => {
    const s = calcState();
    openReserve({ bowl: s.bowl, size: s.size, toppingIds: s.extras });
  });

  form.addEventListener("change", (e) => {
    if (e.target.name === "type") $("#guestsField").hidden = fields.type.value !== "店内で食べる";
    if (e.target === dateInput) { setError(dateInput, dateProblem(dateInput.value)); refreshTimes(); }
    if (e.target === timeSelect && timeSelect.value) setError(timeSelect, "");
    if (e.target === bowlSelect) {
      if (!bowlSelect.value) { extras = []; fields.size.value = "regular"; }
      renderExtras();
    }
  });
  fields.name.addEventListener("input", () => { if (fields.name.value.trim()) setError(fields.name, ""); });
  $("#extrasClear").addEventListener("click", () => { extras = []; renderExtras(); bowlSelect.focus(); });

  $("#sampleBtn").addEventListener("click", () => {
    dateInput.value = nextOpenDate();
    setError(dateInput, "");
    refreshTimes();
    timeSelect.value = "9:30";
    if (!bowlSelect.value) bowlSelect.value = "classic";
    renderExtras();
    fields.name.value = "見本 太郎";
    setError(fields.name, "");
  });

  let recap = "";
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const time = timeSelect.value;
    const dateMessage = dateProblem(dateInput.value);
    setError(dateInput, dateMessage);
    refreshTimes();                       // 画面を開いたまま時間が過ぎた場合に備える
    if (!dateMessage && availableTimes(dateInput.value).length) {
      setError(timeSelect, timeSelect.value && timeSelect.value === time ? "" : "来店する時刻を選んでください");
    }
    setError(fields.name, fields.name.value.trim() ? "" : "お名前を入力してください。呼び名でもかまいません");
    const invalid = $('[aria-invalid="true"]', form);
    if (invalid) { invalid.focus(); return; }

    const inStore = fields.type.value === "店内で食べる";
    const when = `${jpDate(dateInput.value, true)} ${timeSelect.value}`;
    const rows = [["利用方法", fields.type.value], ["来店", when]];
    if (inStore) rows.push(["人数", fields.guests.value]);
    if (bowlSelect.value) {
      const size = fields.size.value;
      rows.push(["ボウル", bowls.get(bowlSelect.value).name], ["大きさ", sizeName(size)]);
      if (extras.length) rows.push(["トッピング", extras.map((id) => toppings.get(id).name).join("、")]);
      rows.push(["金額", `1杯 ${yen(totalOf(bowlSelect.value, size, extras))}（税込）`]);
    } else rows.push(["ボウル", "店で選ぶ"]);
    rows.push(["お名前", fields.name.value.trim()]);

    recap = `入力した内容：${when}、${fields.type.value}${inStore ? "、" + fields.guests.value : ""}`;
    $("#summary").replaceChildren(...rows.map(([label, value]) =>
      el("div", {}, el("dt", { textContent: label }), el("dd", { textContent: value }))));
    showStep("confirm");
  });

  $("#backBtn").addEventListener("click", () => showStep("input"));
  $("#sendBtn").addEventListener("click", () => {
    finished = true;
    $("#doneRecap").textContent = recap;
    showStep("done");
  });

  paintHeader();
})();
