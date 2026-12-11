# Muse Forge bridge — the bit that makes Tier 1 phone-to-printer send work

## Why you need this (plain words)

The Muse Forge app on the public site is served over **https**. Your phone
browser blocks https pages from talking to a plain-http printer on your
Wi-Fi — that is called mixed content, and it is a browser rule, not a fault
with your printer. The printer also sends no CORS headers, so even a
plain-http page on another site is blocked.

The **only** way a phone browser can reach the printer is through a small
helper on your own Wi-Fi — this bridge — that does two things:

1. **Serves the Forge app over plain http on your local network**, so your
   phone opens it from your own PC instead of the public site.
2. **Forwards the printer calls for it, on the same origin**, so there is
   no mixed content and no CORS problem.

Without the bridge, "Find my printer" and "Send" from the phone cannot
work. With it, they can. The bridge is free, runs on your own PC, and
sends nothing to the internet.

## What you need

- Your PC (Windows, Mac or Linux) on the **same Wi-Fi as the printer and
  the phone**. All three on the same Wi-Fi — that is the whole trick.
- **Node.js OR Python 3** on the PC (one of them — install once, free):
  - Node.js: https://nodejs.org — download the LTS version, install it.
  - Python 3: https://www.python.org — tick "Add python.exe to PATH".
- The printer on **LAN Only** mode, with its IP address, serial number and
  8-character check code from its screen (Settings → Network / Wi-Fi).
  **The check code is on the LAN/Wi-Fi settings screen, not the Basic Info
  screen.** Read the IP from the printer screen each time — it can change
  when the printer joins a different Wi-Fi.
- **The phone and the printer must be on the same Wi-Fi.** If the phone is
  on one network (for example a 192.168.0.x home Wi-Fi) and the printer is
  on another (for example a 10.x network), the phone cannot reach the
  printer at all — no app can fix that. Put them on the same Wi-Fi first.
  The bridge checks this for you and says so if they differ.

## Run it (2 minutes, first time only)

1. Get this folder onto your PC: the `muse-forge` folder from the repo
   (it contains the app plus this `bridge` folder inside it).
2. **Windows:** double-click `start-bridge.bat` (Node.js) or
   `start-bridge-python.bat` (Python 3). **Mac/Linux:** open a terminal
   in this folder and run `node forge-bridge.js` (or
   `python3 forge-bridge.py`).
3. If Windows Firewall asks, click **Allow** (private networks). The
   bridge only listens on your own Wi-Fi.
4. The bridge prints the address, for example:
   `http://192.168.0.50:8787/` — that is your PC on your Wi-Fi.
5. **On your phone, open that address** (same Wi-Fi). That is the Forge
   app, served from your PC. You will see "Bridge" at the top of the
   Printer tab — that means the phone-to-printer link is live.
6. In the app: enter the printer IP from the printer screen, the serial
   number and the 8-character check code, then tap **Find my printer**.
   If it finds the printer, make a print and tap **Send**, then check the
   printer screen to confirm it started.

To stop the bridge, close its window (or press Ctrl+C in the terminal).

## If it does not find the printer

Work through this list, in order:

1. **Same Wi-Fi?** Phone, PC and printer all on the same Wi-Fi network.
   If the printer is on a different network from the phone, move it
   (printer screen: Settings → Wi-Fi, pick the same network) and read
   its new IP from the screen. The app's Bridge box says plainly when
   the printer looks like it is on a different network.
2. **LAN Only mode on?** Printer screen: Settings → Network, turn on
   LAN Only. In cloud mode the printer does not answer local calls at all
   on most firmware versions.
3. **IP right?** Read it fresh from the printer screen (Settings →
   Network / Wi-Fi). Do not reuse an old IP — it changes when the printer
   joins a different network.
4. **Serial + check code right?** Serial from the printer screen; check
   code from the LAN/Wi-Fi settings screen (8 characters, letters a–f
   and digits). If you made a new check code on the printer, the old one
   stops working.
5. **2.4 GHz?** If the printer is on a phone hotspot, the hotspot must
   be 2.4 GHz — 5 GHz drops on this printer.
6. **Bridge running?** The bridge window must stay open while you print.
   If the phone cannot open `http://<pc-ip>:8787/`, the bridge is not
   running or the PC firewall blocked it.

## What the bridge does, exactly

- `GET /` — serves the Forge app files (the folder above this one).
- `POST /printer/<printer-ip>/<endpoint>` — forwards to
  `http://<printer-ip>:8898/<endpoint>` (Flashforge AD5X local API:
  `detail`, `uploadGcode`, `printGcode`, `control`, `gcodeList`,
  `gcodeThumb`, `product`), with CORS headers so the app can read the
  answer. Only private LAN addresses, only port 8898, only those
  endpoints — anything else is refused.
- `GET /bridge-status` — `{ ok, service, version, lanIps, printerIp,
  sameNetwork }` so the app can check the bridge and compare networks.
- `GET /bridge-network-check?printerIp=…` — same-network check only.
- `GET /assets/*` — redirects to the live pleadingsanity.co.uk site, so
  the logo images load.

## Safety

- **LAN ONLY, no password.** Never expose it to the internet (no port
  forwarding, no public IP). Anyone on your Wi-Fi could reach your
  printer through it — that is the point, and it is also the risk. Run
  it only while you are printing, on a Wi-Fi you trust, and close it
  when you are done.
- It only forwards to private addresses on port 8898. It will refuse a
  public address.
- Your serial number and check code stay on your own network. They are
  sent only to your printer, never anywhere else. **Never put them in
  the public repo, on the public site, or in a screenshot you share.**
  Chat only.

## If you have no PC to run it on

The bridge needs a computer on the same Wi-Fi that stays on while you
print — a PC, a laptop, or a Raspberry Pi. There is no phone-only way:
a phone browser cannot talk to the printer direct from the public
https site, and that is a browser rule no app can work around. If you
have a Pi, the same files run there (`node forge-bridge.js`).
