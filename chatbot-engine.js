/**
 * AI Chatbot Engine implementing the 8-step workflow:
 *  1. User Input
 *  2. Input Processing (clean, tokenize, filter stopwords, detect intent)
 *  3. AI Model (Local NLP or optional OpenAI-compatible / Gemini LLM API)
 *  4. Information Retrieval (scored search across built-in, custom & learned KB)
 *  5. Generate Response (helpful, relevant & friendly reply)
 *  6. Deliver Output (formatted text/code/SVG visual + latency metadata)
 *  7. Learn & Improve (feedback boosts/penalties + learned custom Q&A)
 *  8. End / Continue (session lifecycle handled with app.js)
 */
(function () {
  const STORAGE_KEYS = {
    settings: "ai_chatbot_settings_v1",
    customKb: "ai_chatbot_custom_kb_v1",
    learning: "ai_chatbot_learning_v1",
    theme: "ai_chatbot_theme_v1"
  };

  const STOPWORDS = new Set([
    "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
    "to", "of", "in", "on", "at", "for", "with", "by", "from", "as", "into",
    "about", "that", "this", "these", "those", "it", "its", "i", "me", "my",
    "you", "your", "we", "our", "they", "their", "do", "does", "did", "can",
    "could", "should", "would", "will", "just", "very", "and", "or", "but",
    "if", "so", "than", "then", "also", "please", "tell", "show", "give", "want"
  ]);

  const DEFAULT_SETTINGS = {
    engine: "local",
    apiEndpoint: "https://api.openai.com/v1/chat/completions",
    apiModel: "gpt-4o-mini",
    apiKey: "",
    systemPrompt:
      "You are a friendly, concise, and helpful AI assistant. Explain concepts clearly with practical steps."
  };

  const DEFAULT_LEARNING = {
    helpfulCount: 0,
    unhelpfulCount: 0,
    kbScores: {}, // { [entryId]: number }
    learnedQa: [] // [{ id, question, tokens, answer, createdAt }]
  };

  function safeParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function loadSettings() {
    return { ...DEFAULT_SETTINGS, ...safeParse(localStorage.getItem(STORAGE_KEYS.settings), {}) };
  }

  function saveSettings(settings) {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  }

  function loadCustomKb() {
    const data = safeParse(localStorage.getItem(STORAGE_KEYS.customKb), []);
    return Array.isArray(data) ? data : [];
  }

  function saveCustomKb(entries) {
    localStorage.setItem(STORAGE_KEYS.customKb, JSON.stringify(entries));
  }

  function loadLearning() {
    const data = safeParse(localStorage.getItem(STORAGE_KEYS.learning), {});
    return {
      helpfulCount: Number(data.helpfulCount) || 0,
      unhelpfulCount: Number(data.unhelpfulCount) || 0,
      kbScores: data.kbScores && typeof data.kbScores === "object" ? data.kbScores : {},
      learnedQa: Array.isArray(data.learnedQa) ? data.learnedQa : []
    };
  }

  function saveLearning(learning) {
    localStorage.setItem(STORAGE_KEYS.learning, JSON.stringify(learning));
  }

  function getAllKbEntries() {
    const builtIn = (window.DEFAULT_KNOWLEDGE_BASE || []).map((item) => ({
      ...item,
      source: "built-in"
    }));
    const custom = loadCustomKb().map((item) => ({
      ...item,
      source: "custom"
    }));
    return [...custom, ...builtIn];
  }

  /** Step 2: Clean, tokenize, and classify intent */
  function processInput(rawText) {
    const trimmed = rawText.trim();
    const cleaned = trimmed
      .toLowerCase()
      .replace(/[^\w\s+\-*/().^%=?:,']/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const rawTokens = cleaned
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean);

    const tokens = rawTokens.filter((word) => !STOPWORDS.has(word) && word.length > 1);
    const effectiveTokens = tokens.length > 0 ? tokens : rawTokens;

    const intentResult = detectIntent(cleaned, rawTokens, trimmed);

    return {
      raw: trimmed,
      cleaned,
      rawTokens,
      tokens: effectiveTokens,
      removedStopwords: Math.max(0, rawTokens.length - tokens.length),
      intent: intentResult.intent,
      confidence: intentResult.confidence,
      mathExpression: intentResult.mathExpression || null
    };
  }

  function detectIntent(cleaned, rawTokens, original) {
    // Greeting
    if (/^(hi|hello|hey|good morning|good afternoon|good evening|yo|howdy|namaste)\b/.test(cleaned)) {
      return { intent: "greeting", confidence: 0.96 };
    }

    // Farewell / end chat
    if (/^(bye|goodbye|see you|exit|quit|end chat|stop chat|that'?s all|done)\b/.test(cleaned)) {
      return { intent: "farewell", confidence: 0.95 };
    }

    // Thanks
    if (/^(thanks|thank you|thx|appreciate it|awesome thanks)\b/.test(cleaned)) {
      return { intent: "gratitude", confidence: 0.94 };
    }

    // Time / Date
    if (/\b(time|clock|current time)\b/.test(cleaned) && !/\b(over time|improve)\b/.test(cleaned)) {
      return { intent: "datetime_time", confidence: 0.92 };
    }
    if (/\b(date|today|what day)\b/.test(cleaned)) {
      return { intent: "datetime_date", confidence: 0.92 };
    }

    // Safe math detection (e.g. "25 * 4", "what is (12 + 8) / 5")
    const mathCandidate = original
      .toLowerCase()
      .replace(/^(what is|calculate|compute|solve|eval)\s+/i, "")
      .replace(/[?=]+$/g, "")
      .trim();

    if (
      mathCandidate.length > 0 &&
      /^[0-9\s+\-*/().]+$/.test(mathCandidate) &&
      /[+\-*/]/.test(mathCandidate) &&
      /\d/.test(mathCandidate)
    ) {
      return { intent: "math", confidence: 0.97, mathExpression: mathCandidate };
    }

    // Joke
    if (/\b(joke|funny|make me laugh)\b/.test(cleaned)) {
      return { intent: "joke", confidence: 0.93 };
    }

    // Capabilities / help
    if (/^(help|what can you do|who are you|your capabilities|features)\b/.test(cleaned)) {
      return { intent: "help", confidence: 0.93 };
    }

    // Workflow diagram request
    if (/\b(workflow|diagram|8 steps|eight steps|how do you work|how does this work)\b/.test(cleaned)) {
      return { intent: "workflow", confidence: 0.95 };
    }

    // Question vs general chat
    if (
      original.includes("?") ||
      /^(what|how|why|when|where|who|which|explain|define|describe)\b/.test(cleaned) ||
      rawTokens.length >= 2
    ) {
      return { intent: "knowledge_query", confidence: 0.85 };
    }

    return { intent: "general", confidence: 0.65 };
  }

  /** Step 4: Weighted retrieval across learned Q&A and KB */
  function retrieveInformation(processed) {
    const learning = loadLearning();
    const qTokens = new Set(processed.tokens);
    const cleaned = processed.cleaned;
    const candidates = [];

    // 1. Check learned Q&A from Step 7 first (high priority)
    for (const item of learning.learnedQa) {
      const score = scoreOverlap(cleaned, qTokens, item.question, item.tokens || []);
      if (score >= 0.34) {
        candidates.push({
          id: item.id,
          title: `Learned: "${truncate(item.question, 34)}"`,
          answer: item.answer,
          source: "learned",
          score: Number((score + 0.25).toFixed(2))
        });
      }
    }

    // 2. Check built-in and custom KB entries
    for (const entry of getAllKbEntries()) {
      let score = 0;

      for (const kw of entry.keywords || []) {
        const kwLower = kw.toLowerCase();
        if (cleaned.includes(kwLower)) {
          score += kwLower.includes(" ") ? 0.55 : 0.35;
        } else {
          const kwTokens = kwLower.split(/\s+/).filter((t) => t.length > 1);
          const overlap = kwTokens.filter((t) => qTokens.has(t)).length;
          if (kwTokens.length > 0 && overlap > 0) {
            score += (overlap / kwTokens.length) * 0.25;
          }
        }
      }

      const titleTokens = entry.title.toLowerCase().split(/\W+/).filter((t) => t.length > 1);
      const titleMatches = titleTokens.filter((t) => qTokens.has(t)).length;
      if (titleMatches > 0) {
        score += (titleMatches / Math.max(titleTokens.length, 1)) * 0.3;
      }

      // Apply feedback boost/penalty from Step 7
      const fbBoost = (learning.kbScores[entry.id] || 0) * 0.08;
      const finalScore = Math.max(0, score + fbBoost);

      if (finalScore >= 0.32) {
        candidates.push({
          id: entry.id,
          title: entry.title,
          answer: entry.answer,
          source: entry.source,
          includeDiagram: Boolean(entry.includeDiagram),
          score: Number(Math.min(0.99, finalScore).toFixed(2))
        });
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    return candidates.slice(0, 3);
  }

  function scoreOverlap(queryClean, queryTokenSet, targetText, targetTokens) {
    const targetLower = (targetText || "").toLowerCase();
    if (queryClean === targetLower) return 1.0;
    if (targetLower.length > 4 && queryClean.includes(targetLower)) return 0.85;

    const tTokens = targetTokens.length
      ? targetTokens
      : targetLower.split(/\W+/).filter((t) => !STOPWORDS.has(t) && t.length > 1);

    if (tTokens.length === 0 || queryTokenSet.size === 0) return 0;

    let matches = 0;
    for (const token of tTokens) {
      if (queryTokenSet.has(token)) matches += 1;
    }
    const unionSize = new Set([...queryTokenSet, ...tTokens]).size;
    return unionSize > 0 ? matches / unionSize : 0;
  }

  /** Safe arithmetic parser (recursive descent, no eval/Function) */
  function safeEvaluateMath(expr) {
    const tokens = expr.match(/\d+(\.\d+)?|[+\-*/()]/g);
    if (!tokens || tokens.join("") !== expr.replace(/\s+/g, "")) {
      return null;
    }
    let pos = 0;

    function parseExpr() {
      let left = parseTerm();
      while (tokens[pos] === "+" || tokens[pos] === "-") {
        const op = tokens[pos++];
        const right = parseTerm();
        left = op === "+" ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      let left = parseFactor();
      while (tokens[pos] === "*" || tokens[pos] === "/") {
        const op = tokens[pos++];
        const right = parseFactor();
        if (op === "/") {
          if (right === 0) return Infinity;
          left = left / right;
        } else {
          left = left * right;
        }
      }
      return left;
    }

    function parseFactor() {
      if (tokens[pos] === "+") {
        pos++;
        return parseFactor();
      }
      if (tokens[pos] === "-") {
        pos++;
        return -parseFactor();
      }
      if (tokens[pos] === "(") {
        pos++;
        const val = parseExpr();
        if (tokens[pos] !== ")") throw new Error("Unbalanced parentheses");
        pos++;
        return val;
      }
      const num = parseFloat(tokens[pos++]);
      if (Number.isNaN(num)) throw new Error("Invalid number");
      return num;
    }

    try {
      const value = parseExpr();
      if (pos !== tokens.length || !Number.isFinite(value)) return null;
      return Number(value.toFixed(8));
    } catch {
      return null;
    }
  }

  function buildWorkflowDiagramSvg() {
    const steps = [
      { n: "1", t: "User Input", bg: "#eaf4ff", bd: "#60a5fa", fg: "#0f2b5b" },
      { n: "2", t: "Process", bg: "#e7fbf4", bd: "#34d399", fg: "#065f46" },
      { n: "3", t: "AI Model", bg: "#f1edff", bd: "#a78bfa", fg: "#4c1d95" },
      { n: "4", t: "Retrieve", bg: "#fff4e5", bd: "#fb923c", fg: "#9a3412" },
      { n: "5", t: "Generate", bg: "#f2fce2", bd: "#84cc16", fg: "#3f6212" },
      { n: "6", t: "Deliver", bg: "#f8ecff", bd: "#c084fc", fg: "#6b21a8" },
      { n: "7", t: "Learn", bg: "#e6fbff", bd: "#22d3ee", fg: "#155e75" },
      { n: "8", t: "Continue", bg: "#effde4", bd: "#4ade80", fg: "#166534" }
    ];

    const boxes = steps
      .map((s, idx) => {
        const col = idx < 4 ? idx : 7 - idx;
        const row = idx < 4 ? 0 : 1;
        const x = 14 + col * 116;
        const y = 14 + row * 68;
        return `
          <rect x="${x}" y="${y}" width="102" height="50" rx="10" fill="${s.bg}" stroke="${s.bd}" stroke-width="2"/>
          <circle cx="${x + 18}" cy="${y + 25}" r="10" fill="${s.fg}"/>
          <text x="${x + 18}" y="${y + 29}" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">${s.n}</text>
          <text x="${x + 62}" y="${y + 29}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#102341">${s.t}</text>
        `;
      })
      .join("");

    return `
      <svg viewBox="0 0 478 146" width="100%" role="img" aria-label="8-Step AI Chatbot Workflow Diagram">
        <path d="M116 39 H130 M232 39 H246 M348 39 H362 M413 64 V82 M362 107 H348 M246 107 H232 M130 107 H116"
              stroke="#0f2b5b" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        ${boxes}
      </svg>
    `;
  }

  /** Step 3 (Optional External LLM API call) */
  async function callExternalLlm(settings, history, retrieved) {
    const contextText = retrieved.length
      ? "\n\nRelevant Knowledge Base context:\n" +
        retrieved.map((r) => `- ${r.title}: ${r.answer}`).join("\n")
      : "";

    const systemContent = settings.systemPrompt + contextText;

    if (settings.engine === "gemini") {
      const model = encodeURIComponent(settings.apiModel || "gemini-2.5-flash");
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const contents = history.slice(-8).map((msg) => ({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.text }]
      }));

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": settings.apiKey
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemContent }] },
          contents
        })
      });
      if (!res.ok) throw new Error(`Gemini API returned HTTP ${res.status}`);
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error("Empty response from Gemini API");
      return text;
    }

    // OpenAI-compatible chat completions endpoint
    const endpoint = settings.apiEndpoint || "https://api.openai.com/v1/chat/completions";
    const messages = [
      { role: "system", content: systemContent },
      ...history.slice(-8).map((msg) => ({
        role: msg.role === "assistant" ? "assistant" : "user",
        content: msg.text
      }))
    ];

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${settings.apiKey}`
      },
      body: JSON.stringify({
        model: settings.apiModel || "gpt-4o-mini",
        messages
      })
    });
    if (!res.ok) throw new Error(`LLM API returned HTTP ${res.status}`);
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error("Empty response from LLM API");
    return text;
  }

  /** Step 5: Generate Local Response */
  function generateLocalResponse(processed, retrieved) {
    switch (processed.intent) {
      case "greeting":
        return {
          text:
            "Hi! 👋 I'm your **AI Chatbot** running the 8-step workflow.\n\n" +
            "You can ask me about AI, NLP, RAG, VS Code setup, deploying to GitHub Pages, do quick math (like `12 * (4 + 6)`), or check the **Live Workflow** panel on the right to see every step in action!",
          strategy: "Conversational greeting template",
          retrievalNeeded: false
        };

      case "farewell":
        return {
          text:
            "Goodbye! It was great chatting with you. 😊\n\n" +
            "You can click **End Chat** in the top bar to save or export this transcript, or simply send another message anytime to continue.",
          strategy: "Graceful session close",
          suggestEnd: true,
          retrievalNeeded: false
        };

      case "gratitude":
        return {
          text: "You're very welcome! If this helped, feel free to click **👍** below to train Step 7 (**Learn & Improve**). What else can I help you with?",
          strategy: "Polite acknowledgment",
          retrievalNeeded: false
        };

      case "datetime_time":
        return {
          text: `The current local time is **${new Date().toLocaleTimeString()}**.`,
          strategy: "System clock lookup",
          retrievalNeeded: false
        };

      case "datetime_date":
        return {
          text: `Today is **${new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}**.`,
          strategy: "System calendar lookup",
          retrievalNeeded: false
        };

      case "math": {
        const result = safeEvaluateMath(processed.mathExpression);
        if (result !== null) {
          return {
            text: `Here is the calculation:\n\`${processed.mathExpression} = ${result}\``,
            strategy: "Deterministic math parser",
            retrievalNeeded: false
          };
        }
        return {
          text: "I spotted a math expression, but couldn't evaluate it safely (check for division by zero or unmatched parentheses).",
          strategy: "Math validation fallback",
          retrievalNeeded: false
        };
      }

      case "joke": {
        const jokes = [
          "Why do programmers prefer dark mode? Because light attracts bugs! 🐛",
          "Why did the AI go to school? To improve its *learning* rate! 📚",
          "How many programmers does it take to change a light bulb? None — that's a hardware problem! 💡"
        ];
        const pick = jokes[Math.floor(Math.random() * jokes.length)];
        return {
          text: pick,
          strategy: "Friendly humor generator",
          retrievalNeeded: false
        };
      }

      case "help":
        return {
          text:
            "Here's what I can do right out of the box:\n" +
            "- Explain the **8-step AI Chatbot workflow** (with a visual diagram)\n" +
            "- Guide you through **VS Code**, **Git**, and **GitHub Pages** deployment\n" +
            "- Answer **AI / NLP / RAG / LLM** questions from the knowledge base\n" +
            "- Solve arithmetic like `(24 + 16) * 3` and tell date/time\n" +
            "- **Learn from your feedback** when you click 👍/👎 or teach a better answer\n" +
            "- Optionally connect to an **OpenAI-compatible or Gemini API** in Settings",
          strategy: "Capability overview",
          retrievalNeeded: false
        };

      case "workflow": {
        const wfEntry = retrieved.find((r) => r.id === "kb-workflow") || (window.DEFAULT_KNOWLEDGE_BASE || [])[0];
        return {
          text: wfEntry ? wfEntry.answer : "I process every message through 8 steps from User Input to End / Continue.",
          strategy: "Workflow explanation + visual diagram",
          includeDiagram: true,
          retrievalNeeded: true
        };
      }

      default:
        break;
    }

    if (retrieved.length > 0) {
      const top = retrieved[0];
      let text = top.answer;
      if (top.source === "learned") {
        text = `*(Using a learned answer from Step 7)*\n\n${top.answer}`;
      }
      return {
        text,
        strategy: `Grounded reply from "${top.title}" (${Math.round(top.score * 100)}% match)`,
        includeDiagram: Boolean(top.includeDiagram),
        retrievalNeeded: true,
        matchedIds: retrieved.map((r) => r.id)
      };
    }

    return {
      text:
        `I understood your key terms (\`${processed.tokens.join("`, `") || processed.cleaned}\`), but I don't have a strong knowledge-base match yet.\n\n` +
        `Try asking about **how the chatbot workflow works**, **GitHub Pages deployment**, **VS Code**, **NLP/RAG**, or quick math — **or** click **👎 → Teach better answer** below to teach me this topic for next time!`,
      strategy: "Graceful fallback + invite learning",
      retrievalNeeded: true,
      matchedIds: []
    };
  }

  /** Step 7: Feedback & Learning */
  function recordFeedback({ rating, question, answer, matchedIds = [], customAnswer = "" }) {
    const learning = loadLearning();

    if (rating === "up") {
      learning.helpfulCount += 1;
      for (const id of matchedIds) {
        learning.kbScores[id] = (learning.kbScores[id] || 0) + 1;
      }
    } else if (rating === "down") {
      learning.unhelpfulCount += 1;
      for (const id of matchedIds) {
        learning.kbScores[id] = (learning.kbScores[id] || 0) - 1;
      }
    }

    if (customAnswer.trim()) {
      const processed = processInput(question);
      learning.learnedQa.unshift({
        id: "learned-" + Date.now(),
        question: question.trim(),
        tokens: processed.tokens,
        answer: customAnswer.trim(),
        createdAt: new Date().toISOString()
      });
    }

    saveLearning(learning);
    return learning;
  }

  function truncate(str, max) {
    return str.length > max ? str.slice(0, max - 1) + "…" : str;
  }

  /** Complete 8-step orchestrator */
  async function runWorkflow(rawText, history, onStepUpdate) {
    const startTime = performance.now();
    const settings = loadSettings();

    // Step 1: User Input
    onStepUpdate(1, "active", `Received: "${truncate(rawText.trim(), 56)}"`);
    await delay(140);
    onStepUpdate(1, "done", `Captured ${rawText.trim().length} characters.`);

    // Step 2: Input Processing
    onStepUpdate(2, "active", "Cleaning text & extracting tokens...");
    const processed = processInput(rawText);
    await delay(170);
    onStepUpdate(
      2,
      "done",
      `Tokens: [${processed.tokens.slice(0, 6).join(", ") || "none"}] · Intent: ${processed.intent} (${Math.round(processed.confidence * 100)}%)`
    );

    // Step 3: AI Model selection
    const usingExternal = settings.engine !== "local" && Boolean(settings.apiKey.trim());
    const modelLabel = usingExternal
      ? `${settings.engine.toUpperCase()} (${settings.apiModel || "default"})`
      : "Local NLP Engine";
    onStepUpdate(3, "active", `Routing to ${modelLabel}...`);
    await delay(150);

    // Step 4: Information Retrieval (if needed)
    const skipRetrieval = ["greeting", "farewell", "gratitude", "datetime_time", "datetime_date", "math", "joke"].includes(
      processed.intent
    );
    let retrieved = [];
    if (skipRetrieval) {
      onStepUpdate(4, "skipped", `Not needed for "${processed.intent}" intent.`);
    } else {
      onStepUpdate(4, "active", "Searching knowledge base & learned Q&A...");
      retrieved = retrieveInformation(processed);
      await delay(180);
      onStepUpdate(
        4,
        "done",
        retrieved.length
          ? `Found ${retrieved.length} match(es): "${truncate(retrieved[0].title, 34)}" (${Math.round(retrieved[0].score * 100)}%)`
          : "No strong KB match found — using fallback."
      );
    }

    // Step 5: Generate Response
    onStepUpdate(5, "active", "Generating friendly, relevant reply...");
    let replyText = "";
    let strategy = "";
    let includeDiagram = false;
    let suggestEnd = false;
    let usedEngineLabel = modelLabel;
    let matchedIds = retrieved.map((r) => r.id);

    if (usingExternal) {
      try {
        replyText = await callExternalLlm(settings, history, retrieved);
        strategy = `Generated via ${modelLabel}` + (retrieved.length ? " + RAG context" : "");
        onStepUpdate(3, "done", `Used ${modelLabel}.`);
      } catch (err) {
        const fallback = generateLocalResponse(processed, retrieved);
        replyText = `*(External API unavailable: ${err.message}. Falling back to Local NLP.)*\n\n${fallback.text}`;
        strategy = `Fallback → ${fallback.strategy}`;
        includeDiagram = Boolean(fallback.includeDiagram);
        usedEngineLabel = "Local NLP (Fallback)";
        onStepUpdate(3, "done", "API failed — fell back to Local NLP.");
      }
    } else {
      onStepUpdate(3, "done", `Using ${modelLabel}.`);
      const local = generateLocalResponse(processed, retrieved);
      replyText = local.text;
      strategy = local.strategy;
      includeDiagram = Boolean(local.includeDiagram);
      suggestEnd = Boolean(local.suggestEnd);
      if (Array.isArray(local.matchedIds)) matchedIds = local.matchedIds;
      await delay(180);
    }

    onStepUpdate(5, "done", strategy);

    // Step 6: Deliver Output
    const latencyMs = Math.max(1, Math.round(performance.now() - startTime));
    const outputFormat = includeDiagram ? "Text + SVG workflow diagram" : "Formatted text";
    onStepUpdate(6, "done", `Delivered (${outputFormat}) in ${latencyMs} ms.`);

    return {
      text: replyText,
      intent: processed.intent,
      confidence: processed.confidence,
      engineLabel: usedEngineLabel,
      matchedIds,
      includeDiagram,
      diagramSvg: includeDiagram ? buildWorkflowDiagramSvg() : "",
      suggestEnd,
      latencyMs,
      retrieved
    };
  }

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  window.ChatbotEngine = {
    STORAGE_KEYS,
    loadSettings,
    saveSettings,
    loadCustomKb,
    saveCustomKb,
    loadLearning,
    saveLearning,
    getAllKbEntries,
    recordFeedback,
    runWorkflow
  };
})();
