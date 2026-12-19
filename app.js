/**
 * UI Controller connecting index.html with ChatbotEngine.
 */
(function () {
  const Engine = window.ChatbotEngine;

  // DOM References
  const chatMessages = document.getElementById("chatMessages");
  const chatForm = document.getElementById("chatForm");
  const userInput = document.getElementById("userInput");
  const sendBtn = document.getElementById("sendBtn");
  const clearChatBtn = document.getElementById("clearChatBtn");
  const endChatBtn = document.getElementById("endChatBtn");
  const continueChatBtn = document.getElementById("continueChatBtn");
  const newChatBtn = document.getElementById("newChatBtn");
  const exportTranscriptBtn = document.getElementById("exportTranscriptBtn");
  const sessionEndedBanner = document.getElementById("sessionEndedBanner");
  const sessionSummaryText = document.getElementById("sessionSummaryText");

  const modeBadge = document.getElementById("modeBadge");
  const modeLabel = document.getElementById("modeLabel");
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const workflowPanel = document.getElementById("workflowPanel");
  const toggleWorkflowBtn = document.getElementById("toggleWorkflowBtn");
  const closeWorkflowBtn = document.getElementById("closeWorkflowBtn");

  // Metrics
  const metricHelpful = document.getElementById("metricHelpful");
  const metricLearned = document.getElementById("metricLearned");
  const metricKbCount = document.getElementById("metricKbCount");

  // Modal Elements
  const settingsModal = document.getElementById("settingsModal");
  const openSettingsBtn = document.getElementById("openSettingsBtn");
  const closeSettingsBtn = document.getElementById("closeSettingsBtn");
  const engineSelect = document.getElementById("engineSelect");
  const externalApiFields = document.getElementById("externalApiFields");
  const apiEndpointGroup = document.getElementById("apiEndpointGroup");
  const apiEndpointInput = document.getElementById("apiEndpointInput");
  const apiModelInput = document.getElementById("apiModelInput");
  const apiKeyInput = document.getElementById("apiKeyInput");
  const systemPromptInput = document.getElementById("systemPromptInput");
  const saveModelSettingsBtn = document.getElementById("saveModelSettingsBtn");

  const addKbForm = document.getElementById("addKbForm");
  const kbTitleInput = document.getElementById("kbTitleInput");
  const kbKeywordsInput = document.getElementById("kbKeywordsInput");
  const kbAnswerInput = document.getElementById("kbAnswerInput");
  const kbList = document.getElementById("kbList");

  const learningSummary = document.getElementById("learningSummary");
  const learnedQaList = document.getElementById("learnedQaList");
  const exportDataBtn = document.getElementById("exportDataBtn");
  const resetLearningBtn = document.getElementById("resetLearningBtn");
  const toastEl = document.getElementById("toast");

  // State
  let messages = [];
  let isBusy = false;
  let sessionEnded = false;
  let toastTimer = null;

  const STARTER_PROMPTS = [
    "How does the 8-step chatbot workflow work?",
    "How do I deploy to GitHub Pages?",
    "How do I run this in VS Code?",
    "What is RAG and Information Retrieval?",
    "Calculate (25 + 15) * 4"
  ];

  // Safe HTML escaping + lightweight Markdown formatter
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function formatMarkdown(raw) {
    let text = escapeHtml(raw);

    // Code blocks ```lang ... ```
    text = text.replace(/```[\w-]*\n([\s\S]*?)```/g, (_, code) => {
      return `<pre><code>${code.trim()}</code></pre>`;
    });

    // Split around <pre> blocks so inline formatting doesn't touch code blocks
    const parts = text.split(/(<pre><code>[\s\S]*?<\/code><\/pre>)/g);
    const rendered = parts.map((part) => {
      if (part.startsWith("<pre><code>")) return part;

      // Inline code
      let p = part.replace(/`([^`]+)`/g, "<code>$1</code>");
      // Bold
      p = p.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      // Italic
      p = p.replace(/\*([^*]+)\*/g, "<em>$1</em>");

      // Paragraphs & simple lists
      const lines = p.split("\n");
      let html = "";
      let inList = false;

      for (const line of lines) {
        const trimmed = line.trim();
        if (/^[-•]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
          if (!inList) {
            html += "<ul>";
            inList = true;
          }
          const cleanItem = trimmed.replace(/^([-•]|\d+\.)\s+/, "");
          html += `<li>${cleanItem}</li>`;
        } else {
          if (inList) {
            html += "</ul>";
            inList = false;
          }
          if (trimmed.length > 0) {
            html += `<p>${trimmed}</p>`;
          }
        }
      }
      if (inList) html += "</ul>";
      return html;
    });

    return rendered.join("");
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2600);
  }

  function updateStep(stepNum, state, detail) {
    const stepEl = document.querySelector(`.wf-step[data-step="${stepNum}"]`);
    if (!stepEl) return;
    const statusEl = stepEl.querySelector(".wf-status");
    const detailEl = document.getElementById(`wfDetail${stepNum}`);

    stepEl.classList.toggle("active", state === "active");
    if (statusEl) {
      statusEl.textContent = state === "active" ? "Running" : state;
    }
    if (detailEl && detail !== undefined) {
      detailEl.textContent = detail;
    }
  }

  function refreshMetrics() {
    const learning = Engine.loadLearning();
    const kbEntries = Engine.getAllKbEntries();
    metricHelpful.textContent = learning.helpfulCount;
    metricLearned.textContent = learning.learnedQa.length;
    metricKbCount.textContent = kbEntries.length;

    updateStep(
      7,
      learning.learnedQa.length || learning.helpfulCount || learning.unhelpfulCount ? "active-ready" : "Ready",
      `${learning.helpfulCount} helpful · ${learning.unhelpfulCount} flagged · ${learning.learnedQa.length} learned Q&A.`
    );
    const step7El = document.querySelector('.wf-step[data-step="7"] .wf-status');
    if (step7El) step7El.textContent = learning.learnedQa.length > 0 ? "Learning" : "Ready";
  }

  function refreshSessionStatus() {
    const count = messages.length;
    const statusText = sessionEnded ? "Ended" : "Active";
    updateStep(8, sessionEnded ? "done" : "Ready", `Session ${statusText.toLowerCase()} · ${count} message(s) exchanged.`);
    const statusEl = document.querySelector('.wf-step[data-step="8"] .wf-status');
    if (statusEl) statusEl.textContent = statusText;
  }

  function refreshModeBadge() {
    const settings = Engine.loadSettings();
    const isExternal = settings.engine !== "local" && Boolean(settings.apiKey.trim());
    if (isExternal) {
      modeLabel.textContent = settings.engine === "gemini" ? "Gemini API" : "Custom LLM";
    } else {
      modeLabel.textContent = "Local NLP";
    }
  }

  function renderWelcome() {
    chatMessages.innerHTML = "";
    const card = document.createElement("div");
    card.className = "welcome-card";
    card.innerHTML = `
      <svg viewBox="0 0 64 64" width="60" height="60" fill="none" aria-hidden="true">
        <line x1="32" y1="6" x2="32" y2="15" stroke="#0f2b5b" stroke-width="4" stroke-linecap="round"/>
        <circle cx="32" cy="5" r="4" fill="#22d3ee"/>
        <rect x="10" y="15" width="44" height="36" rx="12" fill="#0f2b5b"/>
        <rect x="16" y="21" width="32" height="24" rx="7" fill="#1e3a8a"/>
        <circle cx="24" cy="31" r="4" fill="#a5f3fc"/>
        <circle cx="40" cy="31" r="4" fill="#a5f3fc"/>
        <path d="M25 39c2.5 3 11.5 3 14 0" stroke="#a5f3fc" stroke-width="3" stroke-linecap="round"/>
      </svg>
      <h2>Hello! How can I help you today?</h2>
      <p>
        I'm an interactive AI Chatbot built around the <strong>8-step workflow</strong>.
        Send a message or try a starter prompt below to watch every step run live.
      </p>
      <div class="starter-chips" id="starterChips"></div>
    `;
    const chipsContainer = card.querySelector("#starterChips");
    for (const prompt of STARTER_PROMPTS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "starter-chip";
      btn.textContent = prompt;
      btn.addEventListener("click", () => {
        userInput.value = prompt;
        handleSend();
      });
      chipsContainer.appendChild(btn);
    }
    chatMessages.appendChild(card);
  }

  function removeWelcome() {
    const welcome = chatMessages.querySelector(".welcome-card");
    if (welcome) welcome.remove();
  }

  function appendUserBubble(text) {
    removeWelcome();
    const row = document.createElement("div");
    row.className = "msg-row user";
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    row.innerHTML = `
      <div class="msg-bubble">${formatMarkdown(text)}</div>
      <div class="msg-meta"><span>${time}</span></div>
    `;
    chatMessages.appendChild(row);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function appendTypingBubble() {
    const row = document.createElement("div");
    row.className = "msg-row bot";
    row.id = "typingIndicator";
    row.innerHTML = `
      <div class="msg-bubble">
        <div class="typing-dots" aria-label="Thinking">
          <span></span><span></span><span></span>
        </div>
      </div>
    `;
    chatMessages.appendChild(row);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return row;
  }

  function appendBotBubble(result, originalQuestion) {
    const row = document.createElement("div");
    row.className = "msg-row bot";
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    const diagramHtml = result.diagramSvg
      ? `<div class="workflow-svg-card">${result.diagramSvg}</div>`
      : "";

    row.innerHTML = `
      <div class="msg-bubble">
        ${formatMarkdown(result.text)}
        ${diagramHtml}
      </div>
      <div class="msg-meta">
        <span>${time}</span>
        <span class="meta-tag">${escapeHtml(result.intent)}</span>
        <span class="meta-tag">${escapeHtml(result.engineLabel)}</span>
        <span>${result.latencyMs}ms</span>
        <div class="feedback-bar">
          <button type="button" class="fb-btn" data-rating="up" title="Helpful answer">👍 Helpful</button>
          <button type="button" class="fb-btn" data-rating="down" title="Improve this answer">👎 Improve</button>
        </div>
      </div>
    `;

    const upBtn = row.querySelector('[data-rating="up"]');
    const downBtn = row.querySelector('[data-rating="down"]');
    let feedbackSaved = false;

    upBtn.addEventListener("click", () => {
      if (feedbackSaved) return;
      feedbackSaved = true;
      upBtn.classList.add("active-up");
      downBtn.disabled = true;
      Engine.recordFeedback({
        rating: "up",
        question: originalQuestion,
        answer: result.text,
        matchedIds: result.matchedIds
      });
      refreshMetrics();
      showToast("Thanks! Step 7 reinforced this response.");
    });

    downBtn.addEventListener("click", () => {
      if (row.querySelector(".teach-box")) return;
      downBtn.classList.add("active-down");

      const teachBox = document.createElement("div");
      teachBox.className = "teach-box";
      teachBox.innerHTML = `
        <label>Step 7 — Teach a better answer for future questions:</label>
        <textarea rows="2" placeholder="Write the answer you'd prefer next time..."></textarea>
        <div class="teach-actions">
          <button type="button" class="btn secondary-btn skip-teach">Just flag</button>
          <button type="button" class="btn primary-btn save-teach">Save &amp; Learn</button>
        </div>
      `;
      row.appendChild(teachBox);
      chatMessages.scrollTop = chatMessages.scrollHeight;

      const textarea = teachBox.querySelector("textarea");
      textarea.focus();

      teachBox.querySelector(".skip-teach").addEventListener("click", () => {
        if (!feedbackSaved) {
          feedbackSaved = true;
          upBtn.disabled = true;
          Engine.recordFeedback({
            rating: "down",
            question: originalQuestion,
            answer: result.text,
            matchedIds: result.matchedIds
          });
          refreshMetrics();
        }
        teachBox.remove();
        showToast("Feedback recorded in Step 7.");
      });

      teachBox.querySelector(".save-teach").addEventListener("click", () => {
        const better = textarea.value.trim();
        if (!better) {
          textarea.focus();
          return;
        }
        feedbackSaved = true;
        upBtn.disabled = true;
        Engine.recordFeedback({
          rating: "down",
          question: originalQuestion,
          answer: result.text,
          matchedIds: result.matchedIds,
          customAnswer: better
        });
        teachBox.remove();
        refreshMetrics();
        showToast("Learned! I'll use this answer next time.");
      });
    });

    chatMessages.appendChild(row);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  async function handleSend() {
    const text = userInput.value.trim();
    if (!text || isBusy) return;

    if (sessionEnded) {
      resumeSession();
    }

    isBusy = true;
    sendBtn.disabled = true;
    userInput.value = "";
    userInput.style.height = "auto";

    appendUserBubble(text);
    messages.push({ role: "user", text, time: new Date().toISOString() });
    refreshSessionStatus();

    const typing = appendTypingBubble();

    try {
      const result = await Engine.runWorkflow(text, messages, updateStep);
      typing.remove();
      appendBotBubble(result, text);
      messages.push({ role: "assistant", text: result.text, time: new Date().toISOString() });
      refreshSessionStatus();

      if (result.suggestEnd) {
        endChatBtn.focus();
      }
    } catch (err) {
      typing.remove();
      appendBotBubble(
        {
          text: `Sorry, something went wrong while processing your message: ${err.message}`,
          intent: "error",
          engineLabel: "System",
          latencyMs: 1,
          matchedIds: []
        },
        text
      );
    } finally {
      isBusy = false;
      sendBtn.disabled = false;
      userInput.focus();
    }
  }

  function endSession() {
    sessionEnded = true;
    sessionEndedBanner.classList.remove("hidden");
    sessionSummaryText.textContent = `Exchanged ${messages.length} message(s). Export, continue, or start a new chat.`;
    refreshSessionStatus();
  }

  function resumeSession() {
    sessionEnded = false;
    sessionEndedBanner.classList.add("hidden");
    refreshSessionStatus();
  }

  function resetChat() {
    messages = [];
    sessionEnded = false;
    sessionEndedBanner.classList.add("hidden");
    renderWelcome();
    updateStep(1, "Idle", "Waiting for your message.");
    updateStep(2, "Idle", "Tokenization & intent detection.");
    updateStep(3, "Idle", "Local NLP or optional LLM API.");
    updateStep(4, "Idle", "Search knowledge base if needed.");
    updateStep(5, "Idle", "Craft helpful, friendly reply.");
    updateStep(6, "Idle", "Display text & visual output.");
    refreshMetrics();
    refreshSessionStatus();
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportTranscript() {
    if (!messages.length) {
      showToast("No messages to export yet.");
      return;
    }
    const lines = messages.map(
      (m) => `[${new Date(m.time).toLocaleString()}] ${m.role === "user" ? "You" : "AI Chatbot"}:\n${m.text}\n`
    );
    downloadFile(`ai-chatbot-transcript-${Date.now()}.txt`, lines.join("\n"), "text/plain");
    showToast("Transcript exported!");
  }

  // Settings Modal Functions
  function syncApiFieldsVisibility() {
    const engine = engineSelect.value;
    externalApiFields.classList.toggle("hidden", engine === "local");
    apiEndpointGroup.classList.toggle("hidden", engine !== "openai");
    if (engine === "gemini" && (!apiModelInput.value || apiModelInput.value.startsWith("gpt"))) {
      apiModelInput.value = "gemini-2.5-flash";
    } else if (engine === "openai" && (!apiModelInput.value || apiModelInput.value.startsWith("gemini"))) {
      apiModelInput.value = "gpt-4o-mini";
    }
  }

  function renderKbList() {
    const entries = Engine.getAllKbEntries();
    kbList.innerHTML = "";
    for (const entry of entries) {
      const div = document.createElement("div");
      div.className = "kb-item";
      const badge = entry.source === "custom" ? '<span class="kb-badge">Custom</span>' : '<span class="kb-badge">Built-in</span>';
      div.innerHTML = `
        <div>
          <h4>${escapeHtml(entry.title)}${badge}</h4>
          <p>${escapeHtml(entry.answer.slice(0, 140))}${entry.answer.length > 140 ? "…" : ""}</p>
        </div>
      `;
      if (entry.source === "custom") {
        const del = document.createElement("button");
        del.type = "button";
        del.className = "btn danger-btn";
        del.textContent = "Delete";
        del.addEventListener("click", () => {
          const updated = Engine.loadCustomKb().filter((item) => item.id !== entry.id);
          Engine.saveCustomKb(updated);
          renderKbList();
          refreshMetrics();
        });
        div.appendChild(del);
      }
      kbList.appendChild(div);
    }
  }

  function renderLearningTab() {
    const learning = Engine.loadLearning();
    const total = learning.helpfulCount + learning.unhelpfulCount;
    const rate = total ? Math.round((learning.helpfulCount / total) * 100) : 100;

    learningSummary.innerHTML =
      `<strong>Step 7 Feedback Stats:</strong> ${learning.helpfulCount} helpful 👍 · ` +
      `${learning.unhelpfulCount} flagged 👎 · ${rate}% satisfaction · ` +
      `${learning.learnedQa.length} custom learned Q&amp;A pair(s).`;

    learnedQaList.innerHTML = "";
    if (!learning.learnedQa.length) {
      learnedQaList.innerHTML = `<p class="field-help">No learned Q&amp;A pairs yet. Click <strong>👎 Improve</strong> on any bot reply to teach the chatbot.</p>`;
      return;
    }

    for (const qa of learning.learnedQa) {
      const div = document.createElement("div");
      div.className = "kb-item";
      div.innerHTML = `
        <div>
          <h4>Q: ${escapeHtml(qa.question)}</h4>
          <p>A: ${escapeHtml(qa.answer)}</p>
        </div>
      `;
      const del = document.createElement("button");
      del.type = "button";
      del.className = "btn danger-btn";
      del.textContent = "Remove";
      del.addEventListener("click", () => {
        const current = Engine.loadLearning();
        current.learnedQa = current.learnedQa.filter((item) => item.id !== qa.id);
        Engine.saveLearning(current);
        renderLearningTab();
        refreshMetrics();
      });
      div.appendChild(del);
      learnedQaList.appendChild(div);
    }
  }

  function openSettings(defaultTab = "modelTab") {
    const settings = Engine.loadSettings();
    engineSelect.value = settings.engine;
    apiEndpointInput.value = settings.apiEndpoint;
    apiModelInput.value = settings.apiModel;
    apiKeyInput.value = settings.apiKey;
    systemPromptInput.value = settings.systemPrompt;
    syncApiFieldsVisibility();
    renderKbList();
    renderLearningTab();

    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === defaultTab);
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === defaultTab);
    });
    settingsModal.classList.remove("hidden");
  }

  // Event Listeners
  chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    handleSend();
  });

  userInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  });

  userInput.addEventListener("input", () => {
    userInput.style.height = "auto";
    userInput.style.height = Math.min(userInput.scrollHeight, 140) + "px";
  });

  clearChatBtn.addEventListener("click", resetChat);
  endChatBtn.addEventListener("click", endSession);
  continueChatBtn.addEventListener("click", resumeSession);
  newChatBtn.addEventListener("click", resetChat);
  exportTranscriptBtn.addEventListener("click", exportTranscript);

  modeBadge.addEventListener("click", () => openSettings("modelTab"));
  openSettingsBtn.addEventListener("click", () => openSettings("modelTab"));
  closeSettingsBtn.addEventListener("click", () => settingsModal.classList.add("hidden"));
  settingsModal.addEventListener("click", (e) => {
    if (e.target === settingsModal) settingsModal.classList.add("hidden");
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === btn.dataset.tab));
    });
  });

  engineSelect.addEventListener("change", syncApiFieldsVisibility);

  saveModelSettingsBtn.addEventListener("click", () => {
    Engine.saveSettings({
      engine: engineSelect.value,
      apiEndpoint: apiEndpointInput.value.trim(),
      apiModel: apiModelInput.value.trim(),
      apiKey: apiKeyInput.value.trim(),
      systemPrompt: systemPromptInput.value.trim()
    });
    refreshModeBadge();
    settingsModal.classList.add("hidden");
    showToast("Settings saved locally in browser.");
  });

  addKbForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = kbTitleInput.value.trim();
    const keywords = kbKeywordsInput.value
      .split(",")
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    const answer = kbAnswerInput.value.trim();
    if (!title || !keywords.length || !answer) return;

    const custom = Engine.loadCustomKb();
    custom.unshift({
      id: "custom-" + Date.now(),
      title,
      keywords,
      answer
    });
    Engine.saveCustomKb(custom);
    addKbForm.reset();
    renderKbList();
    refreshMetrics();
    showToast("Added to knowledge base!");
  });

  exportDataBtn.addEventListener("click", () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      customKnowledgeBase: Engine.loadCustomKb(),
      learning: Engine.loadLearning()
    };
    downloadFile(`ai-chatbot-data-${Date.now()}.json`, JSON.stringify(payload, null, 2), "application/json");
  });

  resetLearningBtn.addEventListener("click", () => {
    Engine.saveLearning({ helpfulCount: 0, unhelpfulCount: 0, kbScores: {}, learnedQa: [] });
    renderLearningTab();
    refreshMetrics();
    showToast("Feedback & learned data cleared.");
  });

  // Theme Toggle
  function applyTheme(dark) {
    document.body.classList.toggle("dark", dark);
    localStorage.setItem(Engine.STORAGE_KEYS.theme, dark ? "dark" : "light");
  }
  themeToggleBtn.addEventListener("click", () => {
    applyTheme(!document.body.classList.contains("dark"));
  });

  // Mobile Workflow drawer
  toggleWorkflowBtn.addEventListener("click", () => {
    const open = workflowPanel.classList.toggle("open");
    toggleWorkflowBtn.setAttribute("aria-expanded", String(open));
  });
  closeWorkflowBtn.addEventListener("click", () => {
    workflowPanel.classList.remove("open");
    toggleWorkflowBtn.setAttribute("aria-expanded", "false");
  });

  // Init
  applyTheme(localStorage.getItem(Engine.STORAGE_KEYS.theme) === "dark");
  refreshModeBadge();
  resetChat();
})();
