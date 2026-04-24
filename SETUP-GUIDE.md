# 🚀 高三作文词汇游戏 - 部署指南

跟着这个指南一步步做，全程大约 **20-30分钟**，全部免费。

---

## 📋 步骤总览

```
1. 注册 Supabase (5分钟)  → 数据库
2. 设置数据库 (3分钟)     → 跑一段SQL代码
3. 拿到 API Key (2分钟)   → 复制粘贴
4. 注册 GitHub (5分钟)    → 上传代码用
5. 注册 Vercel (5分钟)    → 部署app
6. 部署 (5分钟)            → 一键deploy
7. 拿到link，发给学生 ✅
```

---

## 第1步：注册 Supabase（数据库）

1. 打开 https://supabase.com
2. 点 **Start your project**（绿色按钮）
3. 用 GitHub 账号登录（如果没有，先去 github.com 注册）
4. 点 **New Project**
5. 填写：
   - Name: `vocab-game`（随便取）
   - Database Password: 设一个**记得住的密码**（之后不需要用，但要记着）
   - Region: 选 **Southeast Asia (Singapore)**（最近）
6. 点 **Create new project**
7. 等大约 **2分钟**让它创建好（页面会变绿）

---

## 第2步：设置数据库（建表）

1. 在 Supabase 项目首页，左边菜单点 **SQL Editor**（图标像 `>_`）
2. 点 **New query**
3. 打开你电脑上的这个文件：
   ```
   D:\OneDrive\作文词汇App\vocab-game\supabase-schema.sql
   ```
4. 全部内容复制（Ctrl+A 然后 Ctrl+C）
5. 贴到 Supabase 的 SQL Editor 里（Ctrl+V）
6. 点右下角 **Run**（绿色按钮）
7. 看到 "Success. No rows returned" 就 OK ✅

**验证**：点左边 **Table Editor**，应该看到 5 个表：
- `students`
- `game_sessions`
- `daily_checkins`
- `achievements`
- `vocab_mastery`

---

## 第3步：拿到 API Key

1. 在 Supabase 项目，左边点 **Project Settings**（齿轮图标，最下面）
2. 点 **API**
3. 你会看到两个值，**两个都要复制**：
   - **Project URL**：长这样 `https://xxxxx.supabase.co`
   - **anon public** key（在 Project API Keys 区域）：很长一串 `eyJhbGc...`
4. 把这两个值告诉我（在聊天里发给我），我帮你填到代码里

---

## 第4步：上传代码到 GitHub

1. 打开 https://github.com 注册账号（如果还没有）
2. 在你的电脑上，安装 **Git**（如果还没装）：
   - 下载：https://git-scm.com/download/win
   - 一直 Next 安装
3. 在 GitHub 上点右上角 **+** → **New repository**
4. 填写：
   - Repository name: `vocab-game`
   - **不要勾任何东西**（README/gitignore/license 都不要）
   - 点 **Create repository**
5. 之后我会教你两条命令把代码推上去

---

## 第5步：注册 Vercel + 部署

1. 打开 https://vercel.com
2. 点 **Sign Up** → 用 **GitHub账号** 登录
3. 登录后，点 **Add New** → **Project**
4. 找到你刚才创建的 `vocab-game` 仓库，点 **Import**
5. 在 **Environment Variables** 区域，添加 2 个变量：
   - Name: `NEXT_PUBLIC_SUPABASE_URL`
     Value: 你的 Supabase URL
   - Name: `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     Value: 你的 Supabase anon key
6. 点 **Deploy**
7. 等约 **2分钟** 部署完成
8. 你会拿到一个 link，类似 `https://vocab-game.vercel.app`

---

## 第6步：发给学生 🎉

把 link 发给学生（WhatsApp / WeChat / 群组都可以）：

```
高三作文词汇游戏 🎮
👉 https://vocab-game.vercel.app

输入你的名字就能玩
每天打卡 +20 XP
最早打卡 +100 XP！
年度Top 10 老师私下奖励 🎁
```

---

## 🛠️ 之后想改东西怎么办？

- **加新词汇**：改 `D:\OneDrive\作文词汇App\vocab.json`，重新部署
- **改奖励XP**：改 `lib/gameLogic.ts` 里的 `XP_PER_QUESTION` 和 `FIRST_OF_DAY_BONUS`
- **看学生数据**：去 Supabase → Table Editor → `students`
- **重置某学生**：在 Supabase 里直接改数据

---

## ❗ 常见问题

**Q: 学生玩的时候出错？**
A: 检查 Vercel 的 Environment Variables 有没有填对

**Q: 排行榜空的？**
A: 第一次玩之后才会有数据

**Q: 想看哪个学生最厉害？**
A: 去 Supabase → SQL Editor，跑：
```sql
SELECT * FROM leaderboard_year LIMIT 10;
```
