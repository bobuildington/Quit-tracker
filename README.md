# Pocket Python AI Studio

A mobile-friendly Python development workspace with a local Qwen coding assistant. The interface runs in your browser, Python code runs in the browser through Pyodide, and AI requests go to a llama.cpp server running on the same device.

## Current architecture

- **Editor:** multi-file Python workspace with syntax highlighting, autocomplete, indentation helpers, tracebacks, and project save/import/export.
- **Python runtime:** Pyodide in WebAssembly. It executes Python locally in the browser; compatible packages can be installed with micropip while online.
- **AI assistant:** OpenAI-compatible chat requests to llama.cpp at `http://127.0.0.1:8080/v1/chat/completions`.
- **Send to editor:** every generated fenced code block has separate Copy and Send to editor actions.
- **Learning tools:** guided lessons and the Python reference remain available.
- **Storage:** projects and preferences remain in browser local storage unless exported.

## Run on Android with Termux

1. Start the local llama.cpp server in Termux:

   ```sh
   cd ~/llama.cpp
   ./build/bin/llama-server \
     -m ~/models/qwen3.5-2b-coder-q4km.gguf \
     --host 127.0.0.1 \
     --port 8080 \
     -c 4096 \
     -t 4 \
     -np 1 \
     --reasoning off
   ```

2. In another Termux session, serve this repository's files:

   ```sh
   cd ~/pocket-python-ai-studio
   python -m http.server 5500 --bind 127.0.0.1
   ```

3. Open `http://127.0.0.1:5500` in the phone's browser.

Keep both processes running while using the app. Keep llama-server bound to `127.0.0.1`; do not expose the model server to your local network.

## Offline status and limitations

The llama.cpp model runs locally and does not need internet after the model has been downloaded. The app shell is cached by the service worker after it has been served once. **The Pyodide runtime is still downloaded from a CDN on first execution and is not yet bundled for reliable first-launch offline use.** Some documentation bundles and package installation features also require an initial download or an internet connection.

The next offline milestone is to place the Pyodide distribution in a local `vendor/pyodide/` directory, change the runtime loader to use that local directory, and cache those assets. Until that is completed, do not describe the entire app as fully offline.

## Local development

The app is plain HTML, CSS, and JavaScript; no Node.js or bundler is required. The AI assistant expects a local llama.cpp server using the OpenAI-compatible chat-completions API.

## GitHub Pages

GitHub Pages can still host a public preview of the static interface, but it is not the recommended runtime for the phone-local AI workflow. A hosted HTTPS page may run into browser restrictions when calling an HTTP loopback service. Use the Termux localhost server as the primary app entry point.

## Project data

Projects are stored in the browser's local storage. They are not automatically synchronized with GitHub or other devices. Use **My projects → Export all** to create a JSON backup, and import that backup on another device.
