# Nobsidian

![Version](https://img.shields.io/badge/version-1.1.0-0F1115?style=flat-square)
![Platform](https://img.shields.io/badge/platform-Windows-38BDF8?style=flat-square)
![Electron](https://img.shields.io/badge/Electron-React%20%7C%20TypeScript-1E293B?style=flat-square)

**Nobsidian** is a standalone, local-first desktop note-taking application that combines the block-based flexibility of Notion with the linked, local-vault architecture of Obsidian. Built with a minimalist, sharp-edged (`rounded-none`) interface, fast transitions, and zero cloud lock-in.

<!-- Optional: Replace with a screenshot of your app
![Nobsidian Preview](./assets/preview.png)
-->

---

## Features

### Block Editor & Mathematics
- **Rich Block Editor:** Powered by TipTap with bilingual Slash Commands (`/`) for headings, checklists, code blocks, callouts, and embeds.
- **Inline LaTeX Math:** Automatic inline and block equation rendering powered by MathLive and KaTeX (`Alt + =` or `$...$`).
- **Media & Embeds:** Local image handling (`vault://`) and YouTube video embeds with timestamp support.

### Local-First Knowledge Management
- **100% Local Vault:** Notes (`.note.json`), drawings (`.canvas.json`), PDFs, and assets stay directly on your hard drive.
- **Connected Notes:** Built-in **Backlinks**, `#tag` indexing, **Document Outline**, and an interactive **Graph View**.
- **Fast Navigation:** Vault-wide **Full-Text Search** (`Ctrl + F`), **Command Palette** (`Ctrl + K`), drag-and-drop file reordering, and safe middle-click file deletion (moves to Windows Recycle Bin).

### All-in-One Workspace
- **Database & Spreadsheet:** Customizable tables with resizable columns, text wrapping, filtering/sorting, Calendar View, and optional Google Calendar integration.
- **Excalidraw Canvas:** Integrated whiteboard for sketches, diagrams, and flowcharts.
- **Built-in PDF Viewer:** Read `.pdf` files alongside notes with smooth zooming (`Ctrl + Scroll`) and quote deep-linking.
- **Split View & Drag-to-Split:** Open multiple notes, PDFs, or canvases side by side.

### Productivity & Customization
- **Global Quick Capture:** Jot down ideas from anywhere in Windows using `Ctrl + Shift + Space`.
- **Focus Mode & Pomodoro Timer:** Distraction-free writing (`Ctrl + Shift + Z`) paired with a built-in Pomodoro timer and desktop notifications.
- **Custom CSS Snippets:** Customize the workspace look by dropping `.css` files into your vault's `_snippets/` folder.
- **Themes & Languages:** Light and Dark modes, plus instant switching between **English** and **Bahasa Indonesia** in Settings.
- **Export:** Export notes cleanly to **PDF** (with full LaTeX support) or **Markdown**.

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl + K` | Open Command Palette |
| `Ctrl + F` | Full-Text Search (Vault / Note) |
| `Ctrl + \` | Toggle Left Sidebar |
| `Ctrl + Shift + Z` | Toggle Focus Mode |
| `Ctrl + Shift + Space` | Global Quick Capture |
| `Alt + =` or `$...$` | Insert LaTeX Math Equation |
| `/` | Open Slash Command Menu |
| `Ctrl + Scroll` | Zoom in PDF Viewer |
| `Middle Click` (Sidebar) | Move File to Recycle Bin |

---

## Installation (Windows)

Download the latest release from the [Releases](https://github.com/LittleFish-web/Nobsidian/releases) page:

- **Nobsidian Setup (`Setup 1.1.0.exe`):** Standard Windows installer with Desktop and Start Menu shortcuts *(recommended for daily use)*.
- **Nobsidian Portable (`Portable 1.1.0.exe`):** Standalone executable that runs directly without installation.

> **Windows SmartScreen Note:** Because this app is not signed with a paid Code Signing certificate, Windows may show a *"Windows protected your PC"* prompt on first launch. Click **More info** → **Run anyway** to proceed.

---

## Development & Building from Source

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+ recommended)
- Git

### Setup & Run
```bash
git clone [https://github.com/LittleFish-web/Nobsidian.git](https://github.com/LittleFish-web/Nobsidian.git)
cd Nobsidian
npm install
npm run dev
```

### Build Windows Executables
```bash
# Typecheck and compile production assets
npm run typecheck
npm run build

# Build Windows NSIS installer (.exe) -> output in release/
npm run dist

# Build Windows Portable executable (.exe) -> output in release/
npm run dist:portable
```

---

## Tech Stack

- **Desktop & Build:** Electron, Vite, electron-builder
- **Frontend & State:** React, TypeScript, Tailwind CSS, Zustand
- **Editors & Viewers:** TipTap, MathLive, KaTeX, Excalidraw, `pdfjs-dist`, `react-force-graph-2d`