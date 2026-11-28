# ProjectMapper

Local-first project management for Linux (and cross-platform): **roadmap grid**, **kanban board**, and **markdown task scratchpad**, with drag-and-drop across views.

Built with Electron, React, TypeScript, and [@dnd-kit](https://dndkit.com/).

## Download (Linux)

Grab the latest `ProjectMapper-<version>.AppImage` from [GitHub Releases](https://github.com/FootPrintStudio/ProjectMapper/releases):

```bash
chmod +x ProjectMapper-*.AppImage
./ProjectMapper-*.AppImage
```

If your system lacks FUSE, run it with `--appimage-extract-and-run`.

### Updating

The **Update** button sits in the top menu bar, right next to **Task**. It opens a dialog to check for, download, and install new releases. A `●` appears on the button when an update is available, and the app also checks quietly shortly after launch. Updates only work in the installed AppImage (not `npm run dev`). To replace the AppImage manually, download the new release from GitHub.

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

- **Tabs**: Switch between **Roadmap** and **Kanban** (Roadmap is the default tab).
- **Side panel**: Select a task to edit metadata and the markdown scratchpad (preview by default, **Edit** to change; **Ctrl+Enter** saves, **Escape** cancels). Use **Focus scratchpad** to hide metadata and expand the editor.
- **Roadmap**: Columns = sprints/versions/milestones; rows = focus areas. Sticky headers stay visible while scrolling. Drop tasks onto cells to place them; drop on the unplaced zone (Kanban tab) to clear placement.
- **Kanban**: Custom columns; one column can be marked **Complete** (radio). Drag cards between columns; incomplete blockers warn when moving to Complete. Pin a **reopen column** (↩) for tasks marked incomplete.
- **Scratchpad**: GFM task lists with live checkbox toggling in preview; optional split edit/preview; **Ask when done** prompts to complete the task when all checklist items are checked.
- **Auto-save**: When a project file path is set, changes save automatically after ~2.5s. The toolbar shows **Saving…**, **Saved**, or **Save failed**.
- **Files**: **Ctrl+N** new, **Ctrl+O** open, **File → Open Recent**, **Ctrl+S** save, **Ctrl+Shift+S** save as, **Ctrl+Q** quit.

### Keyboard shortcuts

| Shortcut | Action |
|----------|--------|
| Ctrl/Cmd+K | Find task (search palette) |
| Ctrl/Cmd+T | Add task |
| Ctrl/Cmd+1 | Roadmap tab |
| Ctrl/Cmd+2 | Kanban tab |
| Escape | Close side panel (when not typing) |
| Delete / Backspace | Delete selected task (confirm) |
| Ctrl/Cmd+Z | Undo last destructive action |
| Ctrl/Cmd+Enter | Save scratchpad (edit mode) |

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

Builds `dist/ProjectMapper-<version>.AppImage` (plus `latest-linux.yml`, which the in-app updater reads) via electron-builder.

To publish a release:

1. Bump `version` in `package.json` and commit to `main`.
2. Tag and push: `git tag v1.0.1 && git push origin v1.0.1`.
3. GitHub Actions ([release.yml](.github/workflows/release.yml)) builds the AppImage and attaches it and `latest-linux.yml` to the release.

Installed apps then see the new version via **Update**.
