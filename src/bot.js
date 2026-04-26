try { require('dotenv').config(); } catch(e) {}
const TelegramBot = require('node-telegram-bot-api');
const CONFIG = require('./config');
const DB = require('./database');

// ═══════════════════════════════════════════════════════════════
//  PREMIUM TELEGRAM AUTO-REACT BOT  (Fixed & Clean)
//  No Webhook | No MTProto | JSON Database | Polling Mode
// ═══════════════════════════════════════════════════════════════

const bot = new TelegramBot(CONFIG.BOT_TOKEN, { polling: true });

// ── In-memory state ──
const userState = {};    // { userId: { step, data } }
const ownerState = {};   // { ownerId: { step, text } }

// ═══════════════════════════════════════════════════════════════
//  HTML UI HELPERS
// ═══════════════════════════════════════════════════════════════

const UI = {
  bold: (t) => `<b>${t}</b>`,
  italic: (t) => `<i>${t}</i>`,
  code: (t) => `<code>${t}</code>`,
  line: '━━━━━━━━━━━━━━━━━━━━━━',
  check: '✅',
  cross: '❌',
  warn: '⚠️',
  crown: '👑',
  diamond: '💎',
  rocket: '🚀',
  robot: '🤖',
  fire: '🔥',
  star: '⭐',
};

function fmt(lines) {
  return lines.filter(Boolean).join('\n');
}

// ═══════════════════════════════════════════════════════════════
//  START COMMAND
// ═══════════════════════════════════════════════════════════════

bot.onText(/^\/start$/, async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const firstName = msg.from.first_name || 'User';
  const username = msg.from.username || '';

  const existing = DB.ensureUser(userId, firstName, username);
  if (existing.isBanned) {
    return bot.sendMessage(chatId, `${UI.cross} <b>You are banned.</b>`, { parse_mode: 'HTML' });
  }

  resetDailyIfNeeded(userId);

  if (existing.verified) {
    return sendMainMenu(chatId, userId, firstName);
  }

  sendVerificationMenu(chatId, firstName);
});

// ═══════════════════════════════════════════════════════════════
//  VERIFICATION MENU
// ═══════════════════════════════════════════════════════════════

function sendVerificationMenu(chatId, firstName) {
  const text = fmt([
    `${UI.robot} <b>Welcome to AutoReact Pro Bot</b> ${UI.robot}`,
    `${UI.line}`,
    ``,
    `👋 Hey <b>${firstName}</b>!`,
    ``,
    `To use this bot, join ALL channels below,`,
    `then tap <b>${UI.check} Verify</b>.`,
    ``,
    `${UI.line}`,
  ]);

  const keyboard = [
    [{ text: '🔷 Join Telegram Channel', url: CONFIG.REQUIRED_CHANNEL }],
    [{ text: '💬 Join Telegram Group', url: CONFIG.REQUIRED_GROUP }],
    [{ text: '▶️ Join YouTube Channel', url: CONFIG.REQUIRED_YOUTUBE }],
    [{ text: '📱 Join WhatsApp Channel', url: CONFIG.REQUIRED_WHATSAPP }],
    [{ text: `${UI.check} Verify Joining`, callback_data: 'verify_join' }],
  ];

  bot.sendMessage(chatId, text, {
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup: { inline_keyboard: keyboard }
  });
}

// ═══════════════════════════════════════════════════════════════
//  CALLBACK QUERY HANDLER
// ═══════════════════════════════════════════════════════════════

