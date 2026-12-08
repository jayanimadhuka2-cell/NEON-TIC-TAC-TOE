// ==============================================
// NEON TIC TAC TOE - COMPLETE GAME
// Moving Marks + 5 Levels + XP + Smart Computer
// ==============================================

"use strict";

// ---------- DOM ELEMENTS ----------
const cells = [...document.querySelectorAll(".cell")];
const modeButtons = [...document.querySelectorAll(".mode-btn")];
const levelsGrid = document.getElementById("levelsGrid");
const difficultySection = document.getElementById("difficultySection");

const turnText = document.getElementById("turnText");
const resultMessage = document.getElementById("resultMessage");
const scoreXElement = document.getElementById("scoreX");
const scoreOElement = document.getElementById("scoreO");
const scoreDrawElement = document.getElementById("scoreDraw");
const countXElement = document.getElementById("countX");
const countOElement = document.getElementById("countO");
const nameX = document.getElementById("nameX");
const nameO = document.getElementById("nameO");

const restartBtn = document.getElementById("restartBtn");
const resetBtn = document.getElementById("resetBtn");
const totalXPElement = document.getElementById("totalXP");
const currentLevelName = document.getElementById("currentLevelName");
const xpProgressText = document.getElementById("xpProgressText");
const winProgressText = document.getElementById("winProgressText");
const progressFill = document.getElementById("progressFill");
const nextLevelText = document.getElementById("nextLevelText");
const modeNote = document.getElementById("modeNote");
const unlockToast = document.getElementById("unlockToast");
const toastTitle = document.getElementById("toastTitle");
const toastDescription = document.getElementById("toastDescription");

// ---------- GAME SETTINGS ----------
const STORAGE_KEY = "neonTicTacToeProgress";
const winningCombinations = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

const levels = [
  { id: 1, name: "BEGINNER", xp: 0, wins: 0, depth: 1, nodes: 80, mistakeChance: 0.55 },
  { id: 2, name: "CHALLENGER", xp: 100, wins: 2, depth: 2, nodes: 350, mistakeChance: 0.30 },
  { id: 3, name: "EXPERT", xp: 250, wins: 5, depth: 4, nodes: 1800, mistakeChance: 0.12 },
  { id: 4, name: "MASTER", xp: 450, wins: 9, depth: 4, nodes: 1200, mistakeChance: 0.28 },
  { id: 5, name: "LEGEND", xp: 700, wins: 14, depth: 6, nodes: 5000, mistakeChance: 0.12 }
];

let board = Array(9).fill("");
let moveHistory = { X: [], O: [] };
let currentPlayer = "X";
let gameActive = true;
let gameMode = "computer";
let scores = { X: 0, O: 0, draw: 0 };
let computerTimer = null;
let toastTimer = null;
let audioContext = null;

let playerProgress = loadProgress();
let selectedLevel = Math.min(
  Math.max(playerProgress.selectedLevel, 1),
  getUnlockedLevelFromProgress(playerProgress)
);

// ---------- SAVE / LOAD ----------
function loadProgress() {
  const defaults = { xp: 0, wins: 0, selectedLevel: 1 };

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || typeof saved !== "object") return defaults;

    return {
      xp: Number.isFinite(saved.xp) ? Math.max(0, saved.xp) : 0,
      wins: Number.isFinite(saved.wins) ? Math.max(0, saved.wins) : 0,
      selectedLevel: Number.isInteger(saved.selectedLevel)
        ? Math.min(5, Math.max(1, saved.selectedLevel))
        : 1
    };
  } catch (error) {
    console.warn("Progress could not be loaded:", error);
    return defaults;
  }
}

function saveProgress() {
  playerProgress.selectedLevel = selectedLevel;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(playerProgress));
  } catch (error) {
    console.warn("Progress could not be saved:", error);
  }
}

function getUnlockedLevelFromProgress(progress) {
  let unlocked = 1;
  for (const level of levels) {
    if (progress.xp >= level.xp && progress.wins >= level.wins) {
      unlocked = level.id;
    }
  }
  return unlocked;
}

function getUnlockedLevel() {
  return getUnlockedLevelFromProgress(playerProgress);
}

