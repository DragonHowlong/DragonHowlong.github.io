(() => {
  const WAIT_MIN = 1500;
  const WAIT_MAX = 3000;
  const TARGET = 3000;
  const ROUNDS = 5;
  const FLASH_MS = 300;
  const ONE_SIDE_MS = 8000;

  const els = {
    setup: document.getElementById("setup"),
    play: document.getElementById("play"),
    done: document.getElementById("done"),
    setupLead: document.getElementById("setup-lead"),
    modeDuo: document.getElementById("mode-duo"),
    modeSolo: document.getElementById("mode-solo"),
    start: document.getElementById("btn-start"),
    again: document.getElementById("btn-again"),
    roundMeta: document.getElementById("round-meta"),
    status: document.getElementById("status"),
    flash: document.getElementById("flash"),
    pads: document.getElementById("pads"),
    padLeft: document.getElementById("pad-left"),
    padRight: document.getElementById("pad-right"),
    soloHit: document.getElementById("solo-hit"),
    scores: document.getElementById("scores"),
    resultBig: document.getElementById("result-big"),
    resultComment: document.getElementById("result-comment"),
    resultScores: document.getElementById("result-scores"),
  };

  const LEAD = {
    duo: "左右各按一边。先点「准备」，看到「按」之后再按。抢跑这轮不算。共 5 轮，看平均时差。",
    solo: "先点「准备」，中间会闪一下。闪过后，在心里数正好 3 秒再按。共 5 轮，看偏差。",
  };

  let mode = "duo";
  let results = [];
  let phase = "idle";
  let waitTimer = 0;
  let lateTimer = 0;
  let goAt = 0;
  let leftAt = null;
  let rightAt = null;

  function setMode(next) {
    mode = next;
    els.modeDuo.setAttribute("aria-pressed", String(mode === "duo"));
    els.modeSolo.setAttribute("aria-pressed", String(mode === "solo"));
    els.setupLead.textContent = LEAD[mode];
  }

  function show(view) {
    els.setup.hidden = view !== "setup";
    els.play.hidden = view !== "play";
    els.done.hidden = view !== "done";
  }

  function clearTimers() {
    window.clearTimeout(waitTimer);
    window.clearTimeout(lateTimer);
    waitTimer = 0;
    lateTimer = 0;
  }

  function renderScores(target) {
    target.replaceChildren();
    results.forEach((item, i) => {
      const li = document.createElement("li");
      const left = document.createElement("span");
      left.textContent = "第 " + (i + 1) + " 轮";
      const right = document.createElement("span");
      right.textContent = item.label.replace(/。$/, "");
      li.append(left, right);
      target.appendChild(li);
    });
  }

  function formatDuo(diff) {
    return "相差 " + Math.round(diff) + " 毫秒。";
  }

  function formatSolo(delta) {
    const ms = Math.round(delta);
    if (ms === 0) return "正好。";
    return (ms < 0 ? "偏早 " : "偏晚 ") + Math.abs(ms) + " 毫秒。";
  }

  function commentDuo(avg) {
    if (avg < 80) return "几乎同时。";
    if (avg < 180) return "差得不多。";
    if (avg < 350) return "有一点齐，还能更近。";
    return "时差有点大，再来一轮？";
  }

  function commentSolo(avg) {
    if (avg < 100) return "三秒几乎刚好。";
    if (avg < 250) return "就差一点。";
    if (avg < 500) return "数得还行。";
    return "这回数偏了，再试一次。";
  }

  function startGame() {
    results = [];
    clearTimers();
    show("play");
    els.pads.hidden = mode !== "duo";
    els.soloHit.hidden = mode !== "solo";
    els.flash.hidden = true;
    els.flash.classList.remove("is-on");
    renderScores(els.scores);
    startRound();
  }

  function startRound() {
    clearTimers();
    phase = "waiting";
    leftAt = null;
    rightAt = null;
    els.padLeft.classList.remove("is-down", "is-hit", "is-fault");
    els.padRight.classList.remove("is-down", "is-hit", "is-fault");
    els.roundMeta.textContent = "第 " + (results.length + 1) + " 轮 / 共 " + ROUNDS + " 轮";
    els.status.className = "status";
    els.status.textContent = "";
    if (mode === "duo") {
      const delay = WAIT_MIN + Math.random() * (WAIT_MAX - WAIT_MIN);
      waitTimer = window.setTimeout(onGo, delay);
    } else {
      els.soloHit.disabled = true;
      els.flash.hidden = false;
      els.flash.classList.remove("is-on");
      window.requestAnimationFrame(() => {
        els.flash.classList.add("is-on");
      });
      waitTimer = window.setTimeout(() => {
        els.flash.classList.remove("is-on");
        els.soloHit.disabled = false;
        phase = "go";
        goAt = performance.now();
      }, FLASH_MS);
    }
  }

  function onGo() {
    if (phase !== "waiting" || mode !== "duo") return;
    phase = "go";
    goAt = performance.now();
    els.status.className = "status status-go";
    els.status.textContent = "按";
    lateTimer = window.setTimeout(() => {
      if (phase !== "go") return;
      if (leftAt != null && rightAt != null) return;
      retryRound("这轮没按齐，不算。");
    }, ONE_SIDE_MS);
  }

  function retryRound(message) {
    clearTimers();
    phase = "retry";
    els.status.className = "status";
    els.status.textContent = message;
    waitTimer = window.setTimeout(startRound, 1300);
  }

  function finishRoundDuo() {
    clearTimers();
    const diff = Math.abs(leftAt - rightAt);
    results.push({ value: diff, label: formatDuo(diff) });
    phase = "result";
    els.status.className = "status";
    els.status.textContent = formatDuo(diff);
    renderScores(els.scores);
    afterRound();
  }

  function finishRoundSolo(delta) {
    clearTimers();
    results.push({ value: Math.abs(delta), label: formatSolo(delta) });
    phase = "result";
    els.status.className = "status";
    els.status.textContent = formatSolo(delta);
    els.soloHit.disabled = true;
    renderScores(els.scores);
    afterRound();
  }

  function afterRound() {
    if (results.length >= ROUNDS) {
      waitTimer = window.setTimeout(finishGame, 900);
    } else {
      waitTimer = window.setTimeout(startRound, 1100);
    }
  }

  function finishGame() {
    clearTimers();
    phase = "done";
    const avg = Math.round(results.reduce((s, r) => s + r.value, 0) / results.length);
    show("done");
    if (mode === "duo") {
      els.resultBig.textContent = "5 轮平均相差 " + avg + " 毫秒。";
      els.resultComment.textContent = commentDuo(avg);
    } else {
      els.resultBig.textContent = "5 轮平均偏差 " + avg + " 毫秒。";
      els.resultComment.textContent = commentSolo(avg);
    }
    renderScores(els.resultScores);
  }

  function onPad(side, event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (mode !== "duo") return;
    if (phase === "waiting") {
      const pad = side === "left" ? els.padLeft : els.padRight;
      pad.classList.add("is-fault");
      retryRound("这轮抢跑了，不算。");
      return;
    }
    if (phase !== "go") return;
    if (side === "left") {
      if (leftAt != null) return;
      leftAt = performance.now();
      els.padLeft.classList.add("is-hit");
    } else {
      if (rightAt != null) return;
      rightAt = performance.now();
      els.padRight.classList.add("is-hit");
    }
    if (leftAt != null && rightAt != null) finishRoundDuo();
  }

  function onSoloHit(event) {
    if (event) event.preventDefault();
    if (mode !== "solo" || phase !== "go") return;
    const delta = performance.now() - goAt - TARGET;
    finishRoundSolo(delta);
  }

  function bindPad(el, side) {
    el.addEventListener("pointerdown", (event) => {
      el.classList.add("is-down");
      if (el.setPointerCapture) {
        try { el.setPointerCapture(event.pointerId); } catch (_) {}
      }
      onPad(side, event);
    });
    el.addEventListener("pointerup", () => el.classList.remove("is-down"));
    el.addEventListener("pointercancel", () => el.classList.remove("is-down"));
    el.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  els.modeDuo.addEventListener("click", () => setMode("duo"));
  els.modeSolo.addEventListener("click", () => setMode("solo"));
  els.start.addEventListener("click", startGame);
  els.again.addEventListener("click", () => {
    show("setup");
    setMode(mode);
  });
  bindPad(els.padLeft, "left");
  bindPad(els.padRight, "right");
  els.soloHit.addEventListener("pointerdown", onSoloHit);
  els.soloHit.addEventListener("contextmenu", (event) => event.preventDefault());

  setMode("duo");
  show("setup");
})();