bot.on('callback_query', async (query) => {
  const chatId = query.message.chat.id;
  const msgId = query.message.message_id;
  const userId = query.from.id;
  const data = query.data;

  await bot.answerCallbackQuery(query.id).catch(() => {});

  // ── Verify ──
  if (data === 'verify_join') {
    const user = DB.getUser(userId);
    if (user?.verified) {
      await bot.editMessageText(`${UI.check} <b>Already verified!</b>`, { chat_id: chatId, message_id: msgId, parse_mode: 'HTML' });
      return sendMainMenu(chatId, userId, query.from.first_name);
    }

    const ok = await checkVerification(userId);
    if (ok) {
      DB.updateUser(userId, { verified: true, verifiedAt: new Date().toISOString() });
      DB.incrementStat('totalUsers');
      await bot.editMessageText(
        fmt([ `${UI.check} <b>Verification Successful!</b>`, ``, `Welcome aboard ${UI.rocket} You can now use all features.` ]),
        { chat_id: chatId, message_id: msgId, parse_mode: 'HTML' }
      );
      return sendMainMenu(chatId, userId, query.from.first_name);
    } else {
      await bot.editMessageText(
        fmt([
          `${UI.cross} <b>Verification Failed!</b>`,
          ``,
          `Please make sure you have joined:`,
          `• Telegram Channel`,
          `• Telegram Group`,
          `• YouTube Channel`,
          `• WhatsApp Channel`,
          ``,
          `Then tap Verify again.`
        ]),
        { chat_id: chatId, message_id: msgId, parse_mode: 'HTML' }
      );
    }
    return;
  }

  // ── Main Menu ──
  if (data === 'menu_add_project') {
    userState[userId] = { step: 'awaiting_link' };
    return bot.sendMessage(chatId,
      fmt([
        `${UI.diamond} <b>Add New Project</b>`,
        `${UI.line}`,
        ``,
        `Send your Telegram <b>Channel</b> or <b>Group</b> link.`,
        ``,
        `<b>Supported formats:</b>`,
        `• @yourchannel`,
        `• t.me/yourchannel`,
        `• https://t.me/yourchannel`,
        `• https://t.me/yourchannel/123`,
        ``,
        `${UI.warn} <i>Bot must be an admin in that channel/group.</i>`
      ]),
      { parse_mode: 'HTML', disable_web_page_preview: true }
    );
  }

  if (data === 'menu_my_projects') {
    return showMyProjects(chatId, userId);
  }

  if (data === 'menu_stats') {
    return showStats(chatId, userId);
  }

  if (data === 'menu_recharge') {
    return showRecharge(chatId);
  }

  if (data === 'menu_help') {
    return showHelp(chatId);
  }

  if (data === 'menu_back') {
    return sendMainMenu(chatId, userId, query.from.first_name);
  }

  // ── Emoji ──
  if (data.startsWith('emoji_')) {
    const emoji = data.replace('emoji_', '');
    if (userState[userId]?.step === 'selecting_emoji') {
      userState[userId].data.emoji = emoji;
      userState[userId].step = 'selecting_limit';
      return askLimit(chatId, userId);
    }
  }

  // ── Limit ──
  if (data.startsWith('limit_')) {
    const limit = parseInt(data.replace('limit_', ''));
    if (userState[userId]?.step === 'selecting_limit') {
      userState[userId].data.limit = limit;
      userState[userId].step = 'confirm_project';
      return confirmProject(chatId, userId);
    }
  }

  // ── Confirm / Cancel ──
  if (data === 'project_confirm') {
    if (userState[userId]?.step === 'confirm_project') {
      return finalizeProject(chatId, userId);
    }
  }

  if (data === 'project_cancel') {
    delete userState[userId];
    return bot.sendMessage(chatId, `${UI.cross} <b>Project cancelled.</b>`, { parse_mode: 'HTML' });
  }

  // ── Delete project ──
  if (data.startsWith('delproj_')) {
    const pid = data.replace('delproj_', '');
    DB.deleteProject(userId, pid);
    return bot.sendMessage(chatId, `${UI.check} <b>Project deleted.</b>`, { parse_mode: 'HTML' });
  }

  // ── Broadcast ──
  if (data === 'broadcast_confirm') {
    if (userId !== CONFIG.OWNER_ID) return;
    if (ownerState[userId]?.step === 'awaiting_broadcast_confirm') {
      const text = ownerState[userId].text;
      delete ownerState[userId];
      return sendBroadcast(text);
    }
  }

  if (data === 'broadcast_cancel') {
    if (userId !== CONFIG.OWNER_ID) return;
    delete ownerState[userId];
    return bot.sendMessage(chatId, `${UI.cross} Broadcast cancelled.`, { parse_mode: 'HTML' });
  }
});

// ═══════════════════════════════════════════════════════════════
//  CHECK VERIFICATION
// ═══════════════════════════════════════════════════════════════