// ---------- LEVEL DISPLAY ----------
function renderLevels() {
  const unlockedLevel = getUnlockedLevel();
  levelsGrid.innerHTML = "";

  levels.forEach(level => {
    const unlocked = level.id <= unlockedLevel;
    const selected = level.id === selectedLevel;
    const card = document.createElement("button");

    card.type = "button";
    card.className = [
      "level-card",
      unlocked ? "unlocked" : "locked",
      selected ? "selected" : ""
    ].join(" ");
    card.disabled = !unlocked || gameMode !== "computer";
    card.innerHTML = `
      <span class="level-number">LEVEL 0${level.id}</span>
      <span class="level-name">${level.name}</span>
      <span class="level-status">${unlocked ? "✓" : "🔒"}</span>
    `;

    card.addEventListener("click", () => {
      if (!unlocked || gameMode !== "computer") return;
      selectedLevel = level.id;
      saveProgress();
      renderLevels();
      updateProgressUI();
      startNewRound();
      resultMessage.textContent = `LEVEL 0${level.id} READY!`;
      playSound(560);
    });

    levelsGrid.appendChild(card);
  });
}

function updateProgressUI() {
  const unlockedLevel = getUnlockedLevel();
  const current = levels[selectedLevel - 1];
  totalXPElement.textContent = playerProgress.xp;
  currentLevelName.textContent = `LEVEL 0${selectedLevel} - ${current.name}`;

  if (selectedLevel === 5) {
    xpProgressText.textContent = `${playerProgress.xp} XP TOTAL`;
    winProgressText.textContent = `${playerProgress.wins} TOTAL WINS`;
    progressFill.style.width = "100%";
    nextLevelText.textContent = "LEGEND STATUS ACHIEVED! You reached the final level.";
    return;
  }

  const next = levels[selectedLevel];
  const xpRange = next.xp - current.xp;
  const winsRange = next.wins - current.wins;
  const xpEarnedInLevel = Math.max(0, playerProgress.xp - current.xp);
  const winsEarnedInLevel = Math.max(0, playerProgress.wins - current.wins);
  const xpPercent = Math.min(100, (xpEarnedInLevel / xpRange) * 100);
  const winsPercent = Math.min(100, (winsEarnedInLevel / winsRange) * 100);
  progressFill.style.width = `${Math.min(xpPercent, winsPercent)}%`;
  xpProgressText.textContent = `${playerProgress.xp} / ${next.xp} XP`;
  winProgressText.textContent = `${playerProgress.wins} / ${next.wins} WINS`;

  if (unlockedLevel > selectedLevel) {
    nextLevelText.textContent = "This level is unlocked. Select it to begin!";
  } else {
    const xpLeft = Math.max(0, next.xp - playerProgress.xp);
    const winsLeft = Math.max(0, next.wins - playerProgress.wins);
    nextLevelText.textContent = `Need ${xpLeft} more XP and ${winsLeft} more wins to unlock ${next.name}.`;
  }
}

function showUnlockNotification(level) {
  toastTitle.textContent = `LEVEL 0${level.id} UNLOCKED!`;
  toastDescription.textContent = `${level.name} is now available. Keep going!`;
  unlockToast.classList.remove("show");
  void unlockToast.offsetWidth;
  unlockToast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => unlockToast.classList.remove("show"), 3600);
  playSound(880, 0.32);
}

// ---------- XP ----------
function awardXP(result) {
  if (gameMode !== "computer") return;

  const oldUnlocked = getUnlockedLevel();
  const rewards = { win: 50, draw: 20, loss: 10 };
  const reward = rewards[result] ?? 0;

  playerProgress.xp += reward;
  if (result === "win") playerProgress.wins += 1;

  resultMessage.textContent += `  +${reward} XP`;
  const newUnlocked = getUnlockedLevel();

  if (newUnlocked > oldUnlocked) {
    selectedLevel = newUnlocked;
    saveProgress();
    renderLevels();
    updateProgressUI();
    const card = levelsGrid.children[newUnlocked - 1];
    if (card) card.classList.add("newly-unlocked");
    showUnlockNotification(levels[newUnlocked - 1]);
  } else {
    saveProgress();
    renderLevels();
    updateProgressUI();
  }
}

// ---------- SOUND ----------
function playSound(frequency = 440, duration = 0.12) {
  try {
    audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === "suspended") audioContext.resume();

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.055, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch (error) {
    // Sound is optional; the game continues if audio is unavailable.
  }
}

// ---------- SCOREBOARD ----------
function updateScores() {
  scoreXElement.textContent = scores.X;
  scoreOElement.textContent = scores.O;
  scoreDrawElement.textContent = scores.draw;
  countXElement.textContent = `${moveHistory.X.length} / 3 MARKS`;
  countOElement.textContent = `${moveHistory.O.length} / 3 MARKS`;
}

