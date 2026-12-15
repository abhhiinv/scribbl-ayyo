const express = require('express');
const http = require('http');
const https = require('https');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const NetworkDiscovery = require('./network-discovery');
const TLSConfig = require('./tls-config');
const { getCandidateIPs, getLocalIP } = require('./ip-utils');
const { undoLastStroke } = require('../shared/canvas-actions.mjs');

const LOCAL_IP = getLocalIP();
console.log('Local IP:', LOCAL_IP);

const app = express();
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

// TLS/HTTPS support
const USE_TLS = process.env.USE_TLS === 'true' || false;
let server;
if (USE_TLS) {
  const tlsConfig = new TLSConfig();
  server = https.createServer(tlsConfig.getCredentials(), app);
} else {
  server = http.createServer(app);
}

const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
  pingTimeout: 60000,      // Wait 60s before considering client disconnected
  pingInterval: 25000,     // Ping every 25s to keep connection alive
  connectTimeout: 30000    // Allow 30s for initial connection
});

const networkDiscovery = new NetworkDiscovery();

// --- GAME CONSTANTS ---
const MAX_PLAYERS = 20;
const MAX_CANVAS_ACTIONS = 2000;
console.log('TEST_MODE:', process.env.TEST_MODE);
const CONNECTION_RATE_LIMIT_MS = (process.env.TEST_MODE === 'true' || process.env.TEST_MODE === true) ? 0 : 100;

