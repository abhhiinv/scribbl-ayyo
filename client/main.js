import { io } from "socket.io-client";
import './style.css';
import { undoLastStroke } from '../shared/canvas-actions.mjs';
import { AVATAR_COLORS, AVATAR_PARTS, normalizeAvatar, randomAvatar, createAvatarSvg } from './avatar.js';

// Connect to server (initially just to load the app, not necessarily to play)
// Robust reconnection settings for WiFi stability
const serverUrl = window.location.origin;
const socket = io(serverUrl, {
    reconnection: true,
    reconnectionAttempts: 20,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 30000,
    autoConnect: true
});

// Determine role from URL query params (if redirected)
const urlParams = new URLSearchParams(window.location.search);
const isRedirectedClient = urlParams.has('client');
if (isRedirectedClient) {
    console.log("Client connected via redirection!");
}

console.log(`Connecting to Skribbl Ayyo server at: ${serverUrl}`);

// Detect if running in Electron app (vs browser)
const isElectronApp = navigator.userAgent.toLowerCase().includes('electron');

// --- CONNECTION STATUS HANDLING ---
let wasConnected = false;
let reconnectOverlay = null;
let historyGuardActive = false;
let allowUnload = false;

function getSessionId() {
    let sid = sessionStorage.getItem('classgame_session_id');
    if (!sid) {
        sid = (window.crypto && crypto.randomUUID)
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        sessionStorage.setItem('classgame_session_id', sid);
    }
    return sid;
}

function ensureHistoryGuard() {
    if (!historyGuardActive) {
        history.pushState({ scribbleInGame: true }, '');
        historyGuardActive = true;
    }
}

window.addEventListener('popstate', () => {
    if (!historyGuardActive || gameState.screen === 'landing' || gameState.screen === 'join') {
        return;
    }

    const shouldLeave = window.confirm('Are you sure you want to leave the game?');
    if (!shouldLeave) {
        history.pushState({ scribbleInGame: true }, '');
        return;
    }

    historyGuardActive = false;
    allowUnload = true;
    if (socket.connected) socket.disconnect();
    window.location.href = '/';
});

window.addEventListener('beforeunload', (e) => {
    if (!allowUnload && (gameState.screen === 'lobby' || gameState.screen === 'game')) {
        e.preventDefault();
        e.returnValue = '';
    }
});

window.addEventListener('pagehide', () => {
    if (socket.connected) {
        socket.disconnect();
    }
});

function showReconnectOverlay() {
    if (reconnectOverlay) return;
    reconnectOverlay = document.createElement('div');
    reconnectOverlay.id = 'reconnect-overlay';
    reconnectOverlay.innerHTML = `
        <div class="reconnect-content">
            <div class="reconnect-spinner"></div>
            <h2>Reconnecting...</h2>
            <p>Please wait, connection lost</p>
        </div>
    `;
    document.body.appendChild(reconnectOverlay);
}

function hideReconnectOverlay() {
    if (reconnectOverlay) {
        reconnectOverlay.remove();
        reconnectOverlay = null;
    }
}

socket.on('connect', () => {
    console.log('Connected to server');
    hideReconnectOverlay();

    // Auto-rejoin only if we were already inside a lobby/game session
    if (wasConnected && gameState.name && gameState.screen !== 'landing' && gameState.screen !== 'join') {
        console.log('Reconnected! Auto-rejoining as:', gameState.name);
        socket.emit('join-game', {
            userName: gameState.name,
            avatar: gameState.avatar,
            sessionId: getSessionId()
        }, (response) => {
            if (response.success) {
                gameState.isHost = response.isHost;
                syncHostControls();
                console.log('Successfully rejoined the game');
            }
        });
    }
    wasConnected = true;
});

socket.on('disconnect', (reason) => {
    console.log('Disconnected:', reason);
    if (gameState.screen !== 'landing') {
        showReconnectOverlay();
    }
});

socket.on('reconnect_attempt', (attemptNumber) => {
    console.log(`Reconnection attempt ${attemptNumber}...`);
});

socket.on('reconnect_failed', () => {
    console.log('Failed to reconnect after all attempts');
    if (reconnectOverlay) {
        reconnectOverlay.querySelector('h2').textContent = 'Connection Failed';
        reconnectOverlay.querySelector('p').textContent = 'Please refresh the page';
    }
});

// --- STATE ---
let gameState = {
    screen: 'landing',
    name: '',
    avatar: randomAvatar(),
    isHost: false,
    players: [],
    drawerId: null,
    settings: {
        rounds: 3,
        drawTime: 80,
        wordCount: 3,
        hints: 2,
        difficulty: 'easy',
        customWords: '',
        language: 'en'
    }
};