async function checkVerification(userId) {
  try {
    const channelUsername = extractUsernameFromLink(CONFIG.REQUIRED_CHANNEL);
    const groupUsername = extractUsernameFromLink(CONFIG.REQUIRED_GROUP);

    let inChannel = false;
    let inGroup = false;

    if (channelUsername) {
      try {
        const status = await bot.getChatMember(channelUsername, userId);
        inChannel = ['member', 'administrator', 'creator'].includes(status.status);
      } catch (e) {
        console.log('Channel check failed:', e.message);
      }
    }

    if (groupUsername) {
      try {
        const status = await bot.getChatMember(groupUsername, userId);
        inGroup = ['member', 'administrator', 'creator'].includes(status.status);
      } catch (e) {
        console.log('Group check failed:', e.message);
      }
    }

    // YouTube & WhatsApp cannot be checked via Telegram API
    // We trust the user clicked Join on those, but require Telegram joins
    return inChannel && inGroup;
  } catch (e) {
    console.error('Verification error:', e.message);
    return false;
  }
}

function extractUsernameFromLink(link) {
  if (!link) return null;
  // Handle https://t.me/username or @username
  const m = link.match(/t\.me\/(\w+)/i);
  if (m) return `@${m[1]}`;
  if (link.startsWith('@')) return link;
  return null;
}

// ═══════════════════════════════════════════════════════════════
//  MAIN MENU
// ═══════════════════════════════════════════════════════════════

function sendMainMenu(chatId, userId, firstName) {
  resetDailyIfNeeded(userId);
  const user = DB.getUser(userId);
  const isOwner = userId === CONFIG.OWNER_ID;

  const text = fmt([
    `${UI.robot} <b>AutoReact Pro Bot</b> ${UI.robot}`,
    `${UI.line}`,
    ``,
    `👋 Welcome back, <b>${firstName}</b>!`,
    isOwner ? ` ${UI.crown} <b>OWNER MODE</b>` : '',
    ``,
    `📊 <b>Your Daily Stats:</b>`,
    `• Reacts Used: <code>${user.usedToday}/${user.dailyLimit}</code>`,
    `• Credits: <code>${user.credits}</code>`,
    ``,
    `${UI.line}`,
    `<i>Select an option:</i>`,
  ]);

  const keyboard = [
    [
      { text: `${UI.rocket} Add Project`, callback_data: 'menu_add_project' },
      { text: '📁 My Projects', callback_data: 'menu_my_projects' }
    ],
    [
      { text: '📊 Statistics', callback_data: 'menu_stats' },
      { text: `${UI.diamond} Recharge`, callback_data: 'menu_recharge' }
    ],
    [
      { text: '❓ Help / Commands', callback_data: 'menu_help' }
    ],
  ];

  if (isOwner) {
    keyboard.push([{ text: `${UI.crown} Owner Panel`, callback_data: 'menu_owner' }]);
  }

  bot.sendMessage(chatId, text, {
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: keyboard }
  });
}

// ═══════════════════════════════════════════════════════════════
//  MESSAGE HANDLER (Links + Owner Commands)
// ═══════════════════════════════════════════════════════════════

bot.on('message', async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const text = msg.text || '';

  // Skip commands (handled by onText)
  if (text.startsWith('/')) return;

  // ── Private chat project link ──
  if (msg.chat.type === 'private' && userState[userId]?.step === 'awaiting_link') {
    const link = text.trim();
    const chatInfo = await resolveChat(link);

    if (!chatInfo) {
      return bot.sendMessage(chatId,
        fmt([
          `${UI.cross} <b>Cannot resolve this link.</b>`,
          ``,
          `Please send a valid public link like:`,
          `• @yourchannel`,
          `• https://t.me/yourchannel`,
          `• https://t.me/yourchannel/123`,
          ``,
          `${UI.warn} Private invite links are NOT supported for auto-react.`,
          `Use a public channel/group link where bot is admin.`
        ]),
        { parse_mode: 'HTML', disable_web_page_preview: true }
      );
    }

    // Check if bot is admin
    const me = await bot.getMe();
    try {
      const botMember = await bot.getChatMember(chatInfo.id, me.id);
      const isAdmin = ['administrator', 'creator'].includes(botMember.status);
      if (!isAdmin) {
        return bot.sendMessage(chatId,
          fmt([
            `${UI.cross} <b>Bot is NOT an admin!</b>`,
            ``,
            `Please add this bot as <b>Administrator</b> in your channel/group,`,
            `then send the link again.`,
            ``,
            `${UI.warn} Required: <b>Post Messages</b> permission.`
          ]),
          { parse_mode: 'HTML' }
        );
      }
    } catch (e) {
      return bot.sendMessage(chatId,
        fmt([
          `${UI.cross} <b>Cannot verify admin status.</b>`,
          ``,
          `Make sure:`,
          `1. The link is correct`,
          `2. Bot is added as admin`,
          `3. It's a public channel/group`
        ]),
        { parse_mode: 'HTML' }
      );
    }

    // Store and ask emoji
    userState[userId].data = {
      chatId: chatInfo.id,
      chatTitle: chatInfo.title || '',
      link,
      msgId: chatInfo.msgId || null
    };
    userState[userId].step = 'selecting_emoji';
    return askEmoji(chatId, userId);
  }

  // ── Group / Channel messages (auto-react handled below in channel_post + message)
  // Nothing to do here for commands
});