// Normalize text: remove accents and convert to lowercase for comparison (EASY mode)
function normalizeText(str) {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

// Exact text comparison with accents preserved (HARD mode) - just trim whitespace
function normalizeTextHard(str) {
  return str.trim();
}

const WORDS_EN = [
  "pen", "caterpillar", "rocket", "alligator", "pizza", "shirt", "kite", "eyes", "chair", "cup", "jacket", "hippo", "bird", "monster", 
  "bracelet", "coat", "balloon", "dinosaur", "head", "book", "mouse", "smile", "bridge", "blocks", "milk", "eye", "oval", "snowflake",
  "broom", "cheese", "lion", "lips", "beach", "cloud", "bus", "elephant", "sunglasses", "lemon", "star", "spoon", "boat", "turtle",
  "drum", "doll", "ant", "motorcycle", "bike", "pencil", "bunk bed", "moon", "inchworm", "slide", "hat", "cat", "tail", "helicopter",
  "square", "Mickey Mouse", "octopus", "door", "table", "egg", "bell", "nose", "spider", "horse", "finger", "glasses", "jar", "girl",
  "ear", "lizard", "flower", "snowman", "baby", "car", "bread", "blanket", "apple", "bench", "skateboard", "pig", "ice cream cone",
  "frog", "feet", "lollipop", "heart", "ears", "bed", "carrot", "person", "boy", "train", "truck", "bug", "legs", "bowl", "lamp", "desk",
  "purse", "light", "mountain", "snail", "basketball", "orange", "bear", "chicken", "grass", "cookie", "clock", "ghost", "spider web",
  "ocean", "monkey", "shoe", "dog", "face", "circle", "water", "butterfly", "house", "robot", "mouth", "branch", "worm", "socks", "grapes", 
  "crab", "banana", "computer", "bee", "whale", "seashell", "snake", "sun", "swing", "bat", "pie", "wheel", "bunny", "hand", "cherry", 
  "jellyfish", "tree", "stairs", "duck", "leaf", "dragon", "giraffe", "ball", "pants", "ring", "airplane", "candle", "cow", "cupcake", 
  "football", "hamburger", "bone", "corn", "trip", "cobra", "bottle", "curtains", "soap", "mailman", "banana peel", "railroad", "back", 
  "lipstick", "knee", "broccoli", "face", "tape", "hot dog", "shadow", "lawnmower", "table", "trash can", "rainbow", "hippopotamus", 
  "soda", "laundry basket", "city", "match", "hill", "violin", "mailbox", "tire", "pumpkin", "zebra", "shelf", "eel", "beach", 
  "salt and pepper", "ladder", "blue jeans", "address", "radish", "sea turtle", "dress", "lid", "family", "ladybug", "window", 
  "cheeseburger", "yo-yo", "frog", "whistle", "glove", "magazine", "church", "chameleon", "boot", "tongue", "hospital", "thief", 
  "smile", "potato", "hairbrush", "stork", "computer", "school", "heel", "pogo stick", "tent", "cucumber", "fox", "three-toed sloth", 
  "sprinkler", "garden", "blowfish", "crib", "wing", "brain", "net", "song", "drums", "bagel", "baby", "starfish", "corner", "carpet", 
  "bicycle", "strawberry", "horse", "rug", "puzzle", "snowball", "aircraft", "gate", "sidewalk", "pan", "marshmallow", "bell pepper", 
  "watering can", "plate", "jungle", "camera", "forehead", "towel", "surfboard", "coin", "watch", "chin", "key", "blimp", "cowboy", 
  "picture frame", "piano", "lake", "pirate", "box", "paw", "toast", "swimming pool", "silverware", "salt", "tissue", "shovel", 
  "hoof", "dominoes", "roller blading", "base", "rose", "spider web", "hopscotch", "spoon", "elbow", "pinwheel", "french fries", "log", 
  "doorknob", "bag", "attic", "beaver", "unicorn", "seahorse", "scar", "snowflake", "eraser", "jelly", "battery", "easel", "jar", "barn", 
  "bathtub", "paperclip", "photograph", "maid", "ring", "outside", "vase", "electrical outlet", "room", "birthday cake", "map", 
  "coconut", "spool", "chocolate chip cookie", "muffin", "ski", "stapler", "t-shirt", "lock", "braid", "seesaw", "half", "paper", "pizza", "dock", "shoulder", "lunchbox", "spring", "treasure", "queen", "fang", "round", "dragonfly", "newspaper", "mail", "knot", "tusk", "umbrella", "ticket", "lawn mower", "shark", "neck", "toothbrush", "hook", "wax", "mop", "beehive", "forest", "money", "napkin", "wreath", "music", "quilt", "chain", "backbone", "sheep", "banana split", "baseball", "basket", "printer", "cello", "circus", "whisk", "dimple", "hummingbird", "nest", "wrench", "fork", "garage", "stump", "pine tree", "saw", "stove", "toaster", "park", "hula hoop", "garbage", "peanut", "daddy longlegs", "hair", "bib", "spare", "light switch", "king", "headband", "America", "nature", "milk", "refrigerator", "mattress", "tennis", "popsicle", "stomach", "pajamas", "password", "nail", "stamp", "nut", "palace", "gingerbread man", "dog leash", "front porch", "wood", "mitten", "rhinoceros", "popcorn", "teeth", "stingray", "happy", "onion", "wall", "pen", "alarm clock", "door", "crayon", "swing", "maze", "jewelry", "golf", "gift", "bowtie", "fur", "gumball", "pear", "tiger", "peach", "washing machine", "doormat", "desk", "hockey", "crack", "cast", "flashlight", "dustpan", "scissors", "skate", "wallet", "sink", "coal", "brick", "hug", "doghouse", "deep", "pelican", "page", "lightsaber", "toe", "rake", "tulip", "torch", "teapot", "bucket", "trumpet", "paint", "hair dryer", "pineapple", "calendar", "pretzel", "candle", "sailboat", "storm", "tank", "volcano", "flute", "ironing board", "clam", "waist", "catfish", "top hat", "skirt", "astronaut", "rain", "button", "dollar", "spaceship", "fishing pole", "video camera", "penguin", "lemon", "poodle", "hip", "roof", "state", "claw", "clown", "rocking chair", "belt", "mini blinds", "airport", "cheetah", "spine", "pond", "cage", "mouse", "bomb", "ice", "cake", "cockroach", "batteries", "fist", "flamingo", "purse", "lighthouse", "manatee", "iPad", "telephone", "harp", "eagle", "electricity", "lobster", "cheek", "shallow", "suitcase", "campfire", "flagpole", "chalk", "artist", "skunk", "apple pie", "mushroom", "corndog", "smoke", "ship", "grill", "food", "cricket", "pencil", "TV", "rolly polly", "dolphin", "bathroom scale", "bubble", "porcupine", "owl", "stoplight", "chimney", "light bulb", "deer", "platypus", "globe", "tadpole", "cell phone", "river", "sunflower", "mouth",
  
  // Kerala Life
  "porotta", "payasam", "pazham pori", "chaya", "lungi", "mundu", "ksrtc bus", "lottery seller", "power cut", "toddy shop",
  "paddy field", "coconut tree", "rubber tapping", "karimeen", "gecko", "leech", "ammikkallu", "uruli", "bus conductor", "hartal",

  // Kerala Festivals & Places
  "onam", "vishu", "pookalam", "onathallu", "pulikali", "thrissur pooram", "vallam kali", "theyyam", "mohiniyattam", "chenda melam",
  "kalaripayattu", "margamkali", "oppana", "uriyadi", "chinese fishing net", "bekal fort", "athirappilly waterfall", "tea estate", "hornbill", "nettipattam"
];

// Only ONE room per server instance
let room = {
  hostId: null,
  status: 'lobby',
  settings: {
    rounds: 3,
    drawTime: 80,
    wordCount: 3,
    hints: 2,
    difficulty: 'easy',
    customWords: '',
    myWordsOnly: false,
    language: 'en'
  },
  players: [],
  game: {
    currentRound: 0,
    currentDrawerId: null,
    currentWord: null,
    timer: 0,
    interval: null,
    wordOptions: [],
    revealedIndices: [],
    hintTimeouts: [],
    canvasActions: [],
    lastRoundPoints: {},
    playersWhoHaveDrawnThisRound: new Set()  // Track who has drawn in current round
  }
};

// Store disconnected player scores for reconnection & scoreboard display
const disconnectedPlayers = new Map(); // normalizedName -> { name, score, avatar, hasDrawnThisRound, timestamp }

/** Returns public player fields for active players plus disconnected mid-game players for scoreboard/podium. */
function getDisplayPlayers() {
  const activePublic = room.players.map(p => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    score: p.score,
    isHost: p.isHost,
    hasGuessed: p.hasGuessed
  }));

  if (room.status === 'lobby' || disconnectedPlayers.size === 0) {
    return activePublic;
  }

  const disconnectedList = Array.from(disconnectedPlayers.entries()).map(([key, data]) => ({
    id: `disconnected:${key}`,
    name: data.name,
    avatar: data.avatar,
    score: data.score,
    isHost: false,
    hasGuessed: false,
    disconnected: true
  }));

  return [...activePublic, ...disconnectedList];
}