// --- DOM ELEMENTS ---
const screens = {
    landing: document.getElementById('screen-landing'),
    join: document.getElementById('screen-join'),
    lobby: document.getElementById('screen-lobby'),
    game: document.getElementById('screen-game'),
    gameover: document.getElementById('screen-gameover')
};

// Landing
const inputName = document.getElementById('input-name');
const btnMakeGame = document.getElementById('btn-make-game');
const btnJoinGame = document.getElementById('btn-join-game');
const btnRandomAvatar = document.getElementById('btn-random-avatar');
const avatarPreview = document.getElementById('avatar-preview');
const avatarColorRow = document.getElementById('avatar-color-row');

// Join Screen
const ipPrefixSpan = document.getElementById('ip-prefix');
const inputIpSuffix = document.getElementById('input-ip-suffix');
const btnConnectIp = document.getElementById('btn-connect-ip');
const serverListContainer = document.getElementById('server-list');
const btnBackLanding = document.getElementById('btn-back-landing');

// Lobby
const lobbyInviteLink = document.getElementById('lobby-invite-link');
const btnCopyLink = document.getElementById('btn-copy-invite');
const lobbyPlayerList = document.getElementById('lobby-player-list');
const lobbyPlayerCount = document.getElementById('lobby-player-count');
const btnStartGame = document.getElementById('btn-start-game');
const lobbyChatMessages = document.getElementById('lobby-chat-messages');
const lobbyChatInput = document.getElementById('lobby-chat-input');
const serverIpSpan = document.getElementById('server-ip');

// Settings
const settingRounds = document.getElementById('setting-rounds');
const settingDrawTime = document.getElementById('setting-draw-time');
const settingWordCount = document.getElementById('setting-word-count');
const settingCustomWords = document.getElementById('setting-custom-words');
const settingMyWordsOnly = document.getElementById('setting-my-words-only');
const settingHints = document.getElementById('setting-hints');
const settingDifficulty = document.getElementById('setting-difficulty');

// Game
const gamePlayerList = document.getElementById('game-player-list');
const gameChatMessages = document.getElementById('game-chat-messages');
const gameChatInput = document.getElementById('game-chat-input');
const canvas = document.getElementById('drawing-canvas');
const ctx = canvas.getContext('2d');
const toolUndo = document.getElementById('tool-undo');

// --- INITIALIZATION ---
function init() {
    const savedName = localStorage.getItem('classgame_name');
    if (savedName) inputName.value = savedName;
    const savedAvatar = localStorage.getItem('classgame_avatar');
    if (savedAvatar) gameState.avatar = normalizeAvatar(savedAvatar);
    initializeAvatarColorRow();
    renderAvatar();
    initializeColorPalette();

    // If redirected client, auto-join if name is present
    if (isRedirectedClient && savedName) {
        // Wait for connection then join
        if (socket.connected) {
            gameState.name = savedName;
            joinGame();
        } else {
            socket.once('connect', () => {
                gameState.name = savedName;
                joinGame();
            });
        }
    }
}

function initializeColorPalette() {
    const colors = [
        '#ffffff', '#c1c1c1', '#ef130b', '#ff7100', '#ffe400', '#00cc00',
        '#00ff99', '#00b2ff', '#231fd3', '#a300ba', '#ff69b4', '#ffd1b3',
        '#000000', '#4c4c4c', '#740b07', '#c23800', '#e8a200', '#005510',
        '#008080', '#00569e', '#0e0865', '#550069', '#a0522d', '#63300d'
    ];

    const palette = document.getElementById('color-palette');
    colors.forEach((color) => {
        const swatch = document.createElement('div');
        swatch.className = 'color-swatch';
        if (color === '#000000') swatch.classList.add('active');
        swatch.style.backgroundColor = color;
        swatch.dataset.color = color;
        swatch.addEventListener('click', () => {
            document.querySelector('.color-swatch.active')?.classList.remove('active');
            swatch.classList.add('active');
            currentColor = color;
        });
        palette.appendChild(swatch);
    });
}

// --- NAVIGATION ---
function showScreen(screenName) {
    Object.values(screens).forEach(s => s.classList.add('hidden'));
    screens[screenName].classList.remove('hidden');
    gameState.screen = screenName;
    document.body.classList.toggle('in-game-mobile', screenName === 'game');
    if (screenName === 'lobby' || screenName === 'game' || screenName === 'gameover') {
        ensureHistoryGuard();
    }
    if (screenName === 'game') {
        syncMobileViewportHeight();
        setTimeout(resizeCanvas, 100);
    }
}

// --- AVATAR ---
function saveAvatar() {
    localStorage.setItem('classgame_avatar', JSON.stringify(gameState.avatar));
}