// ═══════════════════════════════════════════════════════════════
//  RESOLVE CHAT FROM LINK
// ═══════════════════════════════════════════════════════════════

async function resolveChat(link) {
  try {
    let username = null;
    let msgId = null;

    // Format: @username
    if (link.startsWith('@')) {
      username = link.replace('@', '');
    }
    // Format: t.me/username or t.me/username/123 or https://t.me/username
    else {
      const m = link.match(/(?:https?:\/\/)?t\.me\/(\w+)(?:\/(\d+))?/i);
      if (m) {
        username = m[1];
        if (m[2]) msgId = Number(m[2]);
      }
    }

    if (!username) return null;

    // Try to get chat info
    const chatInfo = await bot.getChat(`@${username}`);
    if (chatInfo && chatInfo.id) {
      return { id: chatInfo.id, title: chatInfo.title || username, username, msgId };
    }
  } catch (e) {
    console.log('resolveChat error:', e.message);
  }
  return null;
}

// ═══════════════════════════════════════════════════════════════
//  EMOJI & LIMIT
// ═══════════════════════════════════════════════════════════════

function askEmoji(chatId, userId) {
  const emojis = ['👍', '❤️', '🔥', '🥰', '👏', '😁', '🎉', '🤩', '🙏', '👌'];
  const rows = [];
  for (let i = 0; i < emojis.length; i += 5) {
    rows.push(emojis.slice(i, i + 5).map(e => ({ text: e, callback_data: `emoji_${e}` })));
  }

  bot.sendMessage(chatId,
    fmt([
      `${UI.diamond} <b>Select Reaction Emoji</b>`,
      `${UI.line}`,
      ``,
      `Pick the emoji you want to auto-send:`
    ]),
    { parse_mode: 'HTML', reply_markup: { inline_keyboard: rows } }
  );
}

function askLimit(chatId, userId) {
  const user = DB.getUser(userId);
  const remaining = user.dailyLimit - user.usedToday;

  bot.sendMessage(chatId,
    fmt([
      `${UI.diamond} <b>Select Post Count</b>`,
      `${UI.line}`,
      ``,
      `How many recent posts should I react to?`,
      ``,
      `Your remaining daily limit: <code>${Math.max(0, remaining)}</code>`,
      ``,
      `<i>Pick a number:</i>`
    ]),
    {
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [
          [{ text: '5 Posts', callback_data: 'limit_5' }, { text: '10 Posts', callback_data: 'limit_10' }],
          [{ text: '20 Posts', callback_data: 'limit_20' }, { text: '50 Posts', callback_data: 'limit_50' }],
        ]
      }
    }
  );
}

function confirmProject(chatId, userId) {
  const data = userState[userId].data;
  bot.sendMessage(chatId,
    fmt([
      `${UI.diamond} <b>Confirm Project</b>`,
      `${UI.line}`,
      ``,
      `📢 Channel/Group: <code>${data.chatTitle || data.link}</code>`,
      `😀 Emoji: <b>${data.emoji}</b>`,
      `📊 Posts to react: <b>${data.limit}</b>`,
      ``,
      `Proceed?`
    ]),
    {
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [
          [{ text: `${UI.check} Done`, callback_data: 'project_confirm' }],
          [{ text: `${UI.cross} Cancel`, callback_data: 'project_cancel' }],
        ]
      }
    }
  );
}

