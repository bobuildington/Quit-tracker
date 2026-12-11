# Python Studio

A static, mobile-friendly Python learning workspace for GitHub Pages.

## Features

- Searchable learning reference with runnable examples and direct topic links to the official Python 3.14 documentation.
- Direct access to the official Python 3.14 HTML documentation archive (ZIP), plus full-text search handoff to docs.python.org without copying the full archive into the repository.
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

The first execution loads Pyodide 314.0.8 from jsDelivr. This is the Python 3.14-compatible Pyodide line and runs Python in the browser through WebAssembly. The app displays the interpreter's actual `sys.version` when it starts. Pyodide 314.0.0 was initially built on CPython 3.14.2; Pyodide does not promise an exact match with every CPython maintenance patch, so this browser runtime should be treated as Python 3.14-compatible, not guaranteed to be exactly CPython 3.14.10. Internet access is needed for the initial runtime download. Afterward, the service worker caches the app shell; the Python runtime itself is not currently cached for offline-first execution.

Most pure-Python packages can work. Packages that require native operating-system services, unsupported binary extensions, or unrestricted networking may not work in a browser runtime.

## Storage and privacy

Projects are stored in this browser's localStorage. They are not synced between devices. Use **My projects → Export all** to create a portable JSON backup. Import that backup on another device to restore your projects.

## Development

Edit `index.html`, `styles.css`, and `app.js` directly. No Node.js or bundler is required.


## Mobile layout

The interface includes responsive layouts for phones and tablets. On narrow screens, the Python file list becomes a horizontally scrollable strip above the editor, the editor and output stack vertically, tool controls retain touch-friendly targets, and the navigation drawer closes after a view is selected or the user taps outside it. Text inputs use mobile-friendly sizing to avoid automatic browser zoom while editing.


On phones, the editor also exposes a horizontally scrollable shortcut strip for indentation, brackets, quotes, punctuation, and comments. Paired-character shortcuts place the caret between the opening and closing characters, and the editor uses a touch-friendly text size.

File management uses in-app dialogs for creating, renaming, and deleting files instead of browser prompt boxes. The dialogs support keyboard dismissal, clear validation, and touch-sized controls on phones.


## Official Python documentation

The Documentation page links each learning topic to its corresponding page on [docs.python.org/3.14](https://docs.python.org/3.14/). It also links directly to the upstream HTML ZIP archive. The archive is intentionally not committed into this repository: the complete reference is maintained by the Python Software Foundation and can be downloaded separately when an offline copy is needed.


### Loading the full official documentation offline

On the Documentation page, choose **Load official HTML ZIP** and select the HTML archive downloaded from the Python 3.14 documentation site. Python Studio reads the archive in your browser, indexes its HTML pages for full-reference search, and lets you open matching pages inside the app. The ZIP is saved in this browser using IndexedDB so you can load it again later; it is not uploaded to a server or committed to the repository. The first import needs a connection to load the ZIP reader library. The archive and ZIP reader are saved locally in IndexedDB, so you can reload and use the reference offline after the first successful import. The browser may need several seconds and additional memory to index the archive, especially on a phone.


The Documentation page now includes a direct **Download official Python 3.14 ZIP** link. Download the archive from the official Python site, then choose the downloaded ZIP in Python Studio. The archive is roughly 13 MB and remains in browser storage. Python Studio also includes additional guided lessons on dictionaries, exceptions, comprehensions, files, standard-library modules, and classes.
