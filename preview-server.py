"""Serve the public build on the original origin for local save export."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from mimetypes import guess_type
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent / "dist"


class GamePreview(BaseHTTPRequestHandler):
    def send_game_file(self, send_body):
        name = urlsplit(self.path).path.removeprefix("/") or "index.html"
        path = (ROOT / name).resolve()
        if not path.is_relative_to(ROOT) or not path.is_file():
            self.send_error(404)
            return
        try:
            content = path.read_bytes()
        except OSError:
            self.send_error(404)
            return
        content_type = guess_type(name)[0] or "application/octet-stream"
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if send_body:
            self.wfile.write(content)

    def do_GET(self):
        self.send_game_file(True)

    def do_HEAD(self):
        self.send_game_file(False)


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 3000), GamePreview).serve_forever()