function initializeAvatarColorRow() {
    if (!avatarColorRow) return;
    avatarColorRow.innerHTML = '';
    AVATAR_COLORS.forEach((hex, idx) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'avatar-color-dot';
        dot.style.backgroundColor = hex;
        dot.dataset.colorIndex = String(idx);
        dot.title = `Color ${idx + 1}`;
        dot.addEventListener('click', () => {
            gameState.avatar.color = idx;
            saveAvatar();
            renderAvatar();
        });
        avatarColorRow.appendChild(dot);
    });
}

function renderAvatar() {
    avatarPreview.innerHTML = createAvatarSvg(gameState.avatar);
    if (avatarColorRow) {
        avatarColorRow.querySelectorAll('.avatar-color-dot').forEach(dot => {
            dot.classList.toggle('active', Number(dot.dataset.colorIndex) === gameState.avatar.color);
        });
    }
}

function cycleAvatarPart(part, dir) {
    const count = AVATAR_PARTS[part];
    if (!count) return;
    const current = Number.isFinite(gameState.avatar[part]) ? gameState.avatar[part] : 0;
    gameState.avatar[part] = (current + dir + count) % count;
    saveAvatar();
    renderAvatar();
}

function randomizeAvatar() {
    gameState.avatar = randomAvatar();
    saveAvatar();
    renderAvatar();
}

// --- DRAWING ---
let isDrawing = false;
let lastX = 0, lastY = 0;
let currentTool = 'brush';
let currentColor = '#000000';
let currentSize = 5;
let canvasActions = []; // Store all drawing actions for replay on resize
let currentStrokeId = 0;

function updateUndoButtonState() {
    if (toolUndo) {
        toolUndo.disabled = canvasActions.length === 0;
    }
}

// --- THROTTLING FOR WIFI OPTIMIZATION (ADAPTIVE) ---
let pendingLines = [];
let throttleTimer = null;
let currentThrottleMs = 80; // Default: safe for WiFi (80ms)
let lastPingTime = 0;
let connectionQuality = 'unknown'; // 'good', 'medium', 'slow', 'unknown'

// Measure connection quality and adapt throttle
function measureConnectionQuality() {
    const start = Date.now();
    socket.emit('ping-check', {}, () => {
        const latency = Date.now() - start;
        lastPingTime = latency;

        // Adaptive throttling based on latency
        if (latency < 50) {
            currentThrottleMs = 50;
            connectionQuality = 'good';
        } else if (latency < 100) {
            currentThrottleMs = 80;
            connectionQuality = 'medium';
        } else if (latency < 200) {
            currentThrottleMs = 120;
            connectionQuality = 'slow';
        } else {
            currentThrottleMs = 150;
            connectionQuality = 'very-slow';
        }

        console.log(`Connection: ${connectionQuality} (${latency}ms latency, throttle: ${currentThrottleMs}ms)`);
    });
}

// Measure on connect and periodically during game
socket.on('connect', () => {
    setTimeout(measureConnectionQuality, 1000); // Measure after 1s
});

// Re-measure every 30 seconds during gameplay
setInterval(() => {
    if (gameState.screen === 'game') {
        measureConnectionQuality();
    }
}, 30000);

function sendPendingLines() {
    if (pendingLines.length === 0) return;

    // Send all pending lines as a batch
    if (pendingLines.length === 1) {
        socket.emit('draw-line', pendingLines[0]);
    } else {
        socket.emit('draw-batch', pendingLines);
    }
    pendingLines = [];
}

function flushPendingLines() {
    if (throttleTimer) {
        clearTimeout(throttleTimer);
        throttleTimer = null;
    }
    sendPendingLines();
}

function queueLine(lineData) {
    pendingLines.push(lineData);
    canvasActions.push({ type: 'line', data: lineData });
    updateUndoButtonState();

    // Start throttle timer if not already running (uses adaptive interval)
    if (!throttleTimer) {
        throttleTimer = setTimeout(() => {
            sendPendingLines();
            throttleTimer = null;
        }, currentThrottleMs);
    }
}

function startDrawing(e) {
    if (gameState.screen !== 'game') return;
    if (!document.getElementById('canvas-overlay').classList.contains('hidden')) return;
    if (gameState.drawerId !== socket.id) return;

    isDrawing = true;
    currentStrokeId++;
    [lastX, lastY] = getCoordinates(e);

    if (currentTool === 'fill') {
        floodFill(lastX, lastY, currentColor);
        const fillData = { type: 'fill', x: lastX, y: lastY, color: currentColor, strokeId: currentStrokeId };
        canvasActions.push({ type: 'action', data: fillData });
        updateUndoButtonState();
        socket.emit('draw-action', fillData);
        isDrawing = false;
    } else {
        draw(e);
    }
}

