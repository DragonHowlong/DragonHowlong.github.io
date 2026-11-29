(() => {
  const DEFAULT_REPLY =
    "对话还没有接入，也没有连接任何模型，所以暂时不能真正回答。你这边写下的内容只会显示在这页上。";
  const REPLIES = {
    "这是什么网站？":
      "这是我的个人站点，用来放现在能玩的小东西。对话还没有接入，也不能真正回答。",
    "有什么可以玩？":
      "现在可以玩七样：测试题，和朋友一起测默契；默契树，挂上你的“好朋友”；一起按，一部手机看谁按得齐；翻一翻，十二张纸牌配成对；狼人杀，六到八人一部手机传看；扑克，五张比大小不下注；国际象棋，按标准规则两人对弈。测试题和默契树点卡片或顶栏就能打开，其余五样点首页卡片就能玩。",
    "默契树是什么？":
      "默契树是这个站点上的一个小游戏：把关于你的题挂上树，请朋友来认一认。副题是「挂上你的“好朋友”」。点卡片或顶栏就能打开。",
  };

  const els = {
    body: document.body,
    hero: document.getElementById("hero"),
    transcript: document.getElementById("transcript"),
    composer: document.getElementById("composer"),
    prompt: document.getElementById("prompt"),
    send: document.getElementById("btn-send"),
    chips: document.getElementById("chips"),
    play: document.getElementById("play"),
    home: document.getElementById("btn-home"),
    newChat: document.getElementById("btn-new-chat"),
  };

  /** @type {{role: "user"|"assistant"|"pending"; text: string}[]} */
  let messages = [];

  function isChatting() {
    return messages.length > 0;
  }

  function resizePrompt() {
    const el = els.prompt;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  }

  function updateSend() {
    els.send.disabled = !els.prompt.value.trim();
  }

  function render() {
    const chatting = isChatting();
    els.body.classList.toggle("is-chatting", chatting);
    els.hero.hidden = chatting;
    els.chips.hidden = chatting;
    els.play.hidden = chatting;
    els.newChat.hidden = !chatting;
    els.transcript.hidden = !chatting;
    els.transcript.replaceChildren();

    for (const msg of messages) {
      const bubble = document.createElement("div");
      const kind = msg.role === "user" ? "user" : "assistant";
      bubble.className = "bubble bubble-" + kind;
      if (msg.role === "pending") {
        bubble.classList.add("bubble-pending");
        bubble.textContent = "请稍等…";
      } else {
        bubble.textContent = msg.text;
      }
      els.transcript.appendChild(bubble);
    }

    if (chatting) {
      const last = els.transcript.lastElementChild;
      if (last) last.scrollIntoView({ block: "end", behavior: "smooth" });
    }
  }

  function resetChat() {
    messages = [];
    els.prompt.value = "";
    resizePrompt();
    updateSend();
    render();
    els.prompt.focus();
  }

  function replyFor(text) {
    return Object.prototype.hasOwnProperty.call(REPLIES, text) ? REPLIES[text] : DEFAULT_REPLY;
  }

  function sendText(text) {
    const value = String(text || "").trim();
    if (!value) return;
    messages.push({ role: "user", text: value });
    messages.push({ role: "pending", text: "" });
    els.prompt.value = "";
    resizePrompt();
    updateSend();
    render();

    window.setTimeout(() => {
      const idx = messages.findIndex((m) => m.role === "pending");
      if (idx >= 0) {
        messages.splice(idx, 1, { role: "assistant", text: replyFor(value) });
      } else {
        messages.push({ role: "assistant", text: replyFor(value) });
      }
      render();
    }, 320);
  }

  els.prompt.addEventListener("input", () => {
    resizePrompt();
    updateSend();
  });

  els.prompt.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      els.composer.requestSubmit();
    }
  });

  els.composer.addEventListener("submit", (event) => {
    event.preventDefault();
    sendText(els.prompt.value);
  });

  els.chips.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-fill]");
    if (!btn) return;
    sendText(btn.getAttribute("data-fill"));
  });

  els.home.addEventListener("click", resetChat);
  els.newChat.addEventListener("click", resetChat);

  updateSend();
  render();
})();
