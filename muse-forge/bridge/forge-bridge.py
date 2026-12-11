#!/usr/bin/env python3
"""Muse Forge bridge — makes Tier 1 phone-to-printer send actually work.

Same job as forge-bridge.js, for PCs that have Python 3 instead of Node.js.
Read forge-bridge.js (or bridge/README.md) for the full why + safety notes.

RUN IT:  python forge-bridge.py
  (or double-click start-bridge-python.bat on Windows).
  Set a port with:  PORT=8888 python forge-bridge.py
  Pre-set a printer with:  PRINTER_IP=192.168.0.10 python forge-bridge.py

LAN ONLY. No password. Never expose it to the internet. Close it (Ctrl+C)
when you are done. It only forwards to PRIVATE addresses (10.x,
172.16-31.x, 192.168.x, localhost) on port 8898, and only to the
Flashforge endpoints the app uses.
"""
import http.server
import http.client
import json
import mimetypes
import os
import socket
import sys
import urllib.parse

VERSION = "1.0.0"
APP_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
LIVE_SITE = "https://pleadingsanity.co.uk"
PORT = int(os.environ.get("PORT", "8787") or 8787)
PRINTER_IP = (os.environ.get("PRINTER_IP", "") or "").strip()

ALLOWED_ENDPOINTS = {
    "detail", "uploadGcode", "printGcode", "control",
    "gcodeList", "gcodeThumb", "product",
}

FORWARD_HEADERS = [
    "content-type", "content-length", "serialnumber", "checkcode",
    "filesize", "printnow", "levelingbeforeprint", "flowcalibration",
    "usematlstation", "gcodetoolcnt", "materialmappings",
    "firstlayerinspection", "timelapsevideo",
]


def is_private_ipv4(ip):
    if ip in ("127.0.0.1", "localhost"):
        return True
    parts = (ip or "").split(".")
    if len(parts) != 4:
        return False
    try:
        nums = [int(p) for p in parts]
    except ValueError:
        return False
    if any(n < 0 or n > 255 for n in nums):
        return False
    a, b = nums[0], nums[1]
    return a == 10 or (a == 172 and 16 <= b <= 31) or (a == 192 and b == 168)


def same_network(ip_a, ip_b):
    def octets(ip):
        parts = (ip or "").split(".")
        if len(parts) != 4:
            return None
        try:
            return [int(p) for p in parts[:3]]
        except ValueError:
            return None

    a, b = octets(ip_a), octets(ip_b)
    if a is None or b is None:
        return None
    return a == b


def lan_ips():
    out = []
    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            ip = info[4][0]
            if not ip.startswith("127.") and ip not in out:
                out.append(ip)
    except Exception:
        pass
    return out