// Helper: Get random words
function getWords(count, settings) {
  if (settings && settings.myWordsOnly && settings.customWords) {
    const customWordList = settings.customWords.split(',').map(w => w.trim()).filter(w => w.length > 0);
    if (customWordList.length > 0) {
      const shuffled = customWordList.sort(() => 0.5 - Math.random());
      return shuffled.slice(0, Math.min(count, shuffled.length));
    }
  }

  // Select word pool based on language
  const baseWords = (settings && settings.language === 'gr') ? WORDS_GR : WORDS_EN;
  let wordPool = [...baseWords];

  if (settings && settings.customWords) {
    const customWordList = settings.customWords.split(',').map(w => w.trim()).filter(w => w.length > 0);
    wordPool = [...wordPool, ...customWordList];
  }

  const shuffled = wordPool.sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

// Helper: Levenshtein Distance
function levenshtein(a, b) {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const matrix = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j] + 1);
      }
    }
  }
  return matrix[b.length][a.length];
}

// --- CONNECTION RATE LIMITING ---
const lastConnectionTime = new Map();

io.on('connection', (socket) => {
  const clientIP = socket.handshake.address || 'unknown';
  const now = Date.now();

  // SKIP RATE LIMITING IN TEST MODE
  if (!process.env.TEST_MODE) {
    const lastTime = lastConnectionTime.get(clientIP);
    if (lastTime && (now - lastTime) < CONNECTION_RATE_LIMIT_MS) {
      console.log(`Rate limiting connection from ${clientIP}`);
      socket.disconnect(true);
      return;
    }
    lastConnectionTime.set(clientIP, now);
  }

  if (lastConnectionTime.size > 1000) {
    const cutoff = now - 60000;
    for (const [ip, time] of lastConnectionTime.entries()) {
      if (time < cutoff) lastConnectionTime.delete(ip);
    }
  }

  console.log('User connected:', socket.id, 'from', clientIP);

  // --- JOIN GAME (single room, no room ID needed) ---
  socket.on('join-game', (payload, callback) => {
    if (typeof callback !== 'function') return;
    const { userName, avatar, sessionId } = payload || {};
    const cleanName = typeof userName === 'string' ? userName.trim() : '';
    if (!cleanName) {
      return callback({ success: false, message: 'Please enter a valid name.' });
    }
    const normalizedName = cleanName.toLowerCase();
    const isLateJoiner = room.status !== 'lobby';

    // Replace existing active entry for the same socket, sessionId, or same-device name (prevents refresh duplicates)
    const existingSelfIndex = room.players.findIndex(p =>
      p.id === socket.id ||
      (sessionId && p.sessionId && p.sessionId === sessionId) ||
      (p.name.trim().toLowerCase() === normalizedName && p.ip === clientIP)
    );

    if (existingSelfIndex !== -1) {
      const oldPlayer = room.players[existingSelfIndex];
      const nameTakenByOther = room.players.some(
        (p, idx) => idx !== existingSelfIndex && p.name.trim().toLowerCase() === normalizedName
      );
      if (nameTakenByOther) {
        return callback({ success: false, message: `Name "${cleanName}" is already taken in this room!` });
      }

      const oldId = oldPlayer.id;
      const preservedHost = oldPlayer.isHost || room.hostId === oldId;

      if (oldId !== socket.id) {
        const oldSocket = io.sockets.sockets.get(oldId);
        if (oldSocket) {
          oldSocket.data.replaced = true;
          oldSocket.disconnect(true);
        }
      }

      if (preservedHost) room.hostId = socket.id;
      if (room.game.currentDrawerId === oldId) {
        room.game.currentDrawerId = socket.id;
      }
      if (room.game.playersWhoHaveDrawnThisRound.has(oldId)) {
        room.game.playersWhoHaveDrawnThisRound.delete(oldId);
        room.game.playersWhoHaveDrawnThisRound.add(socket.id);
      }

      room.players[existingSelfIndex] = {
        id: socket.id,
        name: cleanName,
        avatar,
        score: oldPlayer.score,
        isHost: preservedHost,
        hasGuessed: oldPlayer.hasGuessed,
        sessionId: sessionId || oldPlayer.sessionId || null,
        ip: clientIP
      };

      socket.join('game-room');
      io.to('game-room').emit('player-update', getDisplayPlayers());

      if (isLateJoiner) {
        const drawer = room.players.find(p => p.id === room.game.currentDrawerId);
        socket.emit('game-sync', {
          status: room.status,
          round: room.game.currentRound,
          totalRounds: room.settings.rounds,
          drawerId: drawer ? drawer.id : null,
          timer: room.game.timer,
          wordLength: room.game.currentWord ? room.game.currentWord.length : 0,
          canvasActions: room.game.canvasActions || [],
          players: getDisplayPlayers()
        });
      }

      return callback({
        success: true,
        isHost: preservedHost,
        settings: room.settings,
        isLateJoiner
      });
    }

    // Prevent another device from joining with a duplicate active name
    const duplicateNamePlayer = room.players.find(p => p.name.trim().toLowerCase() === normalizedName);
    if (duplicateNamePlayer) {
      return callback({ success: false, message: `Name "${cleanName}" is already taken in this room!` });
    }

    // Check max players
    if (room.players.length >= MAX_PLAYERS) {
      return callback({ success: false, message: `Room is full (max ${MAX_PLAYERS} players)` });
    }

    const isHost = room.players.length === 0;
    if (isHost) room.hostId = socket.id;

    // Check if this player was previously in the game (reconnection)
    let previousScore = 0;
    let hadDrawnThisRound = false;
    if (disconnectedPlayers.has(normalizedName)) {
      const prevData = disconnectedPlayers.get(normalizedName);
      previousScore = prevData.score;
      hadDrawnThisRound = Boolean(prevData.hasDrawnThisRound);
      disconnectedPlayers.delete(normalizedName);
      console.log(`Player ${cleanName} reconnected with ${previousScore} points`);
    }

    // Add player
    const player = {
      id: socket.id,
      name: cleanName,
      avatar,
      score: previousScore,
      isHost,
      hasGuessed: false,
      sessionId: sessionId || null,
      ip: clientIP
    };
    room.players.push(player);
    socket.join('game-room');

    if (isLateJoiner || hadDrawnThisRound) {
      room.game.playersWhoHaveDrawnThisRound.add(socket.id);
    }

    io.to('game-room').emit('player-update', getDisplayPlayers());
    io.to('game-room').emit('chat-message', {
      content: `${cleanName} joined the game!`,
      system: true
    });

    // Sync late joiner
    if (isLateJoiner) {
      const drawer = room.players.find(p => p.id === room.game.currentDrawerId);
      socket.emit('game-sync', {
        status: room.status,
        round: room.game.currentRound,
        totalRounds: room.settings.rounds,
        drawerId: drawer ? drawer.id : null,
        timer: room.game.timer,
        wordLength: room.game.currentWord ? room.game.currentWord.length : 0,
        canvasActions: room.game.canvasActions || [],
        players: getDisplayPlayers()
      });
    }

    callback({
      success: true,
      isHost,
      settings: room.settings,
      isLateJoiner
    });
  });

  socket.on('update-settings', ({ settings }) => {
    if (room.hostId !== socket.id) return;
    room.settings = settings;
    socket.to('game-room').emit('settings-update', settings);
  });

  socket.on('send-chat', ({ message }) => {
    const player = room.players.find(p => p.id === socket.id);
    if (!player) return;

    // GUESSING LOGIC
    if (room.status === 'drawing' && room.game.currentWord) {
      const isDrawer = room.game.currentDrawerId === socket.id;

      // Use difficulty setting for comparison
      const isHardMode = room.settings.difficulty === 'hard';
      const normalizeFunc = isHardMode ? normalizeTextHard : normalizeText;
      const targetWord = normalizeFunc(room.game.currentWord);
      const guess = normalizeFunc(message);

      if (isDrawer) {
        io.to('game-room').emit('chat-message', { sender: player.name, content: message, system: false });
        return;
      }

      if (player.hasGuessed) {
        io.to('game-room').emit('chat-message', { sender: player.name, content: message, system: false });
        return;
      }

      if (guess === targetWord) {
        player.hasGuessed = true;
        const totalTime = room.settings.drawTime;
        const timeLeft = room.game.timer;
        const ratio = timeLeft / totalTime;
        const pointsEarned = Math.max(100, Math.floor(2000 * ratio));

        player.score += pointsEarned;
        room.game.lastRoundPoints[player.id] = pointsEarned;
        const drawer = room.players.find(p => p.id === room.game.currentDrawerId);
        if (drawer) {
          drawer.score += Math.floor(pointsEarned * 0.5);
          room.game.lastRoundPoints[drawer.id] = (room.game.lastRoundPoints[drawer.id] || 0) + Math.floor(pointsEarned * 0.5);
        }

        io.to('game-room').emit('chat-message', {
          sender: player.name,
          content: `${player.name} guessed the word! (+${pointsEarned})`,
          system: true,
          isCorrect: true
        });

        io.to('game-room').emit('player-update', getDisplayPlayers());

        const guessers = room.players.filter(p => p.id !== room.game.currentDrawerId);
        if (guessers.every(p => p.hasGuessed)) endTurn();
        return;
      }

      // Close guess detection (always use easy mode normalization for this)
      const distTarget = normalizeText(room.game.currentWord);
      const distGuess = normalizeText(message);
      const dist = levenshtein(distGuess, distTarget);
      const threshold = distTarget.length > 5 ? 2 : 1;
      if (dist > 0 && dist <= threshold) {
        socket.emit('chat-message', { content: `'${message}' is close!`, system: true, isClose: true });
      }
    }

    io.to('game-room').emit('chat-message', { sender: player.name, content: message, system: false });
  });

  socket.on('start-game', () => {
    const minPlayers = process.env.TEST_MODE ? 1 : 2;
    if (room.hostId !== socket.id) {
      return;
    }
    if (room.players.length < minPlayers) {
      socket.emit('chat-message', { system: true, content: `Need at least ${minPlayers} player${minPlayers === 1 ? '' : 's'} to start the game!` });
      return;
    }
    startGame();
  });

  function isActiveDrawer(socketId) {
    return room.status === 'drawing' && room.game.currentDrawerId === socketId;
  }

  socket.on('select-word', (payload) => {
    const word = payload && payload.word;
    if (room.status !== 'selecting') return;
    if (room.game.currentDrawerId !== socket.id) return;
    if (!room.game.wordOptions.includes(word)) return;
    startDrawingPhase(word);
  });

  socket.on('draw-line', (data) => {
    if (!isActiveDrawer(socket.id)) return;
    try {
      if (room.game.canvasActions.length < MAX_CANVAS_ACTIONS) {
        room.game.canvasActions.push({ type: 'line', data });
      }
      socket.to('game-room').emit('draw-line', data);
    } catch (err) {
      console.error('Error in draw-line:', err);
    }
  });

  // Batched drawing for WiFi optimization - receives multiple lines at once
  socket.on('draw-batch', (lines) => {
    if (!isActiveDrawer(socket.id) || !Array.isArray(lines)) return;
    try {
      lines.forEach(data => {
        if (room.game.canvasActions.length < MAX_CANVAS_ACTIONS) {
          room.game.canvasActions.push({ type: 'line', data });
        }
      });
      socket.to('game-room').emit('draw-batch', lines);
    } catch (err) {
      console.error('Error in draw-batch:', err);
    }
  });

  socket.on('draw-action', (data) => {
    if (!isActiveDrawer(socket.id) || !data || typeof data !== 'object') return;
    try {
      if (data.type === 'clear') {
        room.game.canvasActions = [];
      } else if (data.type === 'undo') {
        undoLastStroke(room.game.canvasActions, data.strokeId);
      } else if (room.game.canvasActions.length < MAX_CANVAS_ACTIONS) {
        room.game.canvasActions.push({ type: 'action', data });
      }
      socket.to('game-room').emit('draw-action', data);
    } catch (err) {
      console.error('Error in draw-action:', err);
    }
  });

  socket.on('get-server-info', (data, callback) => {
    if (typeof data === 'function') callback = data;
    if (typeof callback !== 'function') return;
    const address = server.address();
    const ips = getCandidateIPs();
    callback({
      ip: ips[0] || 'localhost',
      ips,
      port: address ? address.port : (process.env.PORT || 3001)
    });
  });

  socket.on('local-ip-info', () => {
    socket.emit('local-ip-info', { ip: getLocalIP() });
  });

  // Ping check for client to measure latency and adapt throttling
  socket.on('ping-check', (data, callback) => {
    if (typeof data === 'function') callback = data;
    if (typeof callback === 'function') callback();
  });

  // Force restart game - host only - preserves player data but resets all game state
  socket.on('force-restart-game', () => {
    // Only host can restart
    if (room.hostId !== socket.id) {
      socket.emit('chat-message', { content: 'Only the host can restart the game!', system: true });
      return;
    }

    console.log('Host triggered force restart - preserving player data');

    // Clear all timers
    if (room.game.interval) clearInterval(room.game.interval);
    if (room.game.hintTimeouts) room.game.hintTimeouts.forEach(t => clearTimeout(t));

    // Preserve player data but reset their game state
    const preservedPlayers = room.players.map(p => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      score: p.score,  // Keep scores!
      isHost: p.isHost,
      hasGuessed: false,
      sessionId: p.sessionId,
      ip: p.ip
    }));

    // Reset game state completely
    disconnectedPlayers.clear();
    room.status = 'lobby';
    room.players = preservedPlayers;
    room.game = {
      currentRound: 0,
      currentDrawerId: null,
      currentWord: null,
      timer: 0,
      interval: null,
      wordOptions: [],
      revealedIndices: [],
      hintTimeouts: [],
      canvasActions: [],
      lastRoundPoints: {},
      playersWhoHaveDrawnThisRound: new Set()
    };

    // Notify all clients to return to lobby
    io.to('game-room').emit('force-restart');
    io.to('game-room').emit('player-update', getDisplayPlayers());
    io.to('game-room').emit('chat-message', {
      content: '🔄 Game restarted by host! Returning to lobby.',
      system: true
    });

    console.log('Game force restarted - players preserved:', preservedPlayers.map(p => p.name));
  });

  // --- HOSTING & DISCOVERY ---

  socket.on('start-hosting', () => {
    console.log(`Socket ${socket.id} started hosting`);
    const address = server.address();
    const port = address ? address.port : START_PORT;
    // Ensure discovery is ready (idempotent if already initialized)
    if (!networkDiscovery.port) {
      networkDiscovery.initialize(port, () => []);
    }
    networkDiscovery.startBroadcasting();
    socket.emit('hosting-started', { ip: getLocalIP(), port: port });
  });

  socket.on('stop-hosting', () => {
    console.log(`Socket ${socket.id} stopped hosting`);
    networkDiscovery.stopBroadcasting();
  });

  socket.on('find-servers', () => {
    console.log(`Socket ${socket.id} searching for servers`);

    // Immediate response with local IP for manual entry reference
    socket.emit('local-ip-info', { ip: getLocalIP() });

    const browser = networkDiscovery.findServers(
      (serverInfo) => socket.emit('server-found', serverInfo),
      (serverInfo) => socket.emit('server-lost', serverInfo)
    );

    // Stop searching after 10 seconds to save resources
    setTimeout(() => {
      if (browser) browser.stop();
    }, 10000);
  });


  socket.on('disconnect', () => {
    if (socket.data && socket.data.replaced) return;
    const playerIndex = room.players.findIndex(p => p.id === socket.id);
    if (playerIndex !== -1) {
      const player = room.players[playerIndex];
      const wasDrawer = room.game.currentDrawerId === socket.id;
      const wasInActiveRound = room.status === 'drawing' || room.status === 'selecting';

      // Preserve score & round-turn status during active games without keeping them in draw rotation
      if (room.status !== 'lobby') {
        const normalizedName = player.name.trim().toLowerCase();
        disconnectedPlayers.set(normalizedName, {
          name: player.name,
          score: player.score,
          avatar: player.avatar,
          hasDrawnThisRound: room.game.playersWhoHaveDrawnThisRound.has(player.id),
          timestamp: Date.now()
        });
        room.game.playersWhoHaveDrawnThisRound.delete(player.id);
        console.log(`Saved score ${player.score} for disconnected player ${player.name}`);
      }

      room.players.splice(playerIndex, 1);

      io.to('game-room').emit('chat-message', {
        content: `${player.name} left the game.`,
        system: true
      });

      if (room.hostId === socket.id && room.players.length > 0) {
        room.hostId = room.players[0].id;
        room.players[0].isHost = true;
        io.to('game-room').emit('chat-message', {
          content: `${room.players[0].name} is now the host.`,
          system: true
        });
      }

      if (room.players.length === 0) {
        // Reset room when all players leave
        resetRoom();
        disconnectedPlayers.clear(); // Clear saved scores when room resets
        console.log('All players left. Room reset.');
      } else {
        io.to('game-room').emit('player-update', getDisplayPlayers());

        // If the drawer left during an active round, end turn and start new one
        if (wasDrawer && wasInActiveRound && room.players.length >= 2) {
          console.log('Drawer left during active round - skipping to next turn');
          io.to('game-room').emit('chat-message', {
            content: '✏️ Drawer left! Skipping to next turn...',
            system: true
          });

          // Clear current turn state
          if (room.game.interval) clearInterval(room.game.interval);
          if (room.game.hintTimeouts) room.game.hintTimeouts.forEach(t => clearTimeout(t));
          room.game.hintTimeouts = [];
          room.game.currentWord = null;
          room.game.canvasActions = [];

          // Emit turn end with no word (since drawer left)
          io.to('game-room').emit('turn-end', { word: '(drawer left)' });

          // Start next turn after brief delay
          setTimeout(() => {
            if (room.players.length >= 2) {
              startTurn();
            }
          }, 3000);
        } else if (wasDrawer && wasInActiveRound && room.players.length < 2) {
          // Not enough players to continue
          console.log('Drawer left and not enough players - ending game');
          endGame();
        }
      }
    }
  });
});

