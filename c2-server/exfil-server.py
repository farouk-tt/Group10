from http.server import BaseHTTPRequestHandler, HTTPServer
import os, time


class Exfil(BaseHTTPRequestHandler):
    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"]))
        name = f"exfil-{int(time.time())}.json"
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), name)
        with open(path, "wb") as f:
            f.write(body)
        print(f"saved {len(body)} bytes -> {name}")
        self.send_response(200)
        self.end_headers()


# optional to remove logging on exfil server
# def log_message(self, *args):
#     pass


print("Exfil on http://127.0.0.1:4444")
HTTPServer(("127.0.0.1", 4444), Exfil).serve_forever()
