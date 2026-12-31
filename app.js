(() => {
  // Set this to the deployed Worker URL before publishing. Leave empty until then.
  const CHAT_WORKER_URL = "https://dragonhowlong-chat.dragonhowlong.workers.dev/";
  const FAIL_REPLY = "这次没有得到回答，请稍后再试。";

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

  function historyForRequest() {
    return messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({ role: m.role, content: m.text }));
  }

  function finishPending(text) {
    const idx = messages.findIndex((m) => m.role === "pending");
    if (idx >= 0) {
      messages.splice(idx, 1, { role: "assistant", text });
    } else {
      messages.push({ role: "assistant", text });
    }
    render();
  }

  async function askWorker() {
    if (!CHAT_WORKER_URL) {
      finishPending("对话接口还没接上。");
      return;
    }
    try {
      const res = await fetch(CHAT_WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: historyForRequest() }),
      });
      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      const reply = data && typeof data.reply === "string" ? data.reply.trim() : "";
      if (!res.ok || !reply) {
        const err = data && typeof data.error === "string" ? data.error.trim() : "";
        finishPending(err || FAIL_REPLY);
        return;
      }
      finishPending(reply);
    } catch {
      finishPending("对话接口暂时连不上。");
    }
  }

  function sendText(text) {
    const value = String(text || "").trim();
    if (!value) return;
    if (messages.some((m) => m.role === "pending")) return;
    messages.push({ role: "user", text: value });
    messages.push({ role: "pending", text: "" });
    els.prompt.value = "";
    resizePrompt();
    updateSend();
    render();
    askWorker();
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