// --- GAME LOGIC ---

function resetRoom() {
  if (room.game.interval) clearInterval(room.game.interval);
  if (room.game.hintTimeouts) room.game.hintTimeouts.forEach(t => clearTimeout(t));

  room = {
    hostId: null,
    status: 'lobby',
    settings: {
      rounds: 3,
      drawTime: 80,
      wordCount: 3,
      hints: 2,
      difficulty: 'easy',
      customWords: '',
      myWordsOnly: false,
      language: 'en'
    },
    players: [],
    game: {
      currentRound: 0,
      currentDrawerId: null,
      currentWord: null,
      timer: 0,
      interval: null,
      wordOptions: [],
      revealedIndices: [],
      hintTimeouts: [],
      canvasActions: [],
      playersWhoHaveDrawnThisRound: new Set()
    }
  };
}

function startGame() {
  disconnectedPlayers.clear();
  room.status = 'playing';
  room.game.currentRound = 1;
  room.game.currentDrawerId = null;
  room.game.playersWhoHaveDrawnThisRound = new Set();
  io.to('game-room').emit('game-started');
  startTurn();
}

function startTurn() {
  room.players.forEach(p => p.hasGuessed = false);
  io.to('game-room').emit('player-update', getDisplayPlayers());

  room.game.lastRoundPoints = {};

  // Find next player who hasn't drawn this round
  // Get current drawer's index (or -1 if none)
  let currentIndex = room.game.currentDrawerId
    ? room.players.findIndex(p => p.id === room.game.currentDrawerId)
    : -1;

  let foundDrawer = false;
  let checkedCount = 0;

  while (!foundDrawer && checkedCount < room.players.length) {
    currentIndex++;

    if (currentIndex >= room.players.length) {
      currentIndex = 0;
    }

    const potentialDrawer = room.players[currentIndex];
    if (!potentialDrawer) break;

    // Check if this player has already drawn this round
    if (!room.game.playersWhoHaveDrawnThisRound.has(potentialDrawer.id)) {
      foundDrawer = true;
      room.game.currentDrawerId = potentialDrawer.id;
    }

    checkedCount++;
  }

  // If everyone has drawn, start new round
  if (!foundDrawer || room.game.playersWhoHaveDrawnThisRound.size >= room.players.length) {
    room.game.currentRound++;
    room.game.playersWhoHaveDrawnThisRound = new Set();

    if (room.game.currentRound > room.settings.rounds) {
      endGame();
      return;
    }

    // Continue rotation: find next player after last drawer
    let lastDrawerIndex = room.game.currentDrawerId
      ? room.players.findIndex(p => p.id === room.game.currentDrawerId)
      : -1;

    let nextIndex = (lastDrawerIndex + 1) % room.players.length;
    if (room.players.length > 0) {
      room.game.currentDrawerId = room.players[nextIndex].id;
    }
  }

  const drawer = room.players.find(p => p.id === room.game.currentDrawerId);
  if (!drawer) {
    console.error('No drawer found!');
    return;
  }

  // Mark this player as having drawn this round
  room.game.playersWhoHaveDrawnThisRound.add(drawer.id);

  room.status = 'selecting';
  room.game.wordOptions = getWords(room.settings.wordCount || 3, room.settings);

  io.to('game-room').emit('turn-update', {
    drawerId: drawer.id,
    round: room.game.currentRound,
    totalRounds: room.settings.rounds
  });

  io.to(drawer.id).emit('word-selection', room.game.wordOptions);

  startTimer(15, () => {
    const randomWord = room.game.wordOptions[Math.floor(Math.random() * room.game.wordOptions.length)];
    startDrawingPhase(randomWord);
  });
}

