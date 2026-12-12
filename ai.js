(() => {
  "use strict";

  const API_KEY = "pocket-python-local";
  const $ = (selector) => document.querySelector(selector);
  const chat = $("#ai-chat");
  const form = $("#ai-form");
  const promptBox = $("#ai-prompt");
  const sendButton = $("#ai-send");
  const endpointInput = $("#ai-endpoint");
  const status = $("#ai-connection-status");
  const messages = [
    {
      role: "system",
      content: "You are an expert Python programming assistant inside Pocket Python AI Studio. Help users write, understand, debug, and improve Python. Be accurate and practical. When asked for code, provide complete runnable Python in fenced code blocks. Explain assumptions and errors clearly. Do not claim code was executed unless the user ran it."
    }
  ];

  function addText(parent, text, className) {
    const node = document.createElement("div");
    node.className = className || "";
    node.textContent = text;
    parent.append(node);
    return node;
  }

  function addCodeBlock(parent, source, language) {
    const block = document.createElement("div");
    block.className = "ai-code-block";
    const bar = document.createElement("div");
    bar.className = "ai-code-bar";
    const label = document.createElement("span");
    label.textContent = language || "code";
    const actions = document.createElement("div");
    actions.className = "ai-code-actions";

    const copy = document.createElement("button");
    copy.type = "button";
    copy.textContent = "Copy code";
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(source);
        copy.textContent = "Copied";
        setTimeout(() => copy.textContent = "Copy code", 1400);
      } catch {
        copy.textContent = "Clipboard unavailable";
      }
    });

    const use = document.createElement("button");
    use.type = "button";
    use.className = "use-code-button";
    use.textContent = "Send to editor";
    use.addEventListener("click", () => {
      const editor = $("#code-editor");
      if (!editor) return;
      const playgroundNav = document.querySelector('[data-view="playground"]');
      if (playgroundNav) playgroundNav.click();
      editor.value = source;
      editor.dispatchEvent(new Event("input", { bubbles: true }));
      editor.focus();
      status.textContent = "Code sent to the Python editor.";
    });

    actions.append(copy, use);
    bar.append(label, actions);
    const pre = document.createElement("pre");
    const code = document.createElement("code");
    code.textContent = source;
    pre.append(code);
    block.append(bar, pre);
    parent.append(block);
  }

  function renderAnswer(container, text) {
    const parts = text.split(/(```[\s\S]*?```)/g);
    for (const part of parts) {
      if (part.startsWith("```") && part.endsWith("```")) {
        const match = part.match(/^```([^\n]*)\n?([\s\S]*?)```$/);
        addCodeBlock(container, match ? match[2].replace(/\n$/, "") : part, match ? match[1].trim() : "code");
      } else if (part.trim()) {
        addText(container, part.trim(), "ai-answer-text");
      }
    }
  }

  function addMessage(role, text) {
    const item = document.createElement("article");
    item.className = "ai-message " + role;
    const heading = document.createElement("b");
    heading.textContent = role === "user" ? "You" : "Qwen";
    const body = document.createElement("div");
    body.className = "ai-message-body";
    if (role === "user") body.textContent = text;
    else renderAnswer(body, text);
    item.append(heading, body);
    chat.append(item);
    chat.scrollTop = chat.scrollHeight;
    return item;
  }

  async function checkConnection() {
    const endpoint = endpointInput.value.trim();
    const healthUrl = endpoint.replace(/\/v1\/chat\/completions\/?$/, "/health");
    try {
      const response = await fetch(healthUrl, { method: "GET" });
      if (!response.ok) throw new Error("HTTP " + response.status);
      status.textContent = "Local Qwen server connected.";
      status.dataset.state = "ready";
      return true;
    } catch {
      status.textContent = "Waiting for the local AI server at " + healthUrl;
      status.dataset.state = "offline";
      return false;
    }
  }

  async function sendMessage(event) {
    event.preventDefault();
    const prompt = promptBox.value.trim();
    if (!prompt || sendButton.disabled) return;
    const endpoint = endpointInput.value.trim();
    if (!/^https?:\/\//i.test(endpoint)) {
      status.textContent = "Enter a valid local server URL.";
      return;
    }

    promptBox.value = "";
    addMessage("user", prompt);
    messages.push({ role: "user", content: prompt });
    sendButton.disabled = true;
    sendButton.textContent = "Thinking…";
    status.textContent = "Sending request to local Qwen…";

    const pending = addMessage("assistant", "Generating response…");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + API_KEY },
        body: JSON.stringify({
          messages,
          temperature: 0.2,
          max_tokens: 1200,
          stream: false
        })
      });
      if (!response.ok) {
        const detail = await response.text();
        throw new Error("AI server returned HTTP " + response.status + ": " + detail.slice(0, 500));
      }
      const data = await response.json();
      const answer = data.choices?.[0]?.message?.content;
      if (typeof answer !== "string" || !answer.trim()) throw new Error("The server returned an empty response.");
      messages.push({ role: "assistant", content: answer });
      pending.remove();
      addMessage("assistant", answer);
      status.textContent = "Response received from the local model.";
    } catch (error) {
      pending.remove();
      messages.pop();
      addMessage("assistant", "I could not reach the local AI server. " + error.message + "\n\nMake sure llama-server is running in Termux on 127.0.0.1:8080.");
      status.textContent = "AI connection failed.";
    } finally {
      sendButton.disabled = false;
      sendButton.textContent = "Send";
      promptBox.focus();
    }
  }

  form.addEventListener("submit", sendMessage);
  $("#ai-clear-chat").addEventListener("click", () => {
    messages.splice(1);
    chat.replaceChildren();
    addMessage("assistant", "Chat cleared. What Python task are we working on?");
  });
  endpointInput.addEventListener("change", checkConnection);
  checkConnection();
})();