// ═══════════════════════════════════════════════════════════════
//  FINALIZE & SEND REACTIONS
// ═══════════════════════════════════════════════════════════════

async function finalizeProject(chatId, userId) {
  const data = userState[userId].data;
  const user = DB.getUser(userId);

  // Owner gets unlimited
  const limitCap = (userId === CONFIG.OWNER_ID && CONFIG.OWNER_UNLIMITED)
    ? data.limit
    : Math.min(data.limit, Math.max(0, user.dailyLimit - user.usedToday));

  if (limitCap <= 0 && userId !== CONFIG.OWNER_ID) {
    delete userState[userId];
    return bot.sendMessage(chatId,
      fmt([
        `${UI.cross} <b>Daily Limit Reached!</b>`,
        ``,
        `You have used your daily quota.`,
        `Tap ${UI.diamond} <b>Recharge</b> to increase limit.`
      ]),
      { parse_mode: 'HTML' }
    );
  }

  // Save project
  const project = DB.addProject(userId, {
    chatId: data.chatId,
    chatTitle: data.chatTitle,
    link: data.link,
    emoji: data.emoji,
    limit: data.limit
  });

  DB.addChat(data.chatId, data.chatTitle);

  const processingMsg = await bot.sendMessage(chatId,
    fmt([
      `${UI.rocket} <b>Sending Reactions...</b>`,
      ``,
      `Target: <code>${data.chatTitle || data.link}</code>`,
      `Emoji: <b>${data.emoji}</b>`,
      `Count: <b>${limitCap}</b>`,
      ``,
      `<i>Please wait...</i>`
    ]),
    { parse_mode: 'HTML' }
  );

  let successCount = 0;
  let failCount = 0;

  // React to messages
  // If we have a msgId from the link, iterate backwards from there
  // Otherwise we can't guess message IDs reliably; we'll just react to the msgId if known
  if (data.msgId) {
    for (let i = 0; i < limitCap; i++) {
      const targetId = data.msgId - i;
      const ok = await sendReactionSafe(data.chatId, targetId, data.emoji);
      if (ok) {
        successCount++;
        DB.incrementStat('totalReactionsSent');
      } else {
        failCount++;
      }
      await sleep(CONFIG.REACTION_DELAY_MS);
    }
  } else {
    // Without a specific message ID, we try reacting to a guessed range
    // Telegram message IDs roughly correlate with time, but not reliably.
    // Best effort: try a window around current timestamp-based guess
    const roughId = Math.floor(Date.now() / 1000) - 1000000; // heuristic
    for (let i = 0; i < limitCap; i++) {
      const targetId = roughId - i;
      const ok = await sendReactionSafe(data.chatId, targetId, data.emoji);
      if (ok) {
        successCount++;
        DB.incrementStat('totalReactionsSent');
      } else {
        failCount++;
      }
      await sleep(CONFIG.REACTION_DELAY_MS);
    }
  }

  // Update usage (owner unlimited doesn't consume)
  if (userId !== CONFIG.OWNER_ID) {
    const newUsed = user.usedToday + successCount;
    DB.updateUser(userId, { usedToday: newUsed });
  }

  delete userState[userId];

  await bot.editMessageText(
    fmt([
      `${UI.check} <b>Project Added!</b>`,
      `${UI.line}`,
      ``,
      `📢 Target: <code>${data.chatTitle || data.link}</code>`,
      `😀 Emoji: <b>${data.emoji}</b>`,
      `✅ Sent: <code>${successCount}</code>`,
      `❌ Failed: <code>${failCount}</code>`,
      ``,
      userId !== CONFIG.OWNER_ID ? `Daily used: <code>${user.usedToday + successCount}/${user.dailyLimit}</code>` : `${UI.crown} Owner: Unlimited`,
      ``,
      `<i>Bot will also auto-react to NEW posts.</i>`
    ]),
    { chat_id: chatId, message_id: processingMsg.message_id, parse_mode: 'HTML' }
  );
}