function startDrawingPhase(word) {
  room.status = 'drawing';
  room.game.currentWord = word;
  room.game.revealedIndices = [];
  room.game.canvasActions = [];

  if (room.game.hintTimeouts) room.game.hintTimeouts.forEach(t => clearTimeout(t));
  room.game.hintTimeouts = [];

  io.to('game-room').emit('drawing-phase-start', {
    wordLength: word.length,
    drawTime: room.settings.drawTime
  });

  const drawer = room.players.find(p => p.id === room.game.currentDrawerId);
  if (drawer) {
    io.to(drawer.id).emit('your-word', word);
  }

  const requestedHints = room.settings.hints || 2;
  // Don't reveal more than half the (non-space) letters of short words
  const letterCount = word.replace(/\s/g, '').length;
  const maxHints = Math.max(0, Math.floor((letterCount - 1) / 2));
  const numHints = Math.min(requestedHints, maxHints);
  const drawTime = room.settings.drawTime;

  for (let i = 1; i <= numHints; i++) {
    const hintTime = Math.max(1000, Math.floor((drawTime - 5) * (i / (numHints + 1))) * 1000);
    const timeout = setTimeout(() => revealHint(), hintTime);
    room.game.hintTimeouts.push(timeout);
  }

  startTimer(room.settings.drawTime, () => endTurn());
}

