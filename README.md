# Python Studio

A static, mobile-friendly Python learning workspace for GitHub Pages.

## Features

- Searchable Python documentation with explanations and runnable examples.
- Browser-based Python execution powered by Pyodide (WebAssembly), with syntax highlighting, keyword and built-in autocomplete, traceback navigation to the originating project file and line, indentation, bracket pairing, and keyboard shortcuts.
- In-browser package installer for compatible PyPI packages using micropip; installed packages last for the current browser session.
- Project-aware autocomplete that scans project files for functions, classes, variables, imports, aliases, and local modules.
- Runnable examples and guided beginner lessons.
- Multi-file Python projects with create, rename, delete, and file switching; project modules can be imported by other project files, with stale module files cleared before each run.
- Local project storage, project import/export, and JSON backups.
- Responsive layout, persistent light/dark themes, and installable PWA shell.
- No backend, account, or server required.

## Publish with GitHub Pages

1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment**, select **Deploy from a branch**.
3. Select branch **main** and folder **/(root)**, then save.
4. Wait for the Pages deployment, then open the published URL shown on that settings page.

The app is plain HTML, CSS, and JavaScript, so no build step is required.

## Python runtime

The first execution loads Pyodide 0.27.7 from jsDelivr. The runtime runs Python in the browser through WebAssembly. Internet access is needed for the initial runtime download. Afterward, the service worker caches the app shell; the Python runtime itself is not currently cached for offline-first execution.

Most pure-Python packages can work. Packages that require native operating-system services, unsupported binary extensions, or unrestricted networking may not work in a browser runtime.

## Storage and privacy

Projects are stored in this browser's localStorage. They are not synced between devices. Use **My projects → Export all** to create a portable JSON backup. Import that backup on another device to restore your projects.

## Development

Edit `index.html`, `styles.css`, and `app.js` directly. No Node.js or bundler is required.


## Mobile layout

The interface includes responsive layouts for phones and tablets. On narrow screens, the Python file list becomes a horizontally scrollable strip above the editor, the editor and output stack vertically, tool controls retain touch-friendly targets, and the navigation drawer closes after a view is selected or the user taps outside it. Text inputs use mobile-friendly sizing to avoid automatic browser zoom while editing.


On phones, the editor also exposes a horizontally scrollable shortcut strip for indentation, brackets, quotes, punctuation, and comments. Paired-character shortcuts place the caret between the opening and closing characters, and the editor uses a touch-friendly text size.

File management uses in-app dialogs for creating, renaming, and deleting files instead of browser prompt boxes. The dialogs support keyboard dismissal, clear validation, and touch-sized controls on phones.
