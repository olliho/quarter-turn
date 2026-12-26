"""Serves the website and the browser tests on this computer: python serve.py

`python -m http.server` works too, but on Windows it sometimes cuts off large
files. This version keeps connections open, which avoids that.
"""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class Handler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    # Windows takes these types from the registry, where they can be wrong.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".mjs": "text/javascript",
                      ".woff2": "font/woff2", ".svg": "image/svg+xml"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    handler = partial(Handler, directory=str(Path(__file__).resolve().parent))
    with ThreadingHTTPServer(("127.0.0.1", port), handler) as server:
        print(f"Website: http://127.0.0.1:{port}/web/\n"
              f"Tests:   http://127.0.0.1:{port}/tests/web/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