function resetScores() {
  scores = { X: 0, O: 0, draw: 0 };
  updateScores();
}

// ---------- GAME MODE ----------
function setMode(mode) {
  clearTimeout(computerTimer);
  gameMode = mode;

  modeButtons.forEach(button => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });

  if (mode === "computer") {
    nameX.textContent = "YOU · X";
    nameO.textContent = "CPU · O";
    modeNote.textContent = "Complete challenges against the computer to earn XP.";
    difficultySection.style.display = "";
  } else {
    nameX.textContent = "PLAYER X";
    nameO.textContent = "PLAYER O";
    modeNote.textContent = "Two Player mode: play together. XP is not awarded in this mode.";
    difficultySection.style.display = "none";
  }

  renderLevels();
  resetScores();
  startNewRound();
}

modeButtons.forEach(button => {
  button.addEventListener("click", () => {
    if (button.dataset.mode !== gameMode) {
      setMode(button.dataset.mode);
      playSound(500);
    }
  });
});

// ---------- ROUND CONTROL ----------
function startNewRound() {
  clearTimeout(computerTimer);
  board = Array(9).fill("");
  moveHistory = { X: [], O: [] };
  currentPlayer = "X";
  gameActive = true;

  cells.forEach(cell => {
    cell.textContent = "";
    cell.className = "cell";
    cell.disabled = false;
  });

  resultMessage.textContent = "LET'S PLAY!";
  updateScores();
  updateTurn();
  updateOldestMark();
}

function updateTurn() {
  if (!gameActive) return;

  if (gameMode === "computer") {
    turnText.textContent = currentPlayer === "X" ? "YOUR TURN" : "CPU THINKING...";
  } else {
    turnText.textContent = `PLAYER ${currentPlayer}'S TURN`;
  }

  const dot = document.querySelector(".turn-dot");
  dot.style.background = currentPlayer === "X" ? "var(--cyan)" : "var(--pink)";
}

function updateOldestMark() {
  cells.forEach(cell => cell.classList.remove("oldest"));
  if (moveHistory[currentPlayer].length === 3) {
    const oldestIndex = moveHistory[currentPlayer][0];
    cells[oldestIndex].classList.add("oldest");
  }
}

// ---------- PLAYER INPUT ----------
function handleCellClick(event) {
  const index = Number(event.currentTarget.dataset.index);

  if (!gameActive || board[index] !== "") return;
  if (gameMode === "computer" && currentPlayer !== "X") return;

  makeMove(index, currentPlayer);
  if (!gameActive) return;

  if (gameMode === "computer") {
    currentPlayer = "O";
    updateTurn();
    updateOldestMark();
    computerTimer = setTimeout(computerMove, 420);
  } else {
    currentPlayer = currentPlayer === "X" ? "O" : "X";
    updateTurn();
    updateOldestMark();
  }
}

// ---------- APPLY A REAL MOVE ----------
function makeMove(index, player) {
  if (!gameActive || board[index] !== "") return false;

  // Remove this player's oldest mark before placing the next one.
  if (moveHistory[player].length === 3) {
    const oldestIndex = moveHistory[player].shift();
    board[oldestIndex] = "";
    cells[oldestIndex].textContent = "";
    cells[oldestIndex].className = "cell";
    cells[oldestIndex].disabled = false;
  }

  board[index] = player;
  moveHistory[player].push(index);

  const cell = cells[index];
  cell.textContent = player;
  cell.className = `cell ${player.toLowerCase()}`;

  playSound(player === "X" ? 560 : 380);
  updateScores();
  checkGameResult();
  return true;
}

// ---------- WIN / END CHECKS ----------
function hasWinner(testBoard, player) {
  return winningCombinations.some(combo =>
    combo.every(index => testBoard[index] === player)
  );
}