function draw(e) {
    if (!isDrawing || gameState.drawerId !== socket.id) {
        isDrawing = false;
        return;
    }

    const [x, y] = getCoordinates(e);
    const color = currentColor;

    drawLine(lastX, lastY, x, y, color, currentSize);
    const lineData = { from: { x: lastX, y: lastY }, to: { x, y }, color, size: currentSize, strokeId: currentStrokeId };
    queueLine(lineData); // Use throttled queue instead of direct emit
    [lastX, lastY] = [x, y];
}

function stopDrawing() {
    isDrawing = false;
    // Send any remaining lines immediately when user stops drawing
    if (pendingLines.length > 0) {
        flushPendingLines();
    }
}

function getCoordinates(e) {
    const rect = canvas.getBoundingClientRect();
    const internalAspect = canvas.width / canvas.height;
    const rectAspect = rect.width / rect.height;

    // Account for object-fit: contain letterboxing — the canvas content
    // may be smaller than its bounding rect, with empty bars on the sides.
    let displayedWidth, displayedHeight, offsetX, offsetY;
    if (rectAspect > internalAspect) {
        displayedHeight = rect.height;
        displayedWidth = rect.height * internalAspect;
        offsetX = (rect.width - displayedWidth) / 2;
        offsetY = 0;
    } else {
        displayedWidth = rect.width;
        displayedHeight = rect.width / internalAspect;
        offsetX = 0;
        offsetY = (rect.height - displayedHeight) / 2;
    }

    const scaleX = canvas.width / displayedWidth;
    const scaleY = canvas.height / displayedHeight;

    let clientX, clientY;
    if (e.type.startsWith('touch')) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
    } else {
        clientX = e.clientX;
        clientY = e.clientY;
    }
    return [(clientX - rect.left - offsetX) * scaleX, (clientY - rect.top - offsetY) * scaleY];
}

function drawLine(x1, y1, x2, y2, color, size) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.closePath();
}

function floodFill(x, y, fillColor) {
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    const width = canvas.width, height = canvas.height;
    const startX = Math.floor(x), startY = Math.floor(y);
    if (startX < 0 || startX >= width || startY < 0 || startY >= height) return;

    const startIdx = (startY * width + startX) * 4;
    const targetR = data[startIdx], targetG = data[startIdx + 1], targetB = data[startIdx + 2], targetA = data[startIdx + 3];
    const fillR = parseInt(fillColor.substr(1, 2), 16);
    const fillG = parseInt(fillColor.substr(3, 2), 16);
    const fillB = parseInt(fillColor.substr(5, 2), 16);

    if (targetR === fillR && targetG === fillG && targetB === fillB && targetA === 255) return;

    // Helper to check if pixel matches target color
    function matchesTarget(idx) {
        return data[idx] === targetR && data[idx + 1] === targetG &&
            data[idx + 2] === targetB && data[idx + 3] === targetA;
    }

    const stack = [[startX, startY]];
    let iterations = 0;
    const maxIterations = width * height;

    while (stack.length > 0 && iterations < maxIterations) {
        iterations++;
        const [px, py] = stack.pop();

        // Skip if out of bounds
        if (px < 0 || px >= width || py < 0 || py >= height) continue;

        let idx = (py * width + px) * 4;
        if (!matchesTarget(idx)) continue;

        // Scan left
        let left = px;
        while (left > 0 && matchesTarget((py * width + left - 1) * 4)) {
            left--;
        }

        // Scan right and fill
        let right = left;
        while (right < width && matchesTarget((py * width + right) * 4)) {
            const i = (py * width + right) * 4;
            data[i] = fillR; data[i + 1] = fillG; data[i + 2] = fillB; data[i + 3] = 255;
            right++;
        }

        // Add pixels above and below to stack
        for (let scanX = left; scanX < right; scanX++) {
            if (py > 0 && matchesTarget(((py - 1) * width + scanX) * 4)) {
                stack.push([scanX, py - 1]);
            }
            if (py < height - 1 && matchesTarget(((py + 1) * width + scanX) * 4)) {
                stack.push([scanX, py + 1]);
            }
        }
    }
    ctx.putImageData(imageData, 0, 0);
}

function clearCanvas() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvasActions = [];
    currentStrokeId = 0;
    updateUndoButtonState();
}

function replayCanvasActions() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvasActions.forEach(item => {
        if (item.type === 'line') {
            const d = item.data;
            drawLine(d.from.x, d.from.y, d.to.x, d.to.y, d.color, d.size);
        } else if (item.type === 'action') {
            if (item.data.type === 'fill') {
                floodFill(item.data.x, item.data.y, item.data.color);
            }
        }
    });
}

// Fixed canvas resolution for consistency across all clients
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;

