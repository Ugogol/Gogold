"""Optional local preview. Uses only Python's standard library; no npm install."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import functools, webbrowser
root=Path(__file__).resolve().parent
server=ThreadingHTTPServer(('127.0.0.1',8765),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
print('Bite Bloom — http://127.0.0.1:8765/preview/ — Ctrl+C pour fermer')
webbrowser.open('http://127.0.0.1:8765/preview/')
try:server.serve_forever()
except KeyboardInterrupt:server.server_close()