function checkGameResult() {
  let winningCombo = null;
  let winner = null;

  for (const combo of winningCombinations) {
    const [a, b, c] = combo;
    if (board[a] && board[a] === board[b] && board[b] === board[c]) {
      winningCombo = combo;
      winner = board[a];
      break;
    }
  }

  if (winner) {
    gameActive = false;
    winningCombo.forEach(index => cells[index].classList.add("winner"));
    scores[winner] += 1;
    updateScores();

    if (gameMode === "computer") {
      if (winner === "X") {
        resultMessage.textContent = "🎉 YOU WIN!";
        turnText.textContent = "VICTORY!";
        awardXP("win");
      } else {
        resultMessage.textContent = "🤖 COMPUTER WINS!";
        turnText.textContent = "DEFEAT!";
        awardXP("loss");
      }
    } else {
      resultMessage.textContent = `🏆 PLAYER ${winner} WINS!`;
      turnText.textContent = "GAME OVER";
    }

    cells.forEach(cell => { cell.disabled = true; });
    playSound(780, 0.3);
    return true;
  }

  // This is a defensive fallback. With the moving-mark rule there are normally
  // empty cells available, but the check prevents a locked board.
  if (board.every(Boolean)) {
    gameActive = false;
    scores.draw += 1;
    updateScores();
    resultMessage.textContent = "IT'S A DRAW!";
    turnText.textContent = "DRAW!";
    cells.forEach(cell => { cell.disabled = true; });
    awardXP("draw");
    return true;
  }

  return false;
}

// ==============================================
// COMPUTER AI - MOVING MARK AWARE MINIMAX
// ==============================================

function cloneState(state) {
  return {
    board: [...state.board],
    history: {
      X: [...state.history.X],
      O: [...state.history.O]
    }
  };
}

function getCurrentState() {
  return {
    board: [...board],
    history: {
      X: [...moveHistory.X],
      O: [...moveHistory.O]
    }
  };
}

function getWinner(state) {
  if (hasWinner(state.board, "O")) return "O";
  if (hasWinner(state.board, "X")) return "X";
  return null;
}

function getAvailableMoves(state) {
  return state.board
    .map((value, index) => value === "" ? index : -1)
    .filter(index => index !== -1);
}

// This simulation follows the exact real-game rule: each player loses
// their own oldest mark when placing their fourth mark.
function simulateMove(state, index, player) {
  const next = cloneState(state);

  if (next.history[player].length === 3) {
    const oldest = next.history[player].shift();
    next.board[oldest] = "";
  }

  next.board[index] = player;
  next.history[player].push(index);
  return next;
}

function stateKey(state, player) {
  return [
    state.board.map(mark => mark || "-").join(""),
    state.history.X.join(","),
    state.history.O.join(","),
    player
  ].join("|");
}

function evaluatePosition(state) {
  const winner = getWinner(state);
  if (winner === "O") return 10000;
  if (winner === "X") return -10000;

  let score = 0;

  for (const combo of winningCombinations) {
    const marks = combo.map(index => state.board[index]);
    const cpu = marks.filter(mark => mark === "O").length;
    const human = marks.filter(mark => mark === "X").length;

    if (cpu > 0 && human === 0) {
      score += cpu === 2 ? 42 : 7;
    } else if (human > 0 && cpu === 0) {
      score -= human === 2 ? 46 : 8;
    }
  }

  if (state.board[4] === "O") score += 5;
  if (state.board[4] === "X") score -= 5;

  for (const index of [0, 2, 6, 8]) {
    if (state.board[index] === "O") score += 2;
    if (state.board[index] === "X") score -= 2;
  }

  // Slightly value keeping marks that participate in several lines.
  for (const player of ["O", "X"]) {
    const sign = player === "O" ? 1 : -1;
    const marks = state.history[player];
    marks.forEach(index => {
      const lineCount = winningCombinations.filter(combo => combo.includes(index)).length;
      score += sign * lineCount * 0.35;
    });
  }

  return score;
}

function minimax(state, depth, alpha, beta, player, path, context) {
  context.nodes += 1;

  const winner = getWinner(state);
  if (winner === "O") return 10000 + depth;
  if (winner === "X") return -10000 - depth;
  if (depth <= 0 || context.nodes >= context.maxNodes) {
    return evaluatePosition(state);
  }

  const key = stateKey(state, player);
  // Repeated positions are treated as neutral-ish rather than recursing forever.
  if (path.has(key)) return evaluatePosition(state);

  const moves = getAvailableMoves(state);
  if (moves.length === 0) return 0;

  path.add(key);
  let best;

  if (player === "O") {
    best = -Infinity;
    for (const index of orderMoves(state, moves, "O")) {
      const next = simulateMove(state, index, "O");
      const value = minimax(next, depth - 1, alpha, beta, "X", path, context);
      best = Math.max(best, value);
      alpha = Math.max(alpha, best);
      if (beta <= alpha || context.nodes >= context.maxNodes) break;
    }
  } else {
    best = Infinity;
    for (const index of orderMoves(state, moves, "X")) {
      const next = simulateMove(state, index, "X");
      const value = minimax(next, depth - 1, alpha, beta, "O", path, context);
      best = Math.min(best, value);
      beta = Math.min(beta, best);
      if (beta <= alpha || context.nodes >= context.maxNodes) break;
    }
  }

  path.delete(key);
  return best;
}

