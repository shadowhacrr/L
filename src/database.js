const fs = require('fs');
const path = require('path');
const CONFIG = require('./config');

// Ensure data directory exists
const DATA_DIR = path.dirname(CONFIG.DB_USERS);
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadJSON(filePath, defaultValue = {}) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (e) {
    console.error(`Error loading ${filePath}:`, e.message);
  }
  return defaultValue;
}

function saveJSON(filePath, data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  } catch (e) {
    console.error(`Error saving ${filePath}:`, e.message);
  }
}

// ── Users DB ──
function getUsers() {
  return loadJSON(CONFIG.DB_USERS, {});
}

function saveUsers(users) {
  saveJSON(CONFIG.DB_USERS, users);
}

function getUser(userId) {
  const users = getUsers();
  return users[String(userId)] || null;
}

function ensureUser(userId, firstName = '', username = '') {
  const users = getUsers();
  const id = String(userId);
  if (!users[id]) {
    users[id] = {
      id: userId,
      firstName,
      username: username || '',
      joinedAt: new Date().toISOString(),
      verified: false,
      dailyLimit: CONFIG.DEFAULT_DAILY_LIMIT,
      dailyViewsLimit: CONFIG.DEFAULT_DAILY_VIEWS_LIMIT,
      usedToday: 0,
      usedViewsToday: 0,
      lastReset: new Date().toISOString().split('T')[0],
      credits: 0,
      projects: [],
      isBanned: false,
      language: 'en'
    };
    saveUsers(users);
  }
  return users[id];
}

function updateUser(userId, updates) {
  const users = getUsers();
  const id = String(userId);
  if (users[id]) {
    users[id] = { ...users[id], ...updates };
    saveUsers(users);
    return users[id];
  }
  return null;
}

// ── Projects DB ──
function getProjects() {
  return loadJSON(CONFIG.DB_PROJECTS, {});
}

function saveProjects(projects) {
  saveJSON(CONFIG.DB_PROJECTS, projects);
}

function addProject(userId, project) {
  const projects = getProjects();
  const pid = `proj_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
  const id = String(userId);
  if (!projects[id]) projects[id] = [];
  const newProject = {
    id: pid,
    ...project,
    createdAt: new Date().toISOString(),
    active: true
  };
  projects[id].push(newProject);
  saveProjects(projects);
  return newProject;
}

function getUserProjects(userId) {
  const projects = getProjects();
  return projects[String(userId)] || [];
}

function deleteProject(userId, projectId) {
  const projects = getProjects();
  const id = String(userId);
  if (projects[id]) {
    projects[id] = projects[id].filter(p => p.id !== projectId);
    saveProjects(projects);
    return true;
  }
  return false;
}

// ── Stats DB ──
function getStats() {
  return loadJSON(CONFIG.DB_STATS, {
    totalUsers: 0,
    totalProjects: 0,
    totalReactionsSent: 0,
    totalViewsSent: 0,
    startedAt: new Date().toISOString()
  });
}

function saveStats(stats) {
  saveJSON(CONFIG.DB_STATS, stats);
}

function incrementStat(field, amount = 1) {
  const stats = getStats();
  if (typeof stats[field] === 'number') {
    stats[field] += amount;
    saveStats(stats);
  }
}

// ── Chats DB (for broadcast) ──
function getChats() {
  return loadJSON(CONFIG.DB_CHATS, { chats: [] });
}

function saveChats(data) {
  saveJSON(CONFIG.DB_CHATS, data);
}

function addChat(chatId, title = '') {
  const data = getChats();
  const exists = data.chats.find(c => c.id === chatId);
  if (!exists) {
    data.chats.push({ id: chatId, title, addedAt: new Date().toISOString() });
    saveChats(data);
  }
}

function getAllChats() {
  return getChats().chats;
}

module.exports = {
  getUsers, saveUsers, getUser, ensureUser, updateUser,
  getProjects, saveProjects, addProject, getUserProjects, deleteProject,
  getStats, saveStats, incrementStat,
  getChats, saveChats, addChat, getAllChats
};