function revealHint() {
  const word = room.game.currentWord;
  if (!word) return;

  const availableIndices = [];
  for (let i = 0; i < word.length; i++) {
    if (word[i] !== ' ' && !room.game.revealedIndices.includes(i)) {
      availableIndices.push(i);
    }
  }
  if (availableIndices.length === 0) return;

  const randomIndex = availableIndices[Math.floor(Math.random() * availableIndices.length)];
  room.game.revealedIndices.push(randomIndex);

  let hintDisplay = '';
  for (let i = 0; i < word.length; i++) {
    if (word[i] === ' ') hintDisplay += '  ';
    else if (room.game.revealedIndices.includes(i)) hintDisplay += word[i] + ' ';
    else hintDisplay += '_ ';
  }

  const drawer = room.players.find(p => p.id === room.game.currentDrawerId);
  if (!drawer) return;
  room.players.forEach(p => {
    if (p.id !== drawer.id) io.to(p.id).emit('hint-update', hintDisplay.trim());
  });
}

function endTurn() {
  if (room.game.hintTimeouts) {
    room.game.hintTimeouts.forEach(t => clearTimeout(t));
    room.game.hintTimeouts = [];
  }

  io.to('game-room').emit('turn-end', { word: room.game.currentWord });
  // Wait 8 seconds between turns to allow WiFi clients to reconnect
  const delay = process.env.TEST_MODE ? 0 : 8;
  startTimer(delay, () => startTurn());
}