function orderMoves(state, moves, player) {
  // Put immediate wins and central/corner squares earlier to improve pruning.
  return [...moves].sort((a, b) => {
    const aState = simulateMove(state, a, player);
    const bState = simulateMove(state, b, player);
    const aWin = getWinner(aState) === player ? 1 : 0;
    const bWin = getWinner(bState) === player ? 1 : 0;
    const positionWeight = index => index === 4 ? 3 : [0, 2, 6, 8].includes(index) ? 2 : 1;
    return (bWin * 100 + positionWeight(b)) - (aWin * 100 + positionWeight(a));
  });
}

function findImmediateWinningMove(state, player, moves) {
  for (const index of moves) {
    const next = simulateMove(state, index, player);
    if (getWinner(next) === player) return index;
  }
  return null;
}

function chooseComputerMove(available) {
  const level = levels[selectedLevel - 1];
  const state = getCurrentState();

  // A controlled chance of a less-than-perfect move keeps higher levels fair.
  // The chance is higher at Master, but the computer still plays strategically
  // for most turns.
  if (Math.random() < level.mistakeChance) {
    return available[Math.floor(Math.random() * available.length)];
  }

  // Take a direct win whenever the computer is not making a deliberate
  // imperfect move.
  const winningMove = findImmediateWinningMove(state, "O", available);
  if (winningMove !== null) return winningMove;

  const context = { nodes: 0, maxNodes: level.nodes };
  const scoredMoves = [];

  for (const index of orderMoves(state, available, "O")) {
    const next = simulateMove(state, index, "O");
    const winner = getWinner(next);

    if (winner === "O") {
      scoredMoves.push({ index, score: 10000 });
      continue;
    }

    const score = minimax(
      next,
      Math.max(0, level.depth - 1),
      -Infinity,
      Infinity,
      "X",
      new Set(),
      context
    );

    scoredMoves.push({ index, score });
    if (context.nodes >= context.maxNodes) break;
  }

  if (scoredMoves.length === 0) {
    return available[Math.floor(Math.random() * available.length)];
  }

  scoredMoves.sort((a, b) => b.score - a.score);

  // At Master, sometimes choose a weaker but still reasonable move.
  // This creates openings for a player who spots the opportunity.
  if (selectedLevel === 4 && scoredMoves.length > 1 && Math.random() < 0.30) {
    const weakerMoves = scoredMoves.slice(1);
    const choice = weakerMoves[Math.floor(Math.random() * weakerMoves.length)];
    return choice.index;
  }

  // Expert and lower levels can occasionally choose among close alternatives.
  if (selectedLevel <= 3 && level.mistakeChance > 0) {
    const tolerance = selectedLevel === 1 ? 70 : selectedLevel === 2 ? 35 : 15;
    const alternatives = scoredMoves.filter(
      move => move.score >= scoredMoves[0].score - tolerance
    );
    return alternatives[Math.floor(Math.random() * alternatives.length)].index;
  }

  return scoredMoves[0].index;
}
function computerMove() {
  if (!gameActive || gameMode !== "computer" || currentPlayer !== "O") return;

  const available = getAvailableMoves(getCurrentState());
  if (available.length === 0) {
    gameActive = false;
    resultMessage.textContent = "IT'S A DRAW!";
    turnText.textContent = "DRAW!";
    scores.draw += 1;
    updateScores();
    awardXP("draw");
    return;
  }

  const chosenIndex = chooseComputerMove(available);
  makeMove(chosenIndex, "O");

  if (!gameActive) return;

  currentPlayer = "X";
  updateTurn();
  updateOldestMark();
}

// ---------- BUTTON EVENTS ----------
cells.forEach(cell => cell.addEventListener("click", handleCellClick));
restartBtn.addEventListener("click", () => {
  startNewRound();
  playSound(480);
});
resetBtn.addEventListener("click", () => {
  resetScores();
  startNewRound();
  // Resetting match scores does not erase saved XP or unlocked levels.
  resultMessage.textContent = "SCORES RESET!";
  playSound(420);
});

// ---------- INITIALIZE ----------
function initializeGame() {
  renderLevels();
  updateProgressUI();
  updateScores();
  startNewRound();
}
initializeGame();
