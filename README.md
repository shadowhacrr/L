# AutoReact Pro Bot - Deployment Guide

## 🚀 Step by Step (Railway / VPS / Local)

### 1️⃣ Prerequisites
- Node.js 18+ installed
- A Telegram Bot Token from [@BotFather](https://t.me/BotFather)
- Your Telegram numeric User ID (get it from [@userinfobot](https://t.me/userinfobot))

---

### 2️⃣ Upload / Clone Project
```bash
# If using Railway, upload this folder to GitHub or directly to Railway
# If using VPS:
cd ~
mkdir bot && cd bot
# Upload all files here
```

---

### 3️⃣ Install Dependencies
```bash
npm install
```

---

### 4️⃣ Configure the Bot
Open `src/config.js` and fill in your details:

```js
BOT_TOKEN: 'YOUR_BOT_TOKEN_HERE',
OWNER_ID: 123456789,                // Your Telegram numeric ID
OWNER_USERNAME: '@your_username',     // Your Telegram username
OWNER_WHATSAPP: '+92XXXXXXXXXX',    // Your WhatsApp number

REQUIRED_CHANNEL: 'https://t.me/your_channel',   // Force join channel link
REQUIRED_GROUP: 'https://t.me/your_group',         // Force join group link
REQUIRED_YOUTUBE: 'https://youtube.com/@yourchannel',
REQUIRED_WHATSAPP: 'https://whatsapp.com/channel/yourchannel',
```

> **Important:** For verification to work, `REQUIRED_CHANNEL` and `REQUIRED_GROUP` must be **public** and the bot must be an **admin** in both so it can check membership.

---

### 5️⃣ Run the Bot
```bash
npm start
```

You should see:
```
==================================================
  🤖 Bot Started: @YourBotUsername
  🆔 Bot ID: 123456789
  👑 Owner ID: 123456789
  📦 JSON Database Mode
  ⏳ Polling (No Webhook)
==================================================
```

---

## 🛤 Deploy on Railway (Recommended - Free)

1. Go to [railway.app](https://railway.app) and login with GitHub
2. Click **New Project** → **Deploy from GitHub repo**
3. Push this bot code to a GitHub repo first:
   ```bash
   git init
   git add .
   git commit -m "AutoReact Bot"
   git branch -M main
   git remote add origin https://github.com/YOURNAME/autoreact-bot.git
   git push -u origin main
   ```
4. In Railway, select your repo and deploy
5. Go to **Variables** and add:
   - `BOT_TOKEN` = your bot token
   - `OWNER_ID` = your numeric ID
   - `OWNER_USERNAME` = your Telegram username
   - (Optional) Other variables if you want to override config.js
6. Railway will auto-start with `npm start`
7. **Done!** Bot runs 24/7

---

## 🖥 Deploy on VPS (Ubuntu)

```bash
# Update system
sudo apt update && sudo apt install -y nodejs npm git

# Clone your repo
git clone https://github.com/YOURNAME/autoreact-bot.git
cd autoreact-bot

# Install
npm install

# Edit config
nano src/config.js

# Install PM2 to keep bot running forever
sudo npm install -g pm2

# Start with PM2
pm2 start src/bot.js --name autoreact-bot
pm2 save
pm2 startup

# Check logs
pm2 logs autoreact-bot
```

---

## ⚙️ How Bot Works

### User Flow:
1. User sends `/start`
2. Bot shows 4 join buttons (Channel, Group, YouTube, WhatsApp)
3. User joins all and taps **Verify**
4. Bot checks Telegram joins → approves
5. Main Menu opens
6. User taps **Add Project** → sends channel/group link
7. Bot checks if it is **admin** in that chat
8. User picks emoji and post count
9. Bot sends reactions to recent posts
10. Bot also **auto-reacts to all NEW future posts**

### Owner Commands:
- `/stats` - Full statistics
- `/addlimit 123456789 500` - Increase a user's daily limit
- `/broadcast Hello everyone!` - Send message to ALL chats & users

### Limits:
- New users: `200` reactions/day (change in config.js)
- Owner: Unlimited
- Users can recharge by contacting you

---

## ❗ Important Notes

1. **Bot must be ADMIN** in the target channel/group. Without admin rights, reactions cannot be sent.
2. **Public channels/groups only** for best results. Private invite links cannot be auto-reacted to existing posts easily.
3. **Message IDs**: If user sends a link like `t.me/channel/123`, bot reacts starting from message 123 backwards. If just `t.me/channel`, bot guesses message IDs (less reliable for old posts but works for new ones via auto-monitor).
4. **No Webhook**: Bot uses polling. It works everywhere without domain/SSL setup.
5. **JSON Database**: All data is saved in `data/` folder. No MongoDB/PostgreSQL needed.

---

## 🆘 Troubleshooting

| Problem | Solution |
|---------|----------|
| Bot doesn't start | Check `BOT_TOKEN` in config.js |
| Verify fails | Make sure REQUIRED_CHANNEL and REQUIRED_GROUP are PUBLIC and bot is admin in them |
| "Cannot resolve link" | User must send public channel link like `t.me/channelname` |
| Reactions not sending | Bot MUST be admin in target with post permission. Also check Bot API supports reactions (BotFather → Bot Settings → Allow Reactions) |
| Bot stops after closing terminal | Use `pm2` or deploy to Railway |

---

Made with 🔥 by AutoReact Pro