function endGame() {
  if (room.game.interval) clearInterval(room.game.interval);
  if (room.game.hintTimeouts) room.game.hintTimeouts.forEach(t => clearTimeout(t));
  room.game.hintTimeouts = [];
  room.game.canvasActions = [];

  io.to('game-room').emit('game-ended', { players: getDisplayPlayers() });
  disconnectedPlayers.clear();

  // Reset to lobby
  room.status = 'lobby';
  room.game.currentRound = 0;
  room.game.currentDrawerId = null;
  room.game.currentWord = null;
  room.game.timer = 0;
  room.game.wordOptions = [];
  room.game.revealedIndices = [];

  room.players.forEach(p => {
    p.score = 0;
    p.hasGuessed = false;
  });

  console.log('Game ended. Room reset to lobby.');
}

function startTimer(seconds, onComplete) {
  if (room.game.interval) clearInterval(room.game.interval);

  room.game.timer = seconds;
  io.to('game-room').emit('timer-update', room.game.timer);

  const intervalMs = process.env.TEST_MODE ? 50 : 1000;
  room.game.interval = setInterval(() => {
    room.game.timer--;
    io.to('game-room').emit('timer-update', room.game.timer);
    if (room.game.timer <= 0) {
      clearInterval(room.game.interval);
      if (onComplete) onComplete();
    }
  }, intervalMs);
}

