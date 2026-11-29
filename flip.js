(() => {
  const PAIRS = ["日", "月", "山", "水", "风", "龙"];

  const els = {
    setup: document.getElementById("setup"),
    play: document.getElementById("play"),
    done: document.getElementById("done"),
    setupLead: document.getElementById("setup-lead"),
    modeSolo: document.getElementById("mode-solo"),
    modeDuo: document.getElementById("mode-duo"),
    start: document.getElementById("btn-start"),
    again: document.getElementById("btn-again"),
    turnBanner: document.getElementById("turn-banner"),
    hudLeft: document.getElementById("hud-left"),
    hudRight: document.getElementById("hud-right"),
    board: document.getElementById("board"),
    resultBig: document.getElementById("result-big"),
    resultComment: document.getElementById("result-comment"),
  };

  const LEAD = {
    solo: "12 张牌，6 对。翻开两张，相同就留下。会记用时，也记翻了多少次。",
    duo: "轮流翻。配对成功就继续翻，没配上换下一位。比谁对子多。",
  };

  let mode = "solo";
  let deck = [];
  let open = [];
  let locked = false;
  let matched = 0;
  let flips = 0;
  let startedAt = 0;
  let timerId = 0;
  let scores = [0, 0];
  let turn = 0;

  function setMode(next) {
    mode = next;
    els.modeSolo.setAttribute("aria-pressed", String(mode === "solo"));
    els.modeDuo.setAttribute("aria-pressed", String(mode === "duo"));
    els.setupLead.textContent = LEAD[mode];
  }

  function show(view) {
    els.setup.hidden = view !== "setup";
    els.play.hidden = view !== "play";
    els.done.hidden = view !== "done";
  }

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function elapsedMs() {
    return startedAt ? performance.now() - startedAt : 0;
  }

  function formatParts(ms) {
    const total = Math.floor(ms / 1000);
    return { m: Math.floor(total / 60), s: total % 60 };
  }

  function formatUse(ms) {
    const t = formatParts(ms);
    return t.m + " 分 " + t.s + " 秒";
  }

  function updateHud() {
    if (mode === "solo") {
      els.turnBanner.textContent = "";
      els.hudLeft.textContent = "用时 " + formatUse(elapsedMs());
      els.hudRight.textContent = "翻了 " + flips + " 次";
    } else {
      els.turnBanner.textContent = turn === 0 ? "轮到先翻" : "轮到后翻";
      els.hudLeft.textContent = "先翻 " + scores[0] + " 对";
      els.hudRight.textContent = "后翻 " + scores[1] + " 对";
    }
  }

  function startTimer() {
    window.clearInterval(timerId);
    if (mode !== "solo") return;
    timerId = window.setInterval(updateHud, 250);
  }

  function buildBoard() {
    deck = shuffle(PAIRS.concat(PAIRS)).map((glyph, id) => ({ id, glyph }));
    els.board.replaceChildren();
    deck.forEach((card) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "card";
      btn.dataset.id = String(card.id);
      btn.setAttribute("aria-label", "未翻开的牌");
      btn.innerHTML =
        '<span class="card-inner">' +
          '<span class="face face-back"></span>' +
          '<span class="face face-front">' + card.glyph + "</span>" +
        "</span>";
      btn.addEventListener("click", () => onFlip(card.id, btn));
      els.board.appendChild(btn);
    });
  }

  function cardEl(id) {
    return els.board.querySelector('[data-id="' + id + '"]');
  }

  function startGame() {
    open = [];
    locked = false;
    matched = 0;
    flips = 0;
    scores = [0, 0];
    turn = 0;
    startedAt = 0;
    window.clearInterval(timerId);
    buildBoard();
    show("play");
    updateHud();
  }

  function onFlip(id, btn) {
    if (locked) return;
    if (btn.classList.contains("is-flipped") || btn.classList.contains("is-matched")) return;
    if (!startedAt) {
      startedAt = performance.now();
      startTimer();
    }
    btn.classList.add("is-flipped");
    btn.setAttribute("aria-label", deck[id].glyph);
    flips += 1;
    open.push(id);
    updateHud();
    if (open.length < 2) return;

    const a = deck[open[0]];
    const b = deck[open[1]];
    if (a.glyph === b.glyph) {
      cardEl(a.id).classList.add("is-matched");
      cardEl(b.id).classList.add("is-matched");
      cardEl(a.id).disabled = true;
      cardEl(b.id).disabled = true;
      open = [];
      matched += 1;
      if (mode === "duo") {
        scores[turn] += 1;
        updateHud();
      }
      if (matched >= PAIRS.length) finishGame();
      return;
    }

    locked = true;
    window.setTimeout(() => {
      open.forEach((cid) => {
        const el = cardEl(cid);
        el.classList.remove("is-flipped");
        el.setAttribute("aria-label", "未翻开的牌");
      });
      open = [];
      locked = false;
      if (mode === "duo") {
        turn = turn === 0 ? 1 : 0;
        updateHud();
      }
    }, 700);
  }

  function finishGame() {
    window.clearInterval(timerId);
    show("done");
    if (mode === "solo") {
      const t = formatParts(elapsedMs());
      els.resultBig.textContent = "找齐了。用时 " + t.m + " 分 " + t.s + " 秒，翻了 " + flips + " 次。";
      const sec = elapsedMs() / 1000;
      if (flips <= 20 && sec <= 45) els.resultComment.textContent = "记得很清楚。";
      else if (flips <= 28 || sec <= 90) els.resultComment.textContent = "都配上了。";
      else els.resultComment.textContent = "绕了一圈，还是找齐了。";
    } else {
      els.resultBig.textContent = "先翻的人 " + scores[0] + " 对，后翻的人 " + scores[1] + " 对。";
      if (scores[0] > scores[1]) els.resultComment.textContent = "先翻的人这局赢了。";
      else if (scores[1] > scores[0]) els.resultComment.textContent = "后翻的人这局赢了。";
      else els.resultComment.textContent = "三对三，平手。";
    }
  }

  els.modeSolo.addEventListener("click", () => setMode("solo"));
  els.modeDuo.addEventListener("click", () => setMode("duo"));
  els.start.addEventListener("click", startGame);
  els.again.addEventListener("click", () => {
    show("setup");
    setMode(mode);
  });

  setMode("solo");
  show("setup");
})();