// ═══════════════════════════════════════════════════════════════
//  SAFE REACTION
// ═══════════════════════════════════════════════════════════════

async function sendReactionSafe(chatId, messageId, emoji) {
  try {
    // node-telegram-bot-api v0.66+ setMessageReaction signature:
    // setMessageReaction(chatId, messageId, reactionArray, options)
    await bot.setMessageReaction(chatId, messageId, [{ type: 'emoji', emoji }]);
    return true;
  } catch (e) {
    // Fallback using internal _request for compatibility
    try {
      await bot._request('setMessageReaction', {
        qs: {
          chat_id: chatId,
          message_id: messageId,
          reaction: JSON.stringify([{ type: 'emoji', emoji }])
        }
      });
      return true;
    } catch (e2) {
      return false;
    }
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ═══════════════════════════════════════════════════════════════
//  AUTO-REACT TO NEW POSTS
// ═══════════════════════════════════════════════════════════════

bot.on('channel_post', async (msg) => {
  await autoReactToMessage(msg);
});

bot.on('message', async (msg) => {
  // Only for groups/supergroups, not private
  if (msg.chat.type === 'private') return;
  await autoReactToMessage(msg);
});

async function autoReactToMessage(msg) {
  const chatId = msg.chat.id;
  const messageId = msg.message_id;

  const allProjects = DB.getProjects();
  for (const [uid, projects] of Object.entries(allProjects)) {
    for (const proj of projects) {
      if (proj.active && proj.chatId === chatId) {
        const userIdNum = Number(uid);
        const user = DB.getUser(userIdNum);
        if (!user || user.isBanned) continue;
        resetDailyIfNeeded(userIdNum);

        // Owner unlimited
        if (userIdNum === CONFIG.OWNER_ID && CONFIG.OWNER_UNLIMITED) {
          const ok = await sendReactionSafe(chatId, messageId, proj.emoji);
          if (ok) DB.incrementStat('totalReactionsSent');
          continue;
        }

        if (user.usedToday < user.dailyLimit) {
          const ok = await sendReactionSafe(chatId, messageId, proj.emoji);
          if (ok) {
            DB.updateUser(userIdNum, { usedToday: user.usedToday + 1 });
            DB.incrementStat('totalReactionsSent');
          }
        }
      }
    }
  }
}

// ═══════════════════════════════════════════════════════════════
//  MY PROJECTS
// ═══════════════════════════════════════════════════════════════

function showMyProjects(chatId, userId) {
  const projects = DB.getUserProjects(userId);
  if (!projects.length) {
    return bot.sendMessage(chatId,
      fmt([ `${UI.warn} <b>No Projects Found</b>`, ``, `Tap <b>Add Project</b> to create one.` ]),
      { parse_mode: 'HTML' }
    );
  }

  const lines = projects.map((p, idx) => {
    return `${idx + 1}. ${p.active ? '✅' : '⏸'} <b>${p.chatTitle || p.link}</b>\n   Emoji: ${p.emoji} | Limit: ${p.limit} | ${p.createdAt.split('T')[0]}`;
  });

  const keyboard = projects.map(p => ([
    { text: `🗑 Delete ${p.chatTitle || 'Project'}`, callback_data: `delproj_${p.id}` }
  ]));
  keyboard.push([{ text: '⬅️ Back', callback_data: 'menu_back' }]);

  bot.sendMessage(chatId,
    fmt([ `${UI.diamond} <b>Your Projects</b>`, `${UI.line}`, ``, ...lines ]),
    { parse_mode: 'HTML', reply_markup: { inline_keyboard: keyboard } }
  );
}

// ═══════════════════════════════════════════════════════════════
//  STATS
// ═══════════════════════════════════════════════════════════════

function showStats(chatId, userId) {
  const user = DB.getUser(userId);
  const stats = DB.getStats();
  resetDailyIfNeeded(userId);

  bot.sendMessage(chatId,
    fmt([
      `${UI.robot} <b>Your Statistics</b>`,
      `${UI.line}`,
      ``,
      `👤 Name: <b>${user.firstName}</b>`,
      `🆔 ID: <code>${user.id}</code>`,
      ``,
      `📊 Daily Reacts: <code>${user.usedToday}/${user.dailyLimit}</code>`,
      `💎 Credits: <code>${user.credits}</code>`,
      ``,
      `📁 Active Projects: <code>${projectsCount(userId)}</code>`,
      ``,
      `🔥 Bot Total Reactions: <code>${stats.totalReactionsSent}</code>`,
    ]),
    { parse_mode: 'HTML' }
  );
}

function projectsCount(userId) {
  return DB.getUserProjects(userId).length;
}

// ═══════════════════════════════════════════════════════════════
//  RECHARGE
// ═══════════════════════════════════════════════════════════════

function showRecharge(chatId) {
  bot.sendMessage(chatId,
    fmt([
      `${UI.diamond} <b>Recharge Credits</b>`,
      `${UI.line}`,
      ``,
      `Need more daily reactions?`,
      ``,
      `Contact admin to recharge your account.`,
      ``,
      `💬 <b>Telegram:</b> ${CONFIG.OWNER_USERNAME}`,
      `📱 <b>WhatsApp:</b> <code>${CONFIG.OWNER_WHATSAPP}</code>`,
      ``,
      `<i>After payment, admin will run:</i>`,
      `<code>/addlimit your_id new_limit</code>`
    ]),
    { parse_mode: 'HTML', disable_web_page_preview: true }
  );
}

// ═══════════════════════════════════════════════════════════════
//  HELP
// ═══════════════════════════════════════════════════════════════

function showHelp(chatId) {
  bot.sendMessage(chatId,
    fmt([
      `${UI.robot} <b>AutoReact Pro Bot - Help</b>`,
      `${UI.line}`,
      ``,
      `<b>How to use:</b>`,
      `1️⃣ Join all required channels & tap Verify`,
      `2️⃣ Add Project → send channel/group link`,
      `3️⃣ Select emoji and post count`,
      `4️⃣ Done! Bot auto-reacts`,
      ``,
      `<b>Important:</b>`,
      `• Bot MUST be admin in target channel/group`,
      `• Daily limits apply (recharge to increase)`,
      `• Best results with public channels`,
      ``,
      `<b>Commands:</b>`,
      `/start - Start / Main Menu`,
      `/stats - Owner stats`,
      `/addlimit user_id amount - Increase limit (owner)`,
      `/broadcast message - Broadcast (owner)`,
      ``,
      `${UI.line}`,
      `Made with ${UI.fire} by ${CONFIG.OWNER_USERNAME}`
    ]),
    { parse_mode: 'HTML', disable_web_page_preview: true }
  );
}

// ═══════════════════════════════════════════════════════════════
//  OWNER COMMANDS
// ═══════════════════════════════════════════════════════════════

bot.onText(/^\/stats$/, (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  if (userId !== CONFIG.OWNER_ID) {
    return bot.sendMessage(chatId, `${UI.cross} Owner only.`, { parse_mode: 'HTML' });
  }
  const stats = DB.getStats();
  const users = DB.getUsers();
  const userCount = Object.keys(users).length;
  const allProj = DB.getProjects();
  const projectCount = Object.values(allProj).flat().length;

  bot.sendMessage(chatId,
    fmt([
      `${UI.crown} <b>Owner Statistics</b>`,
      `${UI.line}`,
      ``,
      `👥 Total Users: <code>${userCount}</code>`,
      `📁 Total Projects: <code>${projectCount}</code>`,
      `🔥 Reactions Sent: <code>${stats.totalReactionsSent}</code>`,
      `🤖 Started: <code>${stats.startedAt.split('T')[0]}</code>`,
    ]),
    { parse_mode: 'HTML' }
  );
});

bot.onText(/^\/addlimit/, (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const text = msg.text || '';

  if (userId !== CONFIG.OWNER_ID) {
    return bot.sendMessage(chatId, `${UI.cross} Owner only.`, { parse_mode: 'HTML' });
  }

  const parts = text.split(/\s+/);
  if (parts.length < 3) {
    return bot.sendMessage(chatId,
      fmt([ `${UI.warn} <b>Usage:</b> <code>/addlimit user_id new_limit</code>` ]),
      { parse_mode: 'HTML' }
    );
  }

  const targetId = Number(parts[1]);
  const newLimit = Number(parts[2]);
  if (!targetId || !newLimit) {
    return bot.sendMessage(chatId, `${UI.cross} Invalid numbers.`, { parse_mode: 'HTML' });
  }

  const targetUser = DB.getUser(targetId);
  if (!targetUser) {
    return bot.sendMessage(chatId, `${UI.cross} User not found.`, { parse_mode: 'HTML' });
  }

  DB.updateUser(targetId, { dailyLimit: newLimit, dailyViewsLimit: newLimit });
  bot.sendMessage(chatId,
    fmt([
      `${UI.check} <b>Limit Updated!</b>`,
      ``,
      `User: <code>${targetId}</code>`,
      `New Daily Limit: <code>${newLimit}</code>`
    ]),
    { parse_mode: 'HTML' }
  );
});

bot.onText(/^\/broadcast/, (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const text = msg.text || '';

  if (userId !== CONFIG.OWNER_ID) {
    return bot.sendMessage(chatId, `${UI.cross} Owner only.`, { parse_mode: 'HTML' });
  }

  const broadcastText = text.replace(/^\/broadcast\s*/, '').trim();
  if (!broadcastText) {
    return bot.sendMessage(chatId,
      fmt([ `${UI.warn} <b>Usage:</b> <code>/broadcast Your message here</code>` ]),
      { parse_mode: 'HTML' }
    );
  }

  ownerState[userId] = { step: 'awaiting_broadcast_confirm', text: broadcastText };
  bot.sendMessage(chatId,
    fmt([
      `${UI.warn} <b>Confirm Broadcast?</b>`,
      ``,
      `${UI.line}`,
      broadcastText,
      `${UI.line}`,
      ``,
      `Send to ALL groups/channels where bot is admin?`
    ]),
    {
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [
          [{ text: `${UI.check} Yes, Send`, callback_data: 'broadcast_confirm' }],
          [{ text: `${UI.cross} Cancel`, callback_data: 'broadcast_cancel' }],
        ]
      }
    }
  );
});

// ═══════════════════════════════════════════════════════════════
//  BROADCAST EXECUTION
// ═══════════════════════════════════════════════════════════════

async function sendBroadcast(text) {
  const chats = DB.getAllChats();
  let sent = 0;
  let failed = 0;

  for (const chat of chats) {
    try {
      await bot.sendMessage(chat.id, text, { parse_mode: 'HTML' });
      sent++;
      await sleep(350);
    } catch (e) {
      failed++;
    }
  }

  // Also DM all users
  const users = DB.getUsers();
  for (const [uid, u] of Object.entries(users)) {
    try {
      await bot.sendMessage(u.id, text, { parse_mode: 'HTML' });
      sent++;
      await sleep(350);
    } catch (e) {
      failed++;
    }
  }

  bot.sendMessage(CONFIG.OWNER_ID,
    fmt([
      `${UI.crown} <b>Broadcast Complete</b>`,
      ``,
      `✅ Sent: <code>${sent}</code>`,
      `❌ Failed: <code>${failed}</code>`
    ]),
    { parse_mode: 'HTML' }
  );
}

// ═══════════════════════════════════════════════════════════════
//  DAILY RESET
// ═══════════════════════════════════════════════════════════════

function resetDailyIfNeeded(userId) {
  const user = DB.getUser(userId);
  if (!user) return;
  const today = new Date().toISOString().split('T')[0];
  if (user.lastReset !== today) {
    DB.updateUser(userId, { lastReset: today, usedToday: 0, usedViewsToday: 0 });
  }
}

// ═══════════════════════════════════════════════════════════════
//  BOT STARTUP LOG
// ═══════════════════════════════════════════════════════════════

bot.getMe().then((me) => {
  console.log(`\n${'='.repeat(50)}`);
  console.log(`  🤖 Bot Started: @${me.username}`);
  console.log(`  🆔 Bot ID: ${me.id}`);
  console.log(`  👑 Owner ID: ${CONFIG.OWNER_ID}`);
  console.log(`  📦 JSON Database Mode`);
  console.log(`  ⏳ Polling (No Webhook)`);
  console.log(`${'='.repeat(50)}\n`);
}).catch((err) => {
  console.error('Failed to start bot. Check your BOT_TOKEN in src/config.js');
  console.error(err.message);
  process.exit(1);
});