const START_PORT = parseInt(process.env.PORT) || 3001;
let serverInstance;

function startServer(port) {
  return new Promise((resolve, reject) => {
    serverInstance = server.listen(port, () => {
      const actualPort = server.address().port;
      console.log(`Server running on http://${getLocalIP()}:${actualPort}`);

      // Initialize Discovery with the actual port
      networkDiscovery.initialize(actualPort, () => {
        return [{
          id: 'main',
          name: 'Skribbl Ayyo', // Simple name for now
          count: room.players.length
        }];
      });

      console.log('Students can join at this URL directly - no room code needed!');
      resolve(actualPort);
    }).on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.log(`Port ${port} is busy, trying ${port + 1}...`);
        // Recursive call needs to propagate the promise
        startServer(port + 1).then(resolve).catch(reject);
      } else {
        console.error('Server error:', err);
        reject(err);
      }
    });
  });
}

function stopServer() {
  return new Promise((resolve, reject) => {
    if (serverInstance) {
      if (serverInstance.closeAllConnections) {
        serverInstance.closeAllConnections();
      }
      serverInstance.close((err) => {
        if (err) {
          console.error('Error closing server:', err);
          // resolve anyway to allow app to exit
          resolve();
          return;
        }
        resolve();
      });
    } else {
      resolve();
    }
  });
}

// Only auto-start if run directly (not imported)
if (require.main === module) {
  startServer(START_PORT);
}

// Global error handling
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Promise Rejection:', reason);
});

module.exports = { startServer, stopServer, app, server };
