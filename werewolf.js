(() => {
  const ROLE_LABEL = {
    wolf: "狼人",
    seer: "预言家",
    witch: "女巫",
    hunter: "猎人",
    villager: "村民",
  };

  function roleSet(n) {
    if (n === 6) return ["wolf", "wolf", "seer", "witch", "villager", "villager"];
    if (n === 7) return ["wolf", "wolf", "seer", "witch", "hunter", "villager", "villager"];
    return ["wolf", "wolf", "seer", "witch", "hunter", "villager", "villager", "villager"];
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

  const els = { app: typeof document !== "undefined" ? document.getElementById("app") : null };
  let state = null;

  function living(players) {
    return players.filter((p) => p.alive);
  }

  function livingByRole(players, role) {
    return living(players).filter((p) => p.role === role);
  }

  function winnerOf(players) {
    const alive = living(players);
    const wolves = alive.filter((p) => p.role === "wolf");
    const good = alive.filter((p) => p.role !== "wolf");
    if (wolves.length === 0) return "good";
    if (wolves.length >= good.length) return "wolf";
    return null;
  }

  function endTitle(winner) {
    return winner === "good" ? "场上已经没有狼人了。" : "狼人已经不少于好人。";
  }
  function endComment(winner) {
    return winner === "good" ? "好人这一局赢了。" : "狼人这一局赢了。";
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function newGame() {
    state = {
      view: "setup",
      n: 6,
      names: ["玩家1", "玩家2", "玩家3", "玩家4", "玩家5", "玩家6"],
      players: [],
      revealAt: 0,
      night: 1,
      witchSave: 1,
      witchPoison: 1,
      hunterShot: false,
      wolfTarget: null,
      savedTonight: false,
      poisonTarget: null,
      pendingDeaths: [],
      hunterPending: null,
      hunterReason: "",
      voteAt: 0,
      votes: {},
      dayLines: [],
    };
    render();
  }

  function deal() {
    const names = state.names.slice(0, state.n).map((name, i) => {
      const trimmed = String(name || "").trim();
      return trimmed || "玩家" + (i + 1);
    });
    const roles = shuffle(roleSet(state.n));
    state.players = names.map((name, i) => ({
      id: i,
      name,
      role: roles[i],
      alive: true,
    }));
    state.revealAt = 0;
    state.view = "handoff";
    state.handoff = {
      title: "请把手机交给「" + state.players[0].name + "」。",
      hint: "",
      action: "我是「" + state.players[0].name + "」，看下去",
      next: "reveal",
    };
  }

  function afterRevealHandoff() {
    const next = state.revealAt + 1;
    if (next < state.players.length) {
      state.revealAt = next;
      const p = state.players[next];
      state.view = "handoff";
      state.handoff = {
        title: "请把手机交给「" + p.name + "」。",
        hint: "",
        action: "我是「" + p.name + "」，看下去",
        next: "reveal",
      };
      return;
    }
    startNight();
  }

  function startNight() {
    state.wolfTarget = null;
    state.savedTonight = false;
    state.poisonTarget = null;
    state.pendingDeaths = [];
    state.hunterPending = null;
    state.hunterReason = "";
    state.dayLines = [];
    goNightWolves();
  }

  function goNightWolves() {
    const wolves = livingByRole(state.players, "wolf");
    if (wolves.length === 0) {
      goNightSeer();
      return;
    }
    state.view = "handoff";
    state.handoff = {
      title: "请把手机交给「狼人」。",
      hint: "",
      action: "我是「狼人」，看下去",
      next: "night-wolf",
    };
  }

  function goNightSeer() {
    const seers = livingByRole(state.players, "seer");
    if (seers.length === 0) {
      goNightWitch();
      return;
    }
    state.view = "handoff";
    state.handoff = {
      title: "请把手机交给「预言家」。",
      hint: "",
      action: "我是「预言家」，看下去",
      next: "night-seer",
    };
  }

  function goNightWitch() {
    const witches = livingByRole(state.players, "witch");
    if (witches.length === 0) {
      resolveNightDeaths();
      return;
    }
    state.view = "handoff";
    state.handoff = {
      title: "请把手机交给「女巫」。",
      hint: "",
      action: "我是「女巫」，看下去",
      next: "night-witch",
    };
  }

  function resolveNightDeaths() {
    const deaths = [];
    if (state.wolfTarget != null && !state.savedTonight) {
      const p = state.players[state.wolfTarget];
      if (p && p.alive) deaths.push({ id: p.id, reason: "kill" });
    }
    if (state.poisonTarget != null) {
      const p = state.players[state.poisonTarget];
      if (p && p.alive && !deaths.some((d) => d.id === p.id)) {
        deaths.push({ id: p.id, reason: "poison" });
      }
    }
    state.pendingDeaths = deaths;
    applyDeathsAndMaybeHunter("night");
  }

  function applyDeathsAndMaybeHunter(source) {
    const hunterDeath = state.pendingDeaths.find((d) => {
      const p = state.players[d.id];
      return p && p.role === "hunter" && (d.reason === "kill" || d.reason === "exile" || d.reason === "poison");
    });
    state.pendingDeaths.forEach((d) => {
      if (state.players[d.id]) state.players[d.id].alive = false;
    });
    if (hunterDeath && !state.hunterShot) {
      state.hunterPending = hunterDeath.id;
      state.hunterReason = hunterDeath.reason;
      state.hunterPick = undefined;
      const hunter = state.players[hunterDeath.id];
      state.view = "handoff";
      state.handoff = {
        title: "请把手机交给「" + hunter.name + "」。",
        hint: "",
        action: "我是「" + hunter.name + "」，看下去",
        next: "hunter-shot",
        after: source,
      };
      render();
      return;
    }
    finishDeaths(source);
  }

  function finishDeaths(source) {
    if (source === "night") {
      const names = state.pendingDeaths.map((d) => state.players[d.id].name);
      if (names.length === 0) state.dayLines = ["夜晚结束。今晚没有人出局。"];
      else state.dayLines = ["夜晚结束。出局的是「" + names.join("」「") + "」。"];
      const win = winnerOf(state.players);
      if (win) {
        showEnd(win);
        return;
      }
      state.view = "day";
      render();
      return;
    }
    const win = winnerOf(state.players);
    if (win) {
      showEnd(win);
      return;
    }
    state.view = "day-after-vote";
    render();
  }

  function startVote() {
    const voters = living(state.players);
    state.votes = {};
    state.voteAt = 0;
    const p = voters[0];
    state.view = "handoff";
    state.handoff = {
      title: "请把手机交给「" + p.name + "」。",
      hint: "",
      action: "我是「" + p.name + "」，看下去",
      next: "vote",
    };
  }

  function afterVoteHandoff() {
    const voters = living(state.players);
    const next = state.voteAt + 1;
    if (next < voters.length) {
      state.voteAt = next;
      const p = voters[next];
      state.view = "handoff";
      state.handoff = {
        title: "请把手机交给「" + p.name + "」。",
        hint: "投票放逐。得票多的人出局；平票或大家都弃权，就没有人出局。",
        action: "我是「" + p.name + "」，看下去",
        next: "vote",
      };
      return;
    }
    resolveVotes();
  }

  function resolveVotes() {
    const counts = {};
    let abstain = 0;
    Object.keys(state.votes).forEach((key) => {
      const val = state.votes[key];
      if (val == null) abstain += 1;
      else counts[val] = (counts[val] || 0) + 1;
    });
    const ranked = Object.keys(counts)
      .map((id) => ({ id: Number(id), n: counts[id] }))
      .sort((a, b) => b.n - a.n);
    let exiled = null;
    if (ranked.length > 0 && (ranked.length === 1 || ranked[0].n > ranked[1].n)) {
      exiled = ranked[0].id;
    }
    if (exiled == null) {
      state.dayLines = ["这一轮没有人被放逐。"];
      const win = winnerOf(state.players);
      if (win) {
        showEnd(win);
        return;
      }
      state.view = "day-after-vote";
      return;
    }
    const target = state.players[exiled];
    state.dayLines = ["放逐了「" + target.name + "」。"];
    state.pendingDeaths = [{ id: exiled, reason: "exile" }];
    applyDeathsAndMaybeHunter("day");
  }

  function showEnd(winner) {
    state.view = "end";
    state.winner = winner;
    render();
  }

  function onHandoff() {
    state.view = state.handoff.next;
    render();
  }

  function setCount(n) {
    state.n = n;
    const next = [];
    for (let i = 0; i < n; i++) {
      next.push(state.names[i] || "玩家" + (i + 1));
    }
    state.names = next;
    render();
  }

  function renderHandoff() {
    els.app.innerHTML =
      '<section class="handoff">' +
      '<p class="handoff-title">' +
      escapeHtml(state.handoff.title) +
      "</p>" +
      (state.handoff.hint ? '<p class="lead">' + escapeHtml(state.handoff.hint) + "</p>" : "") +
      '<div class="center-actions"><button type="button" class="btn-primary" id="btn-go">' +
      escapeHtml(state.handoff.action) +
      "</button></div>" +
      "</section>";
    els.app.querySelector("#btn-go").addEventListener("click", onHandoff);
  }

  function hideThen(next) {
    state.view = "handoff-done";
    state.handoffDone = next;
    render();
  }

  function playerButtons(candidates, extra, selectedId) {
    const buttons = candidates
      .map((p) => {
        const on = selectedId != null && p.id === selectedId;
        return (
          '<button type="button" class="pick-btn" data-id="' +
          p.id +
          '" aria-pressed="' +
          (on ? "true" : "false") +
          '">' +
          escapeHtml(p.name) +
          "</button>"
        );
      })
      .join("");
    return '<div class="picker">' + buttons + (extra || "") + "</div>";
  }

  function confirmBackBtn() {
    return '<div class="center-actions"><button type="button" class="btn-primary" id="btn-done">看完了，交回</button></div>';
  }

  function bindPicks(onPick) {
    els.app.querySelectorAll(".pick-btn[data-id]").forEach((btn) => {
      btn.addEventListener("click", () => onPick(Number(btn.getAttribute("data-id"))));
    });
  }

  function renderSetup() {
    const counts = [6, 7, 8]
      .map((n) => {
        const on = state.n === n ? "true" : "false";
        return (
          '<button type="button" class="mode-btn" data-count="' +
          n +
          '" aria-pressed="' +
          on +
          '">' +
          n +
          " 人</button>"
        );
      })
      .join("");
    const inputs = [];
    for (let i = 0; i < state.n; i++) {
      inputs.push(
        '<label class="name-row">称呼 ' +
          (i + 1) +
          '<input type="text" maxlength="12" data-name="' +
          i +
          '" value="' +
          escapeHtml(state.names[i] || "") +
          '"></label>'
      );
    }
    els.app.innerHTML =
      '<section id="setup">' +
      '<p class="lead">同一部手机，传给下一位看。先各自看一次身份，看完交回再传。不要让下一个人看见你的屏幕。</p>' +
      '<div class="modes" role="group" aria-label="人数">' +
      counts +
      "</div>" +
      '<div class="name-list">' +
      inputs.join("") +
      "</div>" +
      '<div class="center-actions"><button type="button" class="btn-primary" id="btn-start">开始发身份</button></div>' +
      "</section>";
    els.app.querySelectorAll("[data-count]").forEach((btn) => {
      btn.addEventListener("click", () => setCount(Number(btn.getAttribute("data-count"))));
    });
    els.app.querySelectorAll("[data-name]").forEach((input) => {
      input.addEventListener("input", () => {
        const i = Number(input.getAttribute("data-name"));
        state.names[i] = input.value;
      });
    });
    els.app.querySelector("#btn-start").addEventListener("click", () => {
      deal();
      render();
    });
  }

  function renderHandoffDone() {
    els.app.innerHTML =
      '<section class="handoff">' +
      '<div class="center-actions"><button type="button" class="btn-primary" id="btn-done">看完了，交回</button></div>' +
      "</section>";
    els.app.querySelector("#btn-done").addEventListener("click", () => {
      const next = state.handoffDone;
      state.handoffDone = null;
      next();
    });
  }

  function renderReveal() {
    const p = state.players[state.revealAt];
    els.app.innerHTML =
      '<section class="handoff">' +
      '<p class="role-card">你的身份是「' +
      ROLE_LABEL[p.role] +
      "」。</p>" +
      '<div class="center-actions"><button type="button" class="btn-primary" id="btn-done">看完了，交回</button></div>' +
      "</section>";
    els.app.querySelector("#btn-done").addEventListener("click", () => {
      afterRevealHandoff();
      render();
    });
  }

  function renderNightWolf() {
    const targets = living(state.players);
    const chosen = state.wolfTarget;
    els.app.innerHTML =
      "<section>" +
      '<p class="lead">两名狼人一起看，商量刀一个人。</p>' +
      playerButtons(targets, "", chosen) +
      (chosen != null ? confirmBackBtn() : "") +
      "</section>";
    bindPicks((id) => {
      state.wolfTarget = id;
      renderNightWolf();
    });
    const done = els.app.querySelector("#btn-done");
    if (done) {
      done.addEventListener("click", () => {
        goNightSeer();
        render();
      });
    }
  }

  function renderNightSeer() {
    const seer = livingByRole(state.players, "seer")[0];
    const others = living(state.players).filter((pl) => pl.id !== seer.id);
    els.app.innerHTML =
      '<section id="seer-panel">' +
      '<p class="lead">点一个人查验。结果只说是不是狼人。</p>' +
      playerButtons(others) +
      "</section>";
    bindPicks((id) => {
      const pl = state.players[id];
      const line = pl.role === "wolf" ? "是狼人" : "不是狼人";
      els.app.innerHTML =
        '<section class="handoff">' +
        '<p class="role-card">' +
        line +
        "</p>" +
        '<div class="center-actions"><button type="button" class="btn-primary" id="btn-done">看完了，交回</button></div>' +
        "</section>";
      els.app.querySelector("#btn-done").addEventListener("click", () => {
        goNightWitch();
        render();
      });
    });
  }

  function renderNightWitch() {
    const killed =
      state.wolfTarget != null && state.players[state.wolfTarget].alive
        ? state.players[state.wolfTarget]
        : null;
    const killLine = killed ? "今晚被刀的是「" + killed.name + "」。" : "今晚没有人被刀。";
    const saveBtn = state.witchSave && killed
      ? '<button type="button" class="pick-btn" id="btn-save">用解药</button>'
      : (state.witchSave ? "" : '<button type="button" class="pick-btn" id="btn-save" disabled>已经用过</button>');
    const poisonBtn = state.witchPoison
      ? '<button type="button" class="pick-btn" id="btn-poison">用毒药</button>'
      : '<button type="button" class="pick-btn" id="btn-poison" disabled>已经用过</button>';
    els.app.innerHTML =
      "<section>" +
      '<p class="lead">' +
      escapeHtml(killLine) +
      "</p>" +
      '<div class="picker">' +
      saveBtn +
      poisonBtn +
      '<button type="button" class="pick-btn" id="btn-skip">今晚不用</button>' +
      "</div>" +
      "</section>";

    const afterChoice = () => {
      hideThen(() => {
        resolveNightDeaths();
        if (state.view !== "handoff" && state.view !== "end" && state.view !== "day") render();
      });
    };
    const saveEl = els.app.querySelector("#btn-save");
    if (saveEl && !saveEl.disabled) {
      saveEl.addEventListener("click", () => {
        state.savedTonight = true;
        state.witchSave = 0;
        afterChoice();
      });
    }
    const poisonEl = els.app.querySelector("#btn-poison");
    if (poisonEl && !poisonEl.disabled) {
      poisonEl.addEventListener("click", () => {
        const witch = livingByRole(state.players, "witch")[0];
        showPoison(witch);
      });
    }
    els.app.querySelector("#btn-skip").addEventListener("click", afterChoice);
  }

  function showPoison(witch) {
    const targets = living(state.players).filter((pl) => pl.id !== witch.id);
    const chosen = state.poisonTarget;
    els.app.innerHTML =
      "<section>" +
      '<p class="lead">请选择要下毒的人。</p>' +
      playerButtons(targets, "", chosen) +
      (chosen != null ? confirmBackBtn() : "") +
      "</section>";
    bindPicks((id) => {
      state.poisonTarget = id;
      showPoison(witch);
    });
    const done = els.app.querySelector("#btn-done");
    if (done) {
      done.addEventListener("click", () => {
        state.witchPoison = 0;
        hideThen(() => {
          resolveNightDeaths();
          if (state.view !== "handoff" && state.view !== "end" && state.view !== "day") render();
        });
      });
    }
  }

  function renderHunter() {
    const targets = living(state.players);
    const hasPick = state.hunterPick !== undefined;
    const noShot = state.hunterPick === null;
    const extra =
      '<button type="button" class="btn-text" id="btn-no-shot" aria-pressed="' +
      (noShot ? "true" : "false") +
      '">不开枪</button>';
    els.app.innerHTML =
      "<section>" +
      '<p class="lead">你是猎人，可以开一枪。</p>' +
      playerButtons(targets, extra, noShot ? undefined : state.hunterPick) +
      (hasPick ? confirmBackBtn() : "") +
      "</section>";
    const after = state.handoff.after;
    const finishNightLines = () => {
      const names = state.pendingDeaths.map((d) => state.players[d.id].name);
      if (names.length === 0) state.dayLines = ["夜晚结束。今晚没有人出局。"];
      else state.dayLines = ["夜晚结束。出局的是「" + names.join("」「") + "」。"];
    };
    const done = (shotId) => {
      state.hunterShot = true;
      state.hunterPending = null;
      if (shotId != null) {
        const pl = state.players[shotId];
        pl.alive = false;
        state.pendingDeaths.push({ id: shotId, reason: "shot" });
        if (after !== "night") {
          state.dayLines = (state.dayLines || []).concat(["「" + pl.name + "」出局了。"]);
        }
      }
      if (after === "night") {
        finishNightLines();
        const win = winnerOf(state.players);
        if (win) {
          showEnd(win);
          return;
        }
        state.view = "day";
        render();
        return;
      }
      const win = winnerOf(state.players);
      if (win) {
        showEnd(win);
        return;
      }
      state.view = "day-after-vote";
      render();
    };
    bindPicks((id) => {
      state.hunterPick = id;
      renderHunter();
    });
    els.app.querySelector("#btn-no-shot").addEventListener("click", () => {
      state.hunterPick = null;
      renderHunter();
    });
    const back = els.app.querySelector("#btn-done");
    if (back) back.addEventListener("click", () => done(state.hunterPick));
  }

  function renderDay() {
    els.app.innerHTML =
      "<section>" +
      '<p class="lead">' +
      state.dayLines.map(escapeHtml).join("<br>") +
      "</p>" +
      '<p class="lead">白天。先一起商量，再投票。</p>' +
      '<div class="center-actions"><button type="button" class="btn-primary" id="btn-vote">开始投票</button></div>' +
      "</section>";
    els.app.querySelector("#btn-vote").addEventListener("click", () => {
      startVote();
      render();
    });
  }

  function renderDayAfterVote() {
    els.app.innerHTML =
      "<section>" +
      '<p class="lead">' +
      state.dayLines.map(escapeHtml).join("<br>") +
      "</p>" +
      '<div class="center-actions"><button type="button" class="btn-primary" id="btn-night">进入夜晚</button></div>' +
      "</section>";
    els.app.querySelector("#btn-night").addEventListener("click", () => {
      state.night += 1;
      startNight();
      render();
    });
  }

  function renderVote() {
    const voters = living(state.players);
    const voter = voters[state.voteAt];
    const targets = voters.filter((pl) => pl.id !== voter.id);
    els.app.innerHTML =
      "<section>" +
      '<p class="lead">投票放逐。得票多的人出局；平票或大家都弃权，就没有人出局。</p>' +
      playerButtons(targets, '<button type="button" class="btn-text" id="btn-abstain">弃权</button>') +
      "</section>";
    bindPicks((id) => {
      state.votes[voter.id] = id;
      afterVoteHandoff();
      render();
    });
    els.app.querySelector("#btn-abstain").addEventListener("click", () => {
      state.votes[voter.id] = null;
      afterVoteHandoff();
      render();
    });
  }

  function playAgain() {
    const n = state.n;
    const names = state.names.slice();
    state.n = n;
    state.names = names;
    state.witchSave = 1;
    state.witchPoison = 1;
    state.hunterShot = false;
    state.night = 1;
    state.wolfTarget = null;
    state.savedTonight = false;
    state.poisonTarget = null;
    state.pendingDeaths = [];
    state.hunterPending = null;
    state.dayLines = [];
    deal();
    render();
  }

  function renderEnd() {
    const list = state.players
      .map((pl) => {
        const mark = pl.alive ? "" : "（已出局）";
        return "<li>" + escapeHtml(pl.name) + " · " + ROLE_LABEL[pl.role] + mark + "</li>";
      })
      .join("");
    els.app.innerHTML =
      '<section id="done"><div class="result-card">' +
      "<h2>" +
      endTitle(state.winner) +
      "</h2>" +
      '<p class="comment">' +
      endComment(state.winner) +
      "</p>" +
      '<ul class="role-reveal">' +
      list +
      "</ul>" +
      '<div class="center-actions">' +
      '<button type="button" class="btn-text" id="btn-again">再来一局</button>' +
      '<a class="btn-text" href="index.html">回首页</a>' +
      "</div></div></section>";
    els.app.querySelector("#btn-again").addEventListener("click", playAgain);
  }

  function render() {
    const view = state.view;
    if (view === "setup") return renderSetup();
    if (view === "handoff") return renderHandoff();
    if (view === "handoff-done") return renderHandoffDone();
    if (view === "reveal") return renderReveal();
    if (view === "night-wolf") return renderNightWolf();
    if (view === "night-seer") return renderNightSeer();
    if (view === "night-witch") return renderNightWitch();
    if (view === "hunter-shot") return renderHunter();
    if (view === "day") return renderDay();
    if (view === "day-after-vote") return renderDayAfterVote();
    if (view === "vote") return renderVote();
    if (view === "end") return renderEnd();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { roleSet, winnerOf, ROLE_LABEL, shuffle };
  }

  if (els.app) newGame();
})();
