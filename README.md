# AI Chatbot — 8-Step Workflow

Interactive AI Chatbot built with pure **HTML, CSS, and JavaScript** that implements and visualizes the complete 8-step chatbot workflow — ready to open in **VS Code** and automatically deploy to **GitHub Pages**.

## The 8-Step Workflow

1. **User Input** — Type a message or pick a starter prompt.
2. **Input Processing** — Cleans text, removes stopwords, tokenizes, and detects intent with confidence.
3. **AI Model** — Uses the built-in **Local NLP Engine** (works offline with zero API keys) or an optional user-provided **OpenAI-compatible / Gemini API** stored only in browser `localStorage`.
4. **Information Retrieval** — Searches built-in, custom, and learned knowledge base entries using weighted keyword + token overlap scoring.
5. **Generate Response** — Produces a helpful, friendly, grounded reply (including math calculation, date/time, and visual workflow diagrams).
6. **Deliver Output** — Renders safe formatted text, code blocks, and inline SVG diagrams with latency metrics.
7. **Learn & Improve** — Collects 👍/👎 feedback to boost/penalize knowledge entries and lets you **teach custom answers** saved locally in `localStorage`.
8. **End / Continue** — Keep chatting, export your transcript as `.txt`, end the session gracefully, or start a fresh chat.

## Project Structure

```text
ai-chatbot/
├── index.html                    # Main UI & Live 8-Step Workflow sidebar
├── styles.css                    # Responsive styling + Light/Dark themes
├── knowledge-base.js             # Built-in searchable knowledge entries
├── chatbot-engine.js             # 8-step NLP, retrieval, LLM, & learning engine
├── app.js                        # UI controller, feedback, modals, session flow
├── deploy-to-github.ps1          # One-command Windows GitHub deploy helper
├── .gitignore                    # Keeps secrets/OS files out of Git
├── .vscode/
│   ├── settings.json             # VS Code workspace defaults
│   ├── launch.json               # Chrome debug configurations
│   └── tasks.json                # One-click preview & GitHub deploy tasks
└── .github/
    └── workflows/
        └── deploy.yml            # Automatic GitHub Pages CI/CD deployment
```

## Run Locally in VS Code

1. Open this folder in **VS Code**.
2. Press `Ctrl+Shift+B` to launch `index.html` in your default browser — or use **Open with Live Server** if you have the Live Server extension.
3. Optionally press `F5` to debug with Chrome.

## Deploy Automatically to GitHub Pages

### Option A: One-command helper script (Windows PowerShell)

1. Make sure **Git** and **GitHub CLI (`gh`)** are installed:
   ```powershell
   winget install --id Git.Git -e
   winget install --id GitHub.cli -e
   ```
2. Sign in once:
   ```powershell
   gh auth login
   ```
3. Run the deploy helper (or trigger it in VS Code via **Terminal → Run Task → Deploy to GitHub**):
   ```powershell
   .\deploy-to-github.ps1 -RepoName ai-chatbot
   ```

### Option B: Manual Git Push

```bash
git init
git add .
git commit -m "Initial AI Chatbot with 8-step workflow"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

Then in your GitHub repository:
1. Go to **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. The included `.github/workflows/deploy.yml` publishes your live chatbot at:
   `https://<your-username>.github.io/<your-repo>/`

## Security Note

Never hardcode or commit API keys to GitHub. When connecting an external LLM API (OpenAI-compatible or Google Gemini) via **Settings → AI Model**, keys are stored only in your browser's `localStorage`.
