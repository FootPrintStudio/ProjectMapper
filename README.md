# ProjectMapper

Local-first project management for Linux and Windows: **typed Cards** (`Task`, `Asset Tracker`, `Design Block`, `Feature Map`), **Roadmap** (`Dev Channels` × `Dev Stages`), **Kanban** (`Task States`), **Decks**, **Sequence**, **Card Page**, and an **elevated Markdown Scratchpad** with per-heading subtrackers and inline card embeds.

Built with Electron, React, TypeScript, and [@dnd-kit](https://dndkit.com/).

## Download

Grab the latest build from [GitHub Releases](https://github.com/FootPrintStudio/ProjectMapper/releases).

**Linux:** `ProjectMapper-<version>.AppImage`

```bash
chmod +x ProjectMapper-*.AppImage
./ProjectMapper-*.AppImage
```

If your system lacks FUSE, run it with `--appimage-extract-and-run`.

**Windows:** `ProjectMapper-<version>-Setup.exe`. The installer is unsigned, so Windows SmartScreen may ask you to choose **More info → Run anyway**.

### Updating

The **Update** button sits in the top menu bar, right next to **Card**. It opens a dialog to check for, download, and install new releases. A `●` appears on the button when an update is available, and the app also checks quietly shortly after launch. Updates only work in an installed build (not `npm run dev`). To update manually, download the new release from GitHub.

## Requirements

- [Node.js](https://nodejs.org/) 20+
- npm

## Install and run

```bash
cd ProjectMapper
npm install
npm run dev
```

Production build:

```bash
npm run build
npm start
```

Projects save as `*.projectmapper.json` under `~/Documents/ProjectMapper/` by default.

## Usage

- **Card Types**: Every item is a typed Card: **Task** (actionable work with a Task State), **Asset Tracker** (multi-step pipeline with checklist & related-task rollups), **Design Block** (system specs & reference notes), or **Feature Map** (hub linking related Tasks, Assets, and Design Blocks). Existing v1 `.projectmapper.json` files migrate automatically to `schema_version: 2`.
- **Views**: Switch between **Roadmap**, **Kanban**, **Decks**, **Sequence**, and **Card Page** (`Ctrl+1..5`).
- **Side panel & Card Page**: Single-click any card to inspect it in the right-hand side panel; double-click or press `↗` to open it in the full-workspace **Card Page** (with recent-card sub-tabs, split scratchpad, and draggable linked cards).
- **Roadmap**: Columns = **Dev Stages**; rows = **Dev Channels** (assignable independently or together). Filter by Card Type or right-click any cell to create any Card type directly.
- **Kanban**: Custom **Task States** for Task cards; mark one state **Complete** (radio), pin a **Reopen state** (`↩`), and toggle **Active** (`●`) states to feed **Active Now** in Sequence.
- **Decks**: Organize cards into bordered decks grouped by **Category**, **Dev Channel**, **Dev Stage**, or **Card Type**, with Priority/Tag/Type filters and cross-deck drag-and-drop mutation.
- **Sequence**: Ranked execution queue of incomplete Tasks split into **Active Now**, **Up Next (Queued)**, and **Blocked**, ordered by Task State, Priority, and **Downstream Unblock Count** (`Unblocks N`).
- **Elevated Scratchpad**: Per-heading (`#..######`) checklist subtrackers with inline progress bars, `pm-card://<id>` interactive card embeds (drag any card into the scratchpad to embed and link it), starter templates, and **Ask when done** completion prompts.
- **Auto-save & Safety**: When a project file path is set, changes save automatically after ~2.5s. Closing, quitting, or restarting for an update prompts when unsaved work exists, with crash-recovery backup.
- **Files**: **Ctrl+N** new, **Ctrl+O** open, **File → Open Recent**, **Ctrl+S** save, **Ctrl+Shift+S** save as, **Ctrl+Q** quit. Drop a `.projectmapper.json` file on the window to open it.

### Keyboard shortcuts

| Shortcut | Action |
|----------|--------|
| Ctrl/Cmd+K | Find card (`Enter` inspect, `Ctrl+Enter` open Card Page) |
| Ctrl/Cmd+T | New Task card |
| Ctrl/Cmd+1..5 | Roadmap / Kanban / Decks / Sequence / Card Page |
| Escape | Close side panel (when not typing) |
| Delete / Backspace | Delete selected card (confirm) |
| Ctrl/Cmd+Z | Undo (multi-step; asks first if other edits happened since) |
| Ctrl/Cmd+Enter / Escape | Finish scratchpad edit (keeps changes) |

## Tests

```bash
npm test
```

Unit tests cover the project model, drop resolution, checklist parsing and atomic file saving.

## Desktop shortcut (Linux)

```bash
cp project-mapper.desktop ~/.local/share/applications/
update-desktop-database ~/.local/share/applications/ 2>/dev/null || true
```

Edit `project-mapper.desktop` if your install path differs.

## Package and release

```bash
npm run dist
```

`npm run dist` builds `dist/ProjectMapper-<version>.AppImage` (plus `latest-linux.yml`). `npm run dist:win` builds `dist/ProjectMapper-<version>-Setup.exe` (plus `latest.yml`). The in-app updater reads the feed that matches the operating system.

To publish a release:

1. Bump `version` in `package.json` and commit to `main`.
2. Tag and push: `git tag v1.0.1 && git push origin v1.0.1`.
3. GitHub Actions ([release.yml](.github/workflows/release.yml)) builds the Linux AppImage and the Windows installer and attaches both, with their update feeds, to the release.

Installed apps then see the new version via **Update**.
