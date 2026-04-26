// ═══════════════════════════════════════════════════
//  CONFIGURATION - Edit this file with your details
// ═══════════════════════════════════════════════════

module.exports = {
  // Bot Token from @BotFather
  BOT_TOKEN: process.env.BOT_TOKEN || 'YOUR_BOT_TOKEN_HERE',

  // Owner Info (You)
  OWNER_ID: Number(process.env.OWNER_ID) || 123456789, // Your Telegram numeric ID
  OWNER_USERNAME: process.env.OWNER_USERNAME || '@your_username', // Your Telegram username
  OWNER_WHATSAPP: process.env.OWNER_WHATSAPP || '+92XXXXXXXXXX', // Your WhatsApp number

  // Required Join Links for Verification
  REQUIRED_CHANNEL: process.env.REQUIRED_CHANNEL || '@your_channel',      // Telegram channel username (with @)
  REQUIRED_GROUP: process.env.REQUIRED_GROUP || '@your_group',              // Telegram group username (with @)
  REQUIRED_YOUTUBE: process.env.REQUIRED_YOUTUBE || 'https://youtube.com/@yourchannel', // YouTube channel link
  REQUIRED_WHATSAPP: process.env.REQUIRED_WHATSAPP || 'https://whatsapp.com/channel/yourchannel', // WhatsApp channel link

  // Default daily limits for new users
  DEFAULT_DAILY_LIMIT: 200,
  DEFAULT_DAILY_VIEWS_LIMIT: 200,

  // Owner unlimited
  OWNER_UNLIMITED: true,

  // Maximum projects per user
  MAX_PROJECTS_PER_USER: 5,

  // How many messages to look back when adding a project
  MAX_LOOKBACK_MESSAGES: 50,

  // Delay between reactions in ms (to avoid flood)
  REACTION_DELAY_MS: 1500,

  // JSON DB Files
  DB_USERS: './data/users.json',
  DB_PROJECTS: './data/projects.json',
  DB_STATS: './data/stats.json',
  DB_CHATS: './data/chats.json',
};