function syncMobileViewportHeight() {
    if (window.innerWidth <= 600 && window.visualViewport) {
        document.documentElement.style.setProperty('--mobile-vh', `${window.visualViewport.height}px`);
        if (gameState.screen === 'game') {
            window.scrollTo(0, 0);
            gameChatMessages.scrollTop = gameChatMessages.scrollHeight;
        }
    } else {
        document.documentElement.style.removeProperty('--mobile-vh');
    }
}

if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncMobileViewportHeight);
}
window.addEventListener('resize', syncMobileViewportHeight);

function resizeCanvas() {
    // Use fixed resolution - CSS handles the visual scaling
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;

    // Replay all actions at fixed resolution
    replayCanvasActions();
}
window.addEventListener('resize', resizeCanvas);

// --- EVENT LISTENERS ---
btnRandomAvatar.addEventListener('click', randomizeAvatar);

document.querySelectorAll('.avatar-arrow').forEach(btn => {
    btn.addEventListener('click', () => {
        const part = btn.dataset.part;
        const dir = parseInt(btn.dataset.dir, 10) || 1;
        cycleAvatarPart(part, dir);
    });
});

btnMakeGame.addEventListener('click', () => {
    const name = inputName.value.trim();
    if (!name) return alert("Please enter a name!");
    gameState.name = name;
    localStorage.setItem('classgame_name', name);

    // Start hosting
    socket.emit('start-hosting');

    // Wait for internal server to be ready (optional, but good practice)
    // For now, we trust the socket emit and proceed
    joinGame(); // Host always joins their own game
});

btnJoinGame.addEventListener('click', () => {
    const name = inputName.value.trim();
    if (!name) return alert("Please enter a name!");
    gameState.name = name;
    localStorage.setItem('classgame_name', name);

    showScreen('join');

    // Request local IP to fill prefix
    socket.emit('local-ip-info', {});

    // Start searching for servers
    startScanningForServers();
});

btnBackLanding.addEventListener('click', () => {
    showScreen('landing');
    // Stop scanning if needed (server handles timeout, but we could add explicit stop)
});

// Manual IP Connect
btnConnectIp.addEventListener('click', () => {
    const suffix = inputIpSuffix.value.trim();
    if (!suffix) return alert("Enter the last digits!");

    const prefix = ipPrefixSpan.textContent;
    const fullIp = prefix + suffix;
    const port = '3001'; // Default port

    connectToHost(fullIp, port);
});

function connectToHost(ip, port) {
    console.log(`Redirecting to host: http://${ip}:${port}`);
    // Redirect with ?client=true param to auto-join on arrival
    window.location.href = `http://${ip}:${port}/?client=true`;
}

// Server List Discovery
function startScanningForServers() {
    serverListContainer.innerHTML = '<div class="server-list-placeholder">Searching for games...</div>';
    socket.emit('find-servers');
}

socket.on('server-found', (info) => {
    // Remove placeholder if it exists
    const placeholder = serverListContainer.querySelector('.server-list-placeholder');
    if (placeholder) placeholder.remove();

    // Check if duplicate
    const existing = document.getElementById(`server-${info.ip}`);
    if (existing) return;

    const div = document.createElement('div');
    div.id = `server-${info.ip}`;
    div.className = 'server-item';
    div.innerHTML = `
        <div class="server-info-text">
            <strong>${info.name}</strong><br>
            <small>${info.ip}:${info.port}</small>
        </div>
        <button class="btn-small btn-green">Join</button>
    `;

    div.addEventListener('click', () => {
        connectToHost(info.ip, info.port);
    });

    serverListContainer.appendChild(div);
});

socket.on('local-ip-info', (data) => {
    // Update the prefix based on local IP (assuming /24 subnet)
    const parts = data.ip.split('.');
    if (parts.length === 4) {
        parts.pop(); // Remove last octet
        ipPrefixSpan.textContent = parts.join('.') + '.';
        gameState.localIpPrefix = parts.join('.') + '.';
    }
});

/** Copies text using Clipboard API when available, falling back to execCommand for plain HTTP LAN pages. */
async function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch (err) {
            console.warn('Clipboard API failed, using fallback:', err);
        }
    }

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);

    let copied = false;
    try {
        copied = document.execCommand('copy');
    } catch (err) {
        console.error('Fallback copy failed:', err);
    } finally {
        document.body.removeChild(textarea);
    }
    return copied;
}

btnCopyLink.addEventListener('click', async () => {
    const link = lobbyInviteLink.textContent.trim();
    if (!link || link === 'http://...') return;

    const copied = await copyTextToClipboard(link);
    btnCopyLink.textContent = copied ? 'Copied!' : 'Copy failed';
    setTimeout(() => {
        btnCopyLink.textContent = 'Copy';
    }, 2000);
});

lobbyChatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendChat(lobbyChatInput.value, 'lobby');
});
gameChatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendChat(gameChatInput.value, 'game');
});
gameChatInput.addEventListener('focus', () => {
    setTimeout(() => {
        syncMobileViewportHeight();
        gameChatMessages.scrollTop = gameChatMessages.scrollHeight;
    }, 150);
});

[settingRounds, settingDrawTime, settingWordCount, settingCustomWords, settingMyWordsOnly, settingHints, settingDifficulty].forEach(input => {
    input.addEventListener('change', () => {
        if (gameState.isHost) updateSettings();
    });
});

btnStartGame.addEventListener('click', () => {
    socket.emit('start-game');
});

function setActiveTool(tool) {
    currentTool = tool;
    document.querySelectorAll('.tool-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById(`tool-${tool}`)?.classList.add('active');
}

function performUndo() {
    if (gameState.screen !== 'game') return;
    if (!document.getElementById('canvas-overlay').classList.contains('hidden')) return;
    if (gameState.drawerId !== socket.id) return;

    flushPendingLines();
    if (canvasActions.length === 0) return;

    const undoneStrokeId = undoLastStroke(canvasActions);
    replayCanvasActions();
    updateUndoButtonState();
    socket.emit('draw-action', { type: 'undo', strokeId: undoneStrokeId });
}

document.getElementById('tool-pencil').addEventListener('click', () => setActiveTool('pencil'));
document.getElementById('tool-fill').addEventListener('click', () => setActiveTool('fill'));
toolUndo.addEventListener('click', performUndo);
document.getElementById('tool-clear').addEventListener('click', () => {
    flushPendingLines();
    clearCanvas();
    socket.emit('draw-action', { type: 'clear' });
});

document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        performUndo();
    }
});

canvas.addEventListener('mousedown', startDrawing);
canvas.addEventListener('mousemove', draw);
canvas.addEventListener('mouseup', stopDrawing);
canvas.addEventListener('mouseout', stopDrawing);
canvas.addEventListener('touchstart', (e) => { e.preventDefault(); startDrawing(e); });
canvas.addEventListener('touchmove', (e) => { e.preventDefault(); draw(e); });
canvas.addEventListener('touchend', stopDrawing);

// Force restart - return to lobby (triggered by host)
socket.on('force-restart', () => {
    console.log('Force restart received - returning to lobby');
    showScreen('lobby');
});

// Force restart button handler (Electron app only)
const btnForceRestart = document.getElementById('btn-force-restart');
if (btnForceRestart) {
    btnForceRestart.addEventListener('click', () => {
        if (confirm('Restart game? All players will return to lobby. Scores are preserved.')) {
            socket.emit('force-restart-game');
        }
    });
}

// --- SOCKET ACTIONS ---
function syncHostControls() {
    [settingRounds, settingDrawTime, settingWordCount, settingCustomWords, settingMyWordsOnly, settingHints, settingDifficulty].forEach(el => {
        el.disabled = !gameState.isHost;
    });
    if (gameState.isHost) {
        btnStartGame.classList.remove('hidden');
    } else {
        btnStartGame.classList.add('hidden');
    }
}

function joinGame() {
    socket.emit('join-game', {
        userName: gameState.name,
        avatar: gameState.avatar,
        sessionId: getSessionId()
    }, (response) => {
        if (response.success) {
            gameState.isHost = response.isHost;
            gameState.settings = response.settings;
            syncHostControls();
            if (!response.isLateJoiner) {
                enterLobby();
            }
        } else {
            alert(response.message);
        }
    });
}

