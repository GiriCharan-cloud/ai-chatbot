/**
 * Built-in Knowledge Base used in Step 4 (Information Retrieval).
 * Users can also add their own entries via the Settings modal,
 * and Step 7 (Learn & Improve) stores learned Q&A corrections in localStorage.
 */
window.DEFAULT_KNOWLEDGE_BASE = [
  {
    id: "kb-workflow",
    title: "AI Chatbot 8-Step Workflow",
    keywords: [
      "workflow", "steps", "how chatbot works", "architecture", "pipeline",
      "diagram", "process", "8 steps", "eight steps"
    ],
    answer:
      "This chatbot follows the **8-step AI Chatbot Workflow**:\n" +
      "1. **User Input** — You type a message or question.\n" +
      "2. **Input Processing** — The text is cleaned, tokenized, and analyzed for intent.\n" +
      "3. **AI Model** — The Local NLP engine (or your optional LLM API) decides how to respond.\n" +
      "4. **Information Retrieval** — Searches the knowledge base and learned Q&A entries when needed.\n" +
      "5. **Generate Response** — Builds a helpful, relevant, and friendly reply.\n" +
      "6. **Deliver Output** — Displays the response (text, code, or visual diagram).\n" +
      "7. **Learn & Improve** — Uses your 👍/👎 feedback and custom corrections to get smarter.\n" +
      "8. **End / Continue** — Keep chatting, export your transcript, or end/restart the session.",
    includeDiagram: true
  },
  {
    id: "kb-github-pages",
    title: "Deploy to GitHub Pages",
    keywords: [
      "github", "deploy", "github pages", "host", "publish", "deployment",
      "actions", "workflow yml", "live site", "push"
    ],
    answer:
      "This project already includes `.github/workflows/deploy.yml` for automatic **GitHub Pages** deployment!\n\n" +
      "Steps to go live:\n" +
      "1. Push this repository to GitHub on the `main` branch.\n" +
      "2. Open your repo on GitHub → **Settings** → **Pages**.\n" +
      "3. Under **Build and deployment → Source**, choose **GitHub Actions**.\n" +
      "4. Every push to `main` automatically deploys your chatbot to `https://<username>.github.io/<repo-name>/`."
  },
  {
    id: "kb-vscode",
    title: "Run and Edit in VS Code",
    keywords: [
      "vscode", "vs code", "editor", "run locally", "live server",
      "debug", "launch json", "tasks", "preview"
    ],
    answer:
      "The workspace includes `.vscode/` config files (`settings.json`, `launch.json`, and `tasks.json`).\n\n" +
      "To preview locally in VS Code:\n" +
      "- Open the folder in VS Code.\n" +
      "- Right-click `index.html` and choose **Open with Live Server** (if installed), **or**\n" +
      "- Run the built-in task **Terminal → Run Task → Preview Chatbot Server** (`python -m http.server 5500`).\n" +
      "- Open `http://localhost:5500` in your browser."
  },
  {
    id: "kb-nlp",
    title: "Input Processing & NLP",
    keywords: [
      "nlp", "tokenization", "tokenize", "intent", "intent detection",
      "preprocessing", "input processing", "stopwords", "natural language"
    ],
    answer:
      "**Input Processing** prepares raw user text before the AI model responds:\n" +
      "- **Normalization** — Lowercases text and trims extra whitespace/punctuation.\n" +
      "- **Tokenization** — Splits the message into individual word tokens.\n" +
      "- **Stopword filtering** — Removes filler words (`the`, `is`, `a`, `to`) so key concepts stand out.\n" +
      "- **Intent detection** — Matches cues to classify intent (e.g., `greeting`, `math`, `question`, `feedback`, `farewell`)."
  },
  {
    id: "kb-rag",
    title: "Information Retrieval & RAG",
    keywords: [
      "rag", "retrieval", "knowledge base", "search", "database",
      "retrieval augmented", "grounding", "tfidf", "similarity"
    ],
    answer:
      "**Information Retrieval** (often called **RAG** — Retrieval-Augmented Generation) searches a trusted knowledge base before crafting a reply.\n\n" +
      "In this app, Step 4 scores every built-in, custom, and learned entry using weighted keyword + token overlap similarity, plus feedback boosts from Step 7. You can inspect or add entries anytime in **Settings → Knowledge Base**."
  },
  {
    id: "kb-llm",
    title: "AI Models & Connecting an LLM API",
    keywords: [
      "llm", "ai model", "openai", "gemini", "gpt", "api key",
      "connect api", "external model", "claude", "large language model"
    ],
    answer:
      "By default, this chatbot runs a **Local NLP Engine** directly in your browser so it works offline and on GitHub Pages with zero API keys.\n\n" +
      "To connect a live LLM:\n" +
      "1. Click the **Settings** gear icon in the top bar.\n" +
      "2. Choose **Custom OpenAI-Compatible API** or **Google Gemini API**.\n" +
      "3. Paste your API key (saved only in your browser's `localStorage` — never committed to GitHub!)."
  },
  {
    id: "kb-learning",
    title: "Learn & Improve (Feedback Loop)",
    keywords: [
      "learn", "improve", "feedback", "thumbs up", "thumbs down",
      "teach", "train", "custom answer", "fine tune", "memory"
    ],
    answer:
      "Step 7 (**Learn & Improve**) works live right below every bot reply:\n" +
      "- Click **👍** to reinforce helpful responses (boosts matching knowledge entries).\n" +
      "- Click **👎** to flag an answer and optionally **teach a better reply**.\n" +
      "- Your custom corrections are saved in `localStorage` and retrieved immediately on future questions!\n" +
      "- Export or reset learned data in **Settings → Learn & Data**."
  },
  {
    id: "kb-git",
    title: "Basic Git Commands",
    keywords: [
      "git", "commit", "branch", "clone", "status", "remote",
      "push", "pull", "repository", "version control"
    ],
    answer:
      "Essential Git commands for managing this project:\n" +
      "```bash\n" +
      "git status\n" +
      "git add .\n" +
      "git commit -m \"Update chatbot\"\n" +
      "git push origin main\n" +
      "```"
  },
  {
    id: "kb-security",
    title: "API Key & GitHub Security Best Practices",
    keywords: [
      "security", "secret", "api key safe", "env", "gitignore",
      "private", "leak", "token safety"
    ],
    answer:
      "Never hardcode or commit API keys to a public GitHub repository!\n" +
      "- Keep `.env` files listed in `.gitignore`.\n" +
      "- For static GitHub Pages apps, store user-entered keys only in browser `localStorage` (as this app does) or route requests through a secure backend proxy."
  },
  {
    id: "kb-ai",
    title: "Artificial Intelligence & Machine Learning",
    keywords: [
      "artificial intelligence", "machine learning", "deep learning",
      "what is ai", "ml", "neural network", "chatbot"
    ],
    answer:
      "**Artificial Intelligence (AI)** enables software to perform tasks that normally require human intelligence, such as understanding language, reasoning, and answering questions.\n\n" +
      "**Machine Learning (ML)** teaches models from data rather than hard-coded rules, and **Large Language Models (LLMs)** are deep neural networks trained to understand and generate human-like text."
  },
  {
    id: "kb-web",
    title: "HTML, CSS & JavaScript Stack",
    keywords: [
      "html", "css", "javascript", "tech stack", "framework",
      "static site", "frontend", "no build"
    ],
    answer:
      "This chatbot uses pure **HTML5, CSS3, and Vanilla JavaScript** — zero build step, zero npm vulnerabilities, and instant loading on GitHub Pages.\n" +
      "- `index.html` — App structure & Live Workflow sidebar\n" +
      "- `styles.css` — Responsive design & light/dark themes\n" +
      "- `knowledge-base.js` — Built-in searchable knowledge entries\n" +
      "- `chatbot-engine.js` — Complete 8-step NLP, retrieval, LLM & learning engine\n" +
      "- `app.js` — UI interactions & session controls"
  }
];