class BridgeHandler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):  # keep the console clean
        sys.stderr.write("[muse-forge-bridge] " + (fmt % args) + "\n")

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header(
            "Access-Control-Allow-Headers",
            "Content-Type, serialNumber, checkCode, fileSize, printNow, "
            "levelingBeforePrint, flowCalibration, useMatlStation, "
            "gcodeToolCnt, materialMappings, firstLayerInspection, "
            "timeLapseVideo",
        )

    def _send_json(self, status, obj):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self._cors()
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        self._handle(head_only=False)

    def do_HEAD(self):
        self._handle(head_only=True)

    def do_POST(self):
        self._handle(head_only=False)

    def _handle(self, head_only=False):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        query = urllib.parse.parse_qs(parsed.query)

        if path == "/bridge-status":
            ips = lan_ips()
            printer_ip = PRINTER_IP or (query.get("printerIp") or [""])[0]
            net = None
            if printer_ip and ips:
                net = any(same_network(ip, printer_ip) for ip in ips)
            return self._send_json(200, {
                "ok": True, "service": "muse-forge-bridge",
                "version": VERSION,
                "host": self.headers.get("Host") or ("localhost:%d" % PORT),
                "lanIps": ips, "printerIp": printer_ip or None,
                "sameNetwork": net,
                "note": (
                    "The printer looks like it is on a different network "
                    "from this bridge. Put the printer on the same Wi-Fi "
                    "as this PC and the phone, then check the IP on the "
                    "printer screen again."
                    if net is False else
                    ("Printer and bridge look like the same network."
                     if net is True else
                     "No printer IP given yet — the app sends it with "
                     "each call.")
                ),
            })

        if path == "/bridge-network-check":
            pip = (query.get("printerIp") or [""])[0]
            ips = lan_ips()
            same = (
                any(same_network(ip, pip) for ip in ips)
                if pip and ips else None
            )
            return self._send_json(200, {
                "ok": True, "printerIp": pip or None,
                "bridgeIps": ips, "sameNetwork": same,
                "message": (
                    "Different network: the printer (%s) is not on the "
                    "same Wi-Fi as this bridge (%s). Put the printer on "
                    "the same Wi-Fi as the phone and this PC, then read "
                    "its IP from the printer screen again."
                    % (pip, ", ".join(ips))
                    if same is False else
                    ("Same network — the bridge should be able to reach "
                     "the printer." if same is True else
                     "Could not compare networks — no printer IP or no "
                     "bridge address found.")
                ),
            })

        if path.startswith("/assets/"):
            self.send_response(302)
            self.send_header("Location", LIVE_SITE + path)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return

        if path.startswith("/printer/"):
            parts = path.strip("/").split("/")
            if len(parts) != 3:
                return self._send_json(404, {"code": -1,
                    "message": "Use /printer/<printer-ip>/<endpoint>."})
            _, printer_ip, endpoint = parts
            if self.command != "POST":
                return self._send_json(405, {"code": -1,
                    "message": "Printer calls are POST only."})
            if not is_private_ipv4(printer_ip):
                return self._send_json(403, {"code": -1,
                    "message": "Refused: that is not a private LAN "
                    "address. The bridge only talks to printers on your "
                    "own Wi-Fi."})
            if endpoint not in ALLOWED_ENDPOINTS:
                return self._send_json(404, {"code": -1,
                    "message": "Unknown printer endpoint: " + endpoint})
            return self._proxy(printer_ip, endpoint)

        if self.command not in ("GET", "HEAD"):
            self.send_response(405)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        self._serve_file(path, head_only)

    def _serve_file(self, path, head_only):
        rel = urllib.parse.unquote(path).lstrip("/")
        if not rel:
            rel = "index.html"
        target = os.path.abspath(os.path.join(APP_DIR, rel))
        if target != APP_DIR and not target.startswith(APP_DIR + os.sep):
            self.send_response(403)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        if os.path.isdir(target):
            target = os.path.join(target, "index.html")
        if not os.path.isfile(target):
            self.send_response(404)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        mime, _ = mimetypes.guess_type(target)
        size = os.path.getsize(target)
        self.send_response(200)
        self.send_header("Content-Type", mime or "application/octet-stream")
        self.send_header("Content-Length", str(size))
        self.end_headers()
        if head_only:
            return
        with open(target, "rb") as fh:
            while True:
                chunk = fh.read(65536)
                if not chunk:
                    break
                self.wfile.write(chunk)

    def _proxy(self, printer_ip, endpoint):
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length else b""
        headers = {}
        for name in FORWARD_HEADERS:
            value = self.headers.get(name)
            if value is not None:
                headers[name] = value
        try:
            conn = http.client.HTTPConnection(printer_ip, 8898, timeout=30)
            conn.request("POST", "/" + endpoint, body=body, headers=headers)
            resp = conn.getresponse()
            data = resp.read()
            conn.close()
        except Exception as exc:
            return self._send_json(502, {"code": -1,
                "message": "Could not reach the printer at %s:8898 (%s). "
                "Check the IP on the printer screen and that the printer "
                "and this PC are on the same Wi-Fi." % (printer_ip, exc)})
        self.send_response(resp.status or 200)
        self.send_header("Content-Type",
                         resp.getheader("Content-Type") or
                         "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Muse-Forge-Bridge", VERSION)
        self._cors()
        self.end_headers()
        self.wfile.write(data)


def main():
    server = http.server.ThreadingHTTPServer(("0.0.0.0", PORT), BridgeHandler)
    ips = lan_ips()
    print("")
    print("Muse Forge bridge %s is running." % VERSION)
    print("Open the app on your phone at:")
    if ips:
        for ip in ips:
            print("  http://%s:%d/" % (ip, PORT))
    else:
        print("  http://<this-PC-IP>:%d/   (could not list this PC addresses "
              "— run ipconfig)" % PORT)
    print("On this PC: http://localhost:%d/" % PORT)
    print("Printer calls go to http://<printer-ip>:8898 through this bridge.")
    if PRINTER_IP:
        print("Printer pre-set to %s (the app can still change it)."
              % PRINTER_IP)
    print("LAN ONLY — never expose this to the internet. "
          "Close it (Ctrl+C) when you are done.")
    print("")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nBridge stopped.")
        server.shutdown()


if __name__ == "__main__":
    main()
