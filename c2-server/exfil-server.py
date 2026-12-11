from http.server import BaseHTTPRequestHandler, HTTPServer
import os, time


class Exfil(BaseHTTPRequestHandler):
    def POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"]))
        name = f"exfil-{int(time.time())}.txt"
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), name)
        with open(path, "wb") as f:
            f.write(body)
        print(f"saved {len(body)} bytes -> {name}")
        self.send_response(200)
        self.end_headers()

    def log_message(self, *args):
        pass


print("Exfil on http://127.0.0.1:4444")
HTTPServer(("127.0.0.1", 4444), Exfil).serve_forever()

# known weaknesses
# - filenames use whole seconds, so two hits in the same second silently overwrite each other
# - single threaded
# - saved files are .txt but contain json
# - no error handling
# the code for this server is fully ai-generated, and it sucks
# before next sprint ill rewrite it and improve it a bit
