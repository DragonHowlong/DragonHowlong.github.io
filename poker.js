(() => {
  const SUITS = [
    { id: "s", mark: "♠", red: false },
    { id: "h", mark: "♥", red: true },
    { id: "c", mark: "♣", red: false },
    { id: "d", mark: "♦", red: true },
  ];
  const RANK_LABEL = {
    2: "2",
    3: "3",
    4: "4",
    5: "5",
    6: "6",
    7: "7",
    8: "8",
    9: "9",
    10: "10",
    11: "J",
    12: "Q",
    13: "K",
    14: "A",
  };
  const HAND_NAMES = [
    "高牌",
    "对子",
    "两对",
    "三条",
    "顺子",
    "同花",
    "葫芦",
    "四条",
    "同花顺",
    "皇家同花顺",
  ];

  function freshDeck() {
    const deck = [];
    SUITS.forEach((suit) => {
      for (let r = 2; r <= 14; r++) deck.push({ r, s: suit.id, mark: suit.mark, red: suit.red });
    });
    return shuffle(deck);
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

  function countsByRank(cards) {
    const map = {};
    cards.forEach((c) => {
      map[c.r] = (map[c.r] || 0) + 1;
    });
    return Object.keys(map)
      .map((k) => ({ r: Number(k), n: map[k] }))
      .sort((a, b) => b.n - a.n || b.r - a.r);
  }

  function isFlush(cards) {
    return cards.every((c) => c.s === cards[0].s);
  }

  function straightHigh(cards) {
    const ranks = Array.from(new Set(cards.map((c) => c.r))).sort((a, b) => a - b);
    if (ranks.length !== 5) return 0;
    if (ranks[4] - ranks[0] === 4) return ranks[4];
    if (ranks[0] === 2 && ranks[1] === 3 && ranks[2] === 4 && ranks[3] === 5 && ranks[4] === 14) {
      return 5;
    }
    return 0;
  }

  function evaluateHand(cards) {
    const flush = isFlush(cards);
    const high = straightHigh(cards);
    const groups = countsByRank(cards);
    if (flush && high === 14) return { cat: 9, tie: [14] };
    if (flush && high) return { cat: 8, tie: [high] };
    if (groups[0].n === 4) return { cat: 7, tie: [groups[0].r, groups[1].r] };
    if (groups[0].n === 3 && groups[1] && groups[1].n === 2) {
      return { cat: 6, tie: [groups[0].r, groups[1].r] };
    }
    if (flush) {
      return { cat: 5, tie: cards.map((c) => c.r).sort((a, b) => b - a) };
    }
    if (high) return { cat: 4, tie: [high] };
    if (groups[0].n === 3) {
      const kick = groups.filter((g) => g.n === 1).map((g) => g.r);
      return { cat: 3, tie: [groups[0].r].concat(kick) };
    }
    if (groups[0].n === 2 && groups[1] && groups[1].n === 2) {
      const pairs = [groups[0].r, groups[1].r].sort((a, b) => b - a);
      return { cat: 2, tie: pairs.concat([groups[2].r]) };
    }
    if (groups[0].n === 2) {
      const kick = groups.filter((g) => g.n === 1).map((g) => g.r);
      return { cat: 1, tie: [groups[0].r].concat(kick) };
    }
    return { cat: 0, tie: cards.map((c) => c.r).sort((a, b) => b - a) };
  }

  function compareHands(a, b) {
    const ea = evaluateHand(a);
    const eb = evaluateHand(b);
    if (ea.cat !== eb.cat) return ea.cat - eb.cat;
    const n = Math.max(ea.tie.length, eb.tie.length);
    for (let i = 0; i < n; i++) {
      const da = ea.tie[i] || 0;
      const db = eb.tie[i] || 0;
      if (da !== db) return da - db;
    }
    return 0;
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function cardHtml(card, faceUp) {
    if (!faceUp) {
      return '<div class="pcard pcard-back" aria-hidden="true"><span></span></div>';
    }
    const color = card.red ? "is-red" : "is-black";
    return (
      '<div class="pcard ' +
      color +
      '"><span class="pcard-rank">' +
      RANK_LABEL[card.r] +
      '</span><span class="pcard-suit">' +
      card.mark +
      "</span></div>"
    );
  }

  function handHtml(cards, faceUp) {
    return '<div class="poker-hand">' + cards.map((c) => cardHtml(c, faceUp)).join("") + "</div>";
  }

  const els = { app: typeof document !== "undefined" ? document.getElementById("app") : null };
  let state = null;

  function newGame() {
    state = {
      view: "setup",
      mode: state && state.mode ? state.mode : "duo",
      scores: [0, 0],
      names: [],
      hands: [[], []],
      lookAt: 0,
      lastCmp: 0,
    };
    render();
  }

  function modeNames() {
    return state.mode === "solo" ? ["你", "陪玩"] : ["先看", "后看"];
  }

  function dealRound() {
    const deck = freshDeck();
    state.hands = [deck.slice(0, 5), deck.slice(5, 10)];
    state.lastCmp = 0;
    state.names = modeNames();
    state.lookAt = 0;
    state.view = state.mode === "solo" ? "look" : "handoff";
  }

  function playAgain() {
    const mode = state.mode;
    state.mode = mode;
    state.scores = [0, 0];
    dealRound();
    render();
  }

  function scoreLine() {
    if (state.mode === "solo") {
      return "你 " + state.scores[0] + "，陪玩 " + state.scores[1] + "。";
    }
    return "先看 " + state.scores[0] + "，后看 " + state.scores[1] + "。";
  }

  function endTitle() {
    if (state.mode === "solo") {
      return state.scores[0] >= 3 ? "你先赢了三局。" : "陪玩先到了三局。";
    }
    return state.scores[0] >= 3 ? "先看的人先赢了三局。" : "后看的人先赢了三局。";
  }

  function endComment() {
    if (state.mode === "solo") {
      return state.scores[0] >= 3 ? "这把比下来了。" : "这回没比过，再来一局？";
    }
    return state.scores[0] >= 3 ? "先看的人这把比下来了。" : "后看的人这把比下来了。";
  }

  function compareLine(aName, bName) {
    const a = HAND_NAMES[evaluateHand(state.hands[0]).cat];
    const b = HAND_NAMES[evaluateHand(state.hands[1]).cat];
    if (state.lastCmp === 0) {
      return aName + "是" + a + "，" + bName + "是" + b + "。这局平，再发一轮。";
    }
    if (state.mode === "solo") {
      const who = state.lastCmp > 0 ? "你" : "陪玩";
      return "你是" + a + "，陪玩是" + b + "。这局" + who + "赢。";
    }
    const who = state.lastCmp > 0 ? "先看的人" : "后看的人";
    return "先看是" + a + "，后看是" + b + "。这局" + who + "赢。";
  }

  function renderSetup() {
    const lead =
      state.mode === "solo"
        ? "和本地陪玩比五张牌的大小。陪玩只是按规则发牌，不会连到网上。先赢三局结束。"
        : "同一部手机，轮流看自己的五张牌，看完扣回。先赢三局的人结束。";
    els.app.innerHTML =
      '<section id="setup">' +
      '<p class="lead">' +
      lead +
      "</p>" +
      '<div class="modes" role="group" aria-label="玩法">' +
      '<button type="button" class="mode-btn" data-mode="duo" aria-pressed="' +
      (state.mode === "duo" ? "true" : "false") +
      '">两个人</button>' +
      '<button type="button" class="mode-btn" data-mode="solo" aria-pressed="' +
      (state.mode === "solo" ? "true" : "false") +
      '">一个人</button>' +
      "</div>" +
      '<div class="center-actions"><button type="button" class="btn-primary" id="btn-start">发牌</button></div>' +
      "</section>";
    els.app.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.mode = btn.getAttribute("data-mode");
        render();
      });
    });
    els.app.querySelector("#btn-start").addEventListener("click", () => {
      state.scores = [0, 0];
      dealRound();
      render();
    });
  }

  function renderHandoff() {
    const who = state.lookAt === 0 ? "先看的人" : "后看的人";
    els.app.innerHTML =
      '<section class="handoff">' +
      '<p class="handoff-title">请把手机交给' +
      who +
      "。</p>" +
      '<div class="center-actions"><button type="button" class="btn-primary" id="btn-go">看手牌</button></div>' +
      "</section>";
    els.app.querySelector("#btn-go").addEventListener("click", () => {
      state.view = "look";
      render();
    });
  }

  function renderLook() {
    if (state.mode === "solo") {
      els.app.innerHTML =
        "<section>" +
        '<p class="score-line">' +
        escapeHtml(scoreLine()) +
        "</p>" +
        '<p class="lead">你的五张牌</p>' +
        handHtml(state.hands[0], true) +
        '<p class="hand-name">' +
        HAND_NAMES[evaluateHand(state.hands[0]).cat] +
        "</p>" +
        '<p class="lead">陪玩的牌</p>' +
        handHtml(state.hands[1], false) +
        '<div class="center-actions"><button type="button" class="btn-primary" id="btn-done">一起亮出</button></div>' +
        "</section>";
      els.app.querySelector("#btn-done").addEventListener("click", () => {
        goCompare();
      });
      return;
    }
    const self = state.hands[state.lookAt];
    els.app.innerHTML =
      "<section>" +
      handHtml(self, true) +
      '<p class="hand-name">' +
      HAND_NAMES[evaluateHand(self).cat] +
      "</p>" +
      '<div class="center-actions"><button type="button" class="btn-primary" id="btn-done">扣回</button></div>' +
      "</section>";
    els.app.querySelector("#btn-done").addEventListener("click", () => {
      if (state.lookAt === 0) {
        state.lookAt = 1;
        state.view = "handoff";
        render();
        return;
      }
      goCompare();
    });
  }

  function goCompare() {
    const cmp = compareHands(state.hands[0], state.hands[1]);
    state.lastCmp = cmp;
    if (cmp > 0) state.scores[0] += 1;
    else if (cmp < 0) state.scores[1] += 1;
    state.view = "compare";
    render();
  }

  function renderCompare() {
    const done = state.scores[0] >= 3 || state.scores[1] >= 3;
    const aName = state.mode === "solo" ? "你" : "先看";
    const bName = state.mode === "solo" ? "陪玩" : "后看";
    els.app.innerHTML =
      "<section>" +
      '<p class="score-line">' +
      escapeHtml(scoreLine()) +
      "</p>" +
      '<p class="lead">' +
      escapeHtml(compareLine(aName, bName)) +
      "</p>" +
      '<p class="lead">' +
      aName +
      "</p>" +
      handHtml(state.hands[0], true) +
      '<p class="lead">' +
      bName +
      "</p>" +
      handHtml(state.hands[1], true) +
      (done
        ? ""
        : '<div class="center-actions"><button type="button" class="btn-primary" id="btn-next">再发一轮</button></div>') +
      "</section>";
    if (done) {
      els.app.insertAdjacentHTML(
        "beforeend",
        '<section id="done"><div class="result-card">' +
          "<h2>" +
          escapeHtml(endTitle()) +
          "</h2>" +
          '<p class="comment">' +
          escapeHtml(endComment()) +
          "</p>" +
          '<div class="center-actions">' +
          '<button type="button" class="btn-text" id="btn-again">再来一局</button>' +
          '<a class="btn-text" href="index.html">回首页</a>' +
          "</div></div></section>"
      );
      els.app.querySelector("#btn-again").addEventListener("click", playAgain);
      return;
    }
    els.app.querySelector("#btn-next").addEventListener("click", () => {
      dealRound();
      render();
    });
  }

  function render() {
    if (state.view === "setup") return renderSetup();
    if (state.view === "handoff") return renderHandoff();
    if (state.view === "look") return renderLook();
    if (state.view === "compare") return renderCompare();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { evaluateHand, compareHands, freshDeck, HAND_NAMES };
  }
  if (els.app) newGame();
})();