function enterLobby() {
    showScreen('lobby');
    renderPlayerList();

    socket.emit('get-server-info', {}, (info) => {
        const hostFallback = (window.location.hostname && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1')
            ? window.location.hostname
            : info.ip;
        const displayIp = (info.ip && info.ip !== 'localhost') ? info.ip : hostFallback;
        serverIpSpan.textContent = `${displayIp}:${info.port}`;
        // Simple URL - no room code needed!
        lobbyInviteLink.textContent = `http://${displayIp}:${info.port}`;
    });

    syncHostControls();
}

function updateSettings() {
    const settings = {
        rounds: parseInt(settingRounds.value),
        drawTime: parseInt(settingDrawTime.value),
        wordCount: parseInt(settingWordCount.value),
        hints: parseInt(settingHints.value),
        difficulty: settingDifficulty.value,
        customWords: settingCustomWords.value,
        myWordsOnly: settingMyWordsOnly.checked,
        language: 'en'
    };
    socket.emit('update-settings', { settings });
}

function sendChat(message, context) {
    if (!message.trim()) return;
    socket.emit('send-chat', { message });
    if (context === 'lobby') lobbyChatInput.value = '';
    if (context === 'game') gameChatInput.value = '';
}

// --- SOCKET LISTENERS ---
socket.on('player-update', (players) => {
    gameState.players = players;
    const me = players.find(p => p.id === socket.id);
    if (me) {
        gameState.isHost = Boolean(me.isHost);
        syncHostControls();
    }
    renderPlayerList();
});

socket.on('game-sync', (syncData) => {
    console.log('Late joiner sync:', syncData);
    gameState.players = syncData.players;
    gameState.drawerId = syncData.drawerId;

    showScreen('game');
    document.getElementById('current-round').textContent = syncData.round;
    document.getElementById('total-rounds').textContent = syncData.totalRounds;
    document.getElementById('timer').textContent = syncData.timer;

    if (syncData.wordLength > 0) {
        document.getElementById('word-display').textContent = new Array(syncData.wordLength).fill('_').join(' ');
    }

    const toolbar = document.querySelector('.toolbar');
    if (toolbar) toolbar.style.display = 'none';

    const overlay = document.getElementById('canvas-overlay');
    if (syncData.status === 'drawing') {
        overlay.classList.add('hidden');
        setTimeout(() => {
            resizeCanvas();
            if (syncData.canvasActions) {
                canvasActions = [...syncData.canvasActions];
                replayCanvasActions();
                updateUndoButtonState();
            }
        }, 150);
    } else {
        const drawer = gameState.players.find(p => p.id === syncData.drawerId);
        document.getElementById('overlay-message').textContent = `${drawer ? drawer.name : 'Someone'} is choosing a word...`;
        overlay.classList.remove('hidden');
    }

    renderPlayerList();
    gameChatMessages.innerHTML = '';
    const div = document.createElement('div');
    div.className = 'chat-message system';
    div.textContent = 'You joined mid-game! Guess now, draw next round.';
    gameChatMessages.appendChild(div);
});

socket.on('settings-update', (settings) => {
    gameState.settings = settings;
    settingRounds.value = settings.rounds;
    settingDrawTime.value = settings.drawTime;
    settingWordCount.value = settings.wordCount;
    settingHints.value = settings.hints || 2;
    settingDifficulty.value = settings.difficulty || 'easy';
    settingCustomWords.value = settings.customWords;
    settingMyWordsOnly.checked = settings.myWordsOnly || false;
});

socket.on('hint-update', (hintDisplay) => {
    document.getElementById('word-display').textContent = hintDisplay;
});

socket.on('chat-message', (msg) => {
    const div = document.createElement('div');
    div.className = 'chat-message';
    if (msg.system) div.classList.add('system');
    if (msg.isCorrect) div.classList.add('correct-guess');
    div.innerHTML = msg.system ? msg.content : `<b>${escapeHtml(msg.sender)}:</b> ${escapeHtml(msg.content)}`;

    if (gameState.screen === 'lobby') {
        lobbyChatMessages.appendChild(div);
        lobbyChatMessages.scrollTop = lobbyChatMessages.scrollHeight;
    } else {
        gameChatMessages.appendChild(div);
        gameChatMessages.scrollTop = gameChatMessages.scrollHeight;
    }
});

socket.on('game-started', () => {
    showScreen('game');
    // Show restart button only for host in Electron app
    const btnRestart = document.getElementById('btn-force-restart');
    if (btnRestart && isElectronApp && gameState.isHost) {
        btnRestart.classList.remove('hidden');
    }
});

socket.on('timer-update', (time) => {
    document.getElementById('timer').textContent = time;
});

socket.on('turn-update', (data) => {
    document.getElementById('current-round').textContent = data.round;
    document.getElementById('total-rounds').textContent = data.totalRounds;
    gameState.drawerId = data.drawerId;
    renderPlayerList();

    document.getElementById('word-selection').classList.add('hidden');

    const isMe = data.drawerId === socket.id;
    const toolbar = document.querySelector('.toolbar');

    if (isMe) {
        if (toolbar) toolbar.style.display = 'flex';
        document.getElementById('overlay-message').textContent = "Choose a word!";
        document.getElementById('canvas-overlay').classList.remove('hidden');
    } else {
        if (toolbar) toolbar.style.display = 'none';
        const drawer = gameState.players.find(p => p.id === data.drawerId);
        document.getElementById('overlay-message').textContent = `${drawer ? drawer.name : 'Someone'} is choosing a word...`;
        document.getElementById('canvas-overlay').classList.remove('hidden');
    }
});

socket.on('word-selection', (words) => {
    const overlay = document.getElementById('canvas-overlay');
    const msg = document.getElementById('overlay-message');
    const wordSelDiv = document.getElementById('word-selection');
    const choices = wordSelDiv.querySelector('.word-choices');
    msg.textContent = 'Choose a word:';
    choices.innerHTML = words.map(w => `<button class="btn-word">${w}</button>`).join('');
    wordSelDiv.classList.remove('hidden');
    overlay.classList.remove('hidden');

    choices.querySelectorAll('.btn-word').forEach(btn => {
        btn.addEventListener('click', () => {
            socket.emit('select-word', { word: btn.textContent });
            wordSelDiv.classList.add('hidden');
            overlay.classList.add('hidden');
        });
    });
});

socket.on('drawing-phase-start', (data) => {
    document.getElementById('word-selection').classList.add('hidden');
    document.getElementById('canvas-overlay').classList.add('hidden');
    clearCanvas();
    document.getElementById('word-display').textContent = new Array(data.wordLength).fill('_').join(' ');

    const isDrawer = gameState.drawerId === socket.id;
    const toolbar = document.querySelector('.toolbar');
    if (toolbar) toolbar.style.display = isDrawer ? 'flex' : 'none';
});

socket.on('your-word', (word) => {
    document.getElementById('word-display').textContent = word;
});

socket.on('turn-end', (data) => {
    document.getElementById('overlay-message').textContent = `The word was: ${data.word}`;
    document.getElementById('canvas-overlay').classList.remove('hidden');
});

socket.on('game-ended', (data) => {
    const sorted = [...data.players].sort((a, b) => b.score - a.score);

    for (let i = 0; i < 3; i++) {
        const player = sorted[i];
        const place = i + 1;
        if (player) {
            document.getElementById(`winner-${place}-avatar`).innerHTML = createAvatarSvg(player.avatar);
            document.getElementById(`winner-${place}-name`).textContent = player.name;
            document.getElementById(`winner-${place}-score`).textContent = `${player.score} pts`;
        } else {
            document.getElementById(`winner-${place}-avatar`).textContent = '❓';
            document.getElementById(`winner-${place}-name`).textContent = '-';
            document.getElementById(`winner-${place}-score`).textContent = '0 pts';
        }
    }

    showScreen('gameover');
});

document.getElementById('btn-play-again').addEventListener('click', () => showScreen('lobby'));

socket.on('draw-line', (data) => {
    drawLine(data.from.x, data.from.y, data.to.x, data.to.y, data.color, data.size);
    canvasActions.push({ type: 'line', data });
    updateUndoButtonState();
});

// Handle batched drawing for WiFi optimization
socket.on('draw-batch', (lines) => {
    lines.forEach(data => {
        drawLine(data.from.x, data.from.y, data.to.x, data.to.y, data.color, data.size);
        canvasActions.push({ type: 'line', data });
    });
    updateUndoButtonState();
});

socket.on('draw-action', (data) => {
    if (data.type === 'clear') {
        clearCanvas();
    } else if (data.type === 'undo') {
        undoLastStroke(canvasActions, data.strokeId);
        replayCanvasActions();
        updateUndoButtonState();
    } else if (data.type === 'fill') {
        floodFill(data.x, data.y, data.color);
        canvasActions.push({ type: 'action', data });
        updateUndoButtonState();
    }
});

// --- HELPERS ---
function renderPlayerList() {
    const list = gameState.screen === 'lobby' ? lobbyPlayerList : gamePlayerList;
    lobbyPlayerCount.textContent = gameState.players.length;

    // Sort players by score for ranking (in game screen)
    const sortedForRank = [...gameState.players].sort((a, b) => b.score - a.score);
    const rankMap = new Map();
    sortedForRank.forEach((p, idx) => rankMap.set(p.id, idx + 1));

    // Sort the list for display as well (if in game)
    const displayList = gameState.screen === 'game' ? sortedForRank : gameState.players;

    list.innerHTML = '';
    displayList.forEach(p => {
        const div = document.createElement('div');
        div.className = 'player-item';
        if (p.id === socket.id) div.classList.add('is-me');
        if (p.hasGuessed) div.classList.add('has-guessed');
        if (p.disconnected) div.classList.add('disconnected');

        const isDrawer = gameState.drawerId === p.id;
        const rank = rankMap.get(p.id) || 0;

        div.innerHTML = `
            <span class="player-rank">${gameState.screen === 'game' ? rank + '.' : ''}</span>
            <div class="player-avatar-small">${createAvatarSvg(p.avatar)}</div>
            <div class="player-info">
                <span class="player-name">${escapeHtml(p.name)} ${p.isHost ? '👑' : ''} ${isDrawer ? '✏️' : ''}${p.disconnected ? ' (left)' : ''}</span>
                <span class="player-score">Points: ${p.score || 0}</span>
            </div>
        `;
        list.appendChild(div);
    });
}

function escapeHtml(text) {
    if (!text) return text;
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

init();
