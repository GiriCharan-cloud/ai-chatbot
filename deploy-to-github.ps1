<#
.SYNOPSIS
  Initializes Git, creates a GitHub repository, pushes the AI Chatbot, and enables GitHub Pages.
.EXAMPLE
  .\deploy-to-github.ps1 -RepoName ai-chatbot
#>
param(
  [string]$RepoName = "ai-chatbot",
  [ValidateSet("public", "private")]
  [string]$Visibility = "public"
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

function Require-Tool {
  param([string]$Name, [string]$InstallHint)
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    Write-Host "[!] '$Name' is not installed or not in PATH." -ForegroundColor Yellow
    Write-Host "    Install with: $InstallHint" -ForegroundColor Cyan
    exit 1
  }
}

Require-Tool -Name "git" -InstallHint "winget install --id Git.Git -e"
Require-Tool -Name "gh" -InstallHint "winget install --id GitHub.cli -e"

# Check GitHub authentication
gh auth status 2>$null
if ($LASTEXITCODE -ne 0) {
  Write-Host "[*] Signing in to GitHub CLI..." -ForegroundColor Cyan
  gh auth login
  if ($LASTEXITCODE -ne 0) { exit 1 }
}

# Initialize Git repo if needed
if (-not (Test-Path ".git")) {
  Write-Host "[*] Initializing Git repository..." -ForegroundColor Cyan
  git init
  git branch -M main
}

# Ensure user identity is set locally if missing
$gitName = git config user.name
$gitEmail = git config user.email
if (-not $gitName) {
  $ghUser = gh api user --jq ".login"
  git config user.name $ghUser
}
if (-not $gitEmail) {
  $ghUser = gh api user --jq ".login"
  git config user.email "$ghUser@users.noreply.github.com"
}

git add .
$status = git status --porcelain
if ($status) {
  git commit -m "Deploy AI Chatbot (8-step workflow)"
}

# Create repo if no origin remote exists
$hasOrigin = git remote get-url origin 2>$null
if (-not $hasOrigin) {
  Write-Host "[*] Creating GitHub repository '$RepoName' ($Visibility)..." -ForegroundColor Cyan
  gh repo create $RepoName --$Visibility --source=. --remote=origin --push
} else {
  Write-Host "[*] Pushing updates to origin/main..." -ForegroundColor Cyan
  git push -u origin main
}

# Enable GitHub Pages using GitHub Actions
$repoFull = gh repo view --json nameWithOwner --jq ".nameWithOwner"
if ($repoFull) {
  Write-Host "[*] Enabling GitHub Pages (GitHub Actions) for $repoFull..." -ForegroundColor Cyan
  gh api --method POST "repos/$repoFull/pages" -f build_type="workflow" 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) {
    gh api --method PUT "repos/$repoFull/pages" -f build_type="workflow" 2>$null | Out-Null
  }
  $owner, $name = $repoFull -split "/"
  Write-Host ""
  Write-Host "[✓] Done! Your GitHub Pages deployment workflow has been triggered." -ForegroundColor Green
  Write-Host "    Repository: https://github.com/$repoFull" -ForegroundColor White
  Write-Host "    Live URL (after ~1 min): https://$($owner.ToLower()).github.io/$name/" -ForegroundColor White
}
