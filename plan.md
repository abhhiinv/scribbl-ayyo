# **Build plan: a lightweight LAN Scribble game for 15–20 players**

I've found an existing project that is unusually close to what you're trying to build:

[**kalotrapezis/classGame**](https://github.com/kalotrapezis/classGame?utm_source=chatgpt.com)

Best feature match

# **Skribbl Ayyo**

A local-network drawing and guessing game inspired by Skribbl.io.

Maximum players in source

**20**

Frontend

**Vanilla JavaScript**

Drawing

**HTML5 Canvas**

Communication

**Socket.IO**

It already includes multiplayer drawing, scoring, chat, hints, reconnect support, custom words, and a LAN joining mechanism.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://github.com\&sz=32)

GitHub+2



Repository version identifies itself as v2.2.2.

This is a better starting point than building the whole game ourselves.

There are some issues we must address before using it, though. I inspected its source rather than relying only on its README:

- It has an unnecessary Electron desktop-app dependency.
- Its documented `npm start` launches Electron; the actual lightweight server command is `npm run server`.
- Its README, package metadata and GitHub license information disagree (MIT, ISC and GPL-3.0 respectively).
- The drawing event handlers need an authorization fix so that only the current drawer can broadcast drawing actions.

The last point is important: I wouldn't expose the unmodified game to your friends before fixing it.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://raw.githubusercontent.com\&sz=32)

GitHub+3



**My proposal: use Skribbl Ayyo as the starting codebase, retain its working game mechanics, and remove unnecessary components.**

## **1. Final architecture**

We're going to simplify the project into one local web application.

**Your ASUS TUF laptop**

Windows 11 · Node.js

**One Node.js server**

**Express**

Serves the game website

**Socket.IO**

Synchronizes the game

**Local Wi-Fi network**

15–20 player devices

We will retain:

- Vanilla JavaScript instead of React.
- HTML5 Canvas for drawing.
- Socket.IO for live communication.
- Express for website hosting.
- In-memory storage for scores, rooms and game state.

The existing frontend is built with Vite, but Vite is only needed when building the website. It won't run during gameplay. The server already supports batching drawing updates for Wi-Fi optimization.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://raw.githubusercontent.com\&sz=32)

GitHub+2



**No Nginx, Docker, database, Redis, Electron runtime or separate frontend server.**

## **2. Phase 1 — Prepare your laptop**

Install these two tools:

| Software                                                                    | Purpose                                     |
| --------------------------------------------------------------------------- | ------------------------------------------- |
| [Node.js 24 LTS](https://nodejs.org/en/download?utm_source=chatgpt.com)     | Runs the game server and builds the website |
| [Git for Windows](https://git-scm.com/downloads/win?utm_source=chatgpt.com) | Downloads and manages the project           |

Node 24 satisfies the Vite 7 requirements. Node 26 is also in LTS as of December 2026.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://vite.dev\&sz=32)

Vite+1



Open PowerShell and verify:

```
node -v
npm -v
git --version
```

## **3. Phase 2 — Clone the existing project**

We will maintain our own local copy so that changes don't affect the original repository.

```
cd D:\

git clone https://github.com/kalotrapezis/classGame.git ScribbleLAN

cd ScribbleLAN

git switch -c lan-lightweight
```

Your project structure will look approximately like this:

```
ScribbleLAN/
│
├── client/
│   ├── index.html
│   ├── src/
│   ├── public/
│   └── package.json
│
├── server/
│   ├── index.js
│   ├── public/
│   ├── package.json
│   └── network-discovery.js
│
├── LICENSE
└── README.md
```

### **Install server dependencies**

```
cd server

npm install --omit=dev
```

This skips development dependencies, including Electron and its packaging tools. We won't use the Electron application.

### **Install frontend dependencies and build**

```
cd ..\client

npm install

npm run build
```

The existing build command puts the compiled website directly into `server/public`.

Verify that the website was generated:

```
Test-Path ..\server\public\index.html
```

Expected output:

```
True
```

This is important: we want the backend to serve the finished website itself, not run another development server.

## **4. Phase 3 — Make the necessary modifications**

Before inviting people, I would make four changes.

| Modification                            | Reason                             | Priority  |
| --------------------------------------- | ---------------------------------- | --------- |
| Restrict drawing to the current drawer  | Prevent other players from drawing | Essential |
| Validate selected words                 | Prevent invalid word submissions   | Essential |
| Simplify network discovery              | Reduce unnecessary dependencies    | Optional  |
| Remove Electron packaging configuration | Keep the project web-server-only   | Optional  |

### **Critical drawing fix**

Open:

```
server/index.js
```

Search for these three handlers:

```
socket.on('draw-line', ...)
socket.on('draw-batch', ...)
socket.on('draw-action', ...)
```

The existing server broadcasts these drawing events without checking whether the sender is the active drawer.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://raw.githubusercontent.com\&sz=32)

GitHub



Add this guard at the beginning of each event handler:

```
if (
    room.status !== 'drawing' ||
    room.game.currentDrawerId !== socket.id
) {
    return;
}
```

Now only the person whose turn it is can modify the shared canvas.

Also, in the `select-word` handler, validate that the chosen word exists in the server's available options:

```
if (!room.game.wordOptions.includes(word)) {
    return;
}
```

This is a small but important improvement.

**Don't start deleting networking modules or changing the drawing engine yet.** First get the unmodified project running and apply the essential fixes. We can remove optional features after we know what works.

## **5. Phase 4 — Start the game server**

Go to the server directory:

```
cd ..\server
```

Set the port:

```
$env:PORT = "3001"
```

Start the actual Node.js game server:

```
npm run server
```

Important: Do not use `npm start`. That command launches Electron in this repository. `npm run server` executes `node index.js`.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://raw.githubusercontent.com\&sz=32)

GitHub+1



You should see a message indicating that the server is running on port 3001.

Keep this PowerShell window open while playing.

### **Open the game**

On your laptop:

```
http://localhost:3001
```

On phones connected to your laptop hotspot:

GAME URL

# [**http://192.168.137.1:3001**](http://192.168.137.1:3001?utm_source=chatgpt.com)

&#x20;Copy game URL

192.168.137.1 is the hotspot IP you provided earlier.

Use this address even if the server prints a different local IP, provided the hotspot still has the same IP.

### **Windows Firewall**

If your phone cannot open the game, add an inbound firewall rule. Run PowerShell as Administrator:

```
New-NetFirewallRule `
  -DisplayName "Scribble LAN TCP 3001" `
  -Direction Inbound `
  -Action Allow `
  -Protocol TCP `
  -LocalPort 3001 `
  -RemoteAddress 192.168.137.0/24 `
  -Profile Any
```

This restricts the rule to your hotspot subnet rather than opening the game port to every remote network.

If the server starts on another port because 3001 is occupied, adjust the rule and URL accordingly.

## **6. Phase 5 — Test before playing with everyone**

Do not immediately invite 20 people.

Use this testing sequence:

**Testing checklist**

0/9

Start the server and open the game on your laptop.

Connect one phone and join the same game.

Connect a second phone and verify both appear in the lobby.

Start a round and verify drawing synchronizes on all devices.

Test guessing, scoring, timers and round transitions.

Disconnect and reconnect a player.

Test with 8 devices.

Test with 12–15 devices.

Test with 20 devices.

One important distinction:

- If the ninth device cannot connect to your hotspot, that's a Wi-Fi limitation.
- If it connects to Wi-Fi but cannot open the game, investigate firewall, IP or server configuration.
- If it opens the game but drawing is delayed, investigate the game synchronization and network load.

The earlier PowerShell output does not establish the hotspot's maximum client count. We need an actual connection test.

**If Windows really caps your hotspot at eight clients, use a Wi-Fi router/access point for the event.** No amount of game-server optimization will bypass that limitation. You don't need an internet connection for the router.

## **7. What the finished version should look like**

[How to join the same public lobby on Skribbl ? | by Biswajit | Medium](https://images.openai.com/static-rsc-4/qfZMXjf7azRha1IscDwe3OZfhSmHM1B2P8ACOdaaCd44IlkDk5yoggglaPlB2a4DRdrxapkD7YQ7c3dvt_WXVb1fzjKb4_sFaAcHnOP1d0kleXzmsWeCJsUG3gP---tx4Bx3bmHsKDslvP3TI9XuYSvbSNKTx_Lk4YybglFremY?purpose=inline)

[The best team building activities for remote teams](https://images.openai.com/static-rsc-4/adR3VzNsZyb5a1oA-5Yib_7IXMpvFXmHJlIWRsffrZUCQzwV_Bgs_ANCKt9XJmfVIEPhGinOu1XnRZEzbmcgm0LY73xcExfqbLO8AAN7dmY_CZAUcRmD7gRbjPmz_ZFYjnyx5kM9FztwPiPC5xj4Q-HSaaCg9LUjN2pEDGCG1vM?purpose=inline)

[My best skribbl.io drawing - Album on Imgur](https://images.openai.com/static-rsc-4/qbQnZds2b_8BSLvLFzVZGLka98tCKYdE_DOtWkdcxBODZUbIwpZo7NYvYj2boHxZF3r7F7Cnh4zIkjtH63aWcMw8xNBi9XswqNlNnAFRwbsKoUgXuv4BEYb4cPgZEXn0Ezhx5Rh_PAIAjtL_kGpAOjWCnAH4mUb0nThW_lQEN_4?purpose=inline)

9

Our target is a simple game with:

| Feature        | Requirement                         |
| -------------- | ----------------------------------- |
| Players        | 15–20                               |
| Rooms          | One shared private LAN game         |
| Player names   | Yes                                 |
| Drawing        | Pencil, eraser, colors, undo, clear |
| Word selection | Three choices                       |
| Chat           | Real-time guesses                   |
| Scoring        | Automatic                           |
| Timer          | Server-controlled                   |
| Rounds         | Configurable                        |
| Custom words   | Yes                                 |
| Mobile support | Touch drawing                       |
| Internet       | Not required during gameplay        |
| Database       | None                                |

The source currently implements a single game room with a 20-player limit, which actually suits this particular use case.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://raw.githubusercontent.com\&sz=32)

GitHub+1



### **Two final considerations**

**Reliability:** Skribbl Ayyo has very low public adoption (zero GitHub stars at the time checked) and describes itself as AI-vibecoded. I have inspected its source and configuration, but have not independently run or load-tested it. Treat it as a promising starting point, not a verified production-ready game.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://github.com\&sz=32)

GitHub+1



**Licensing:** Its GitHub license, README and package metadata disagree. The actual `LICENSE` file is GPL-3.0, so preserve it and its notices until the author clarifies the discrepancy.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://raw.githubusercontent.com\&sz=32)

GitHub+2



## **My recommended execution order**

Don't do all the modifications at once.

1. Clone Skribbl Ayyo.
2. Install dependencies without Electron.
3. Build the frontend.
4. Start the server and connect your own phone.
5. Fix drawing authorization.
6. Test with progressively more devices.
7. Remove unnecessary modules only after everything works.

**The first milestone is simple: get the existing game running on your laptop and open it successfully from your phone using&#x20;**`192.168.137.1:3001`**.** Once that works, we can turn it into the lightweight, customized version without breaking the underlying game.