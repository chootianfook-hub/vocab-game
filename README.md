# 高三作文词汇游戏 🎮

毅而山补习中心 · 130个高级作文词汇练习app

## 技术栈
- Next.js 16 (App Router)
- TypeScript + Tailwind CSS v4
- Framer Motion (动画)
- Supabase (数据库)
- Vercel (部署)

## 功能
- ✅ 5种题型轮换：选择题(s2a/a2s) / 填空 / 配对 / 拼写
- ✅ XP / 等级 / 段位 (青铜→王者)
- ✅ 称号系统 (12个)
- ✅ 19个成就勋章
- ✅ 每日打卡 + 最早打卡奖励 (1st/2nd/3rd)
- ✅ 连续打卡streak
- ✅ 排行榜 (今日/本周/本月/年度)
- ✅ 词汇掌握度追踪 (避免重复出题)
- ✅ 移动端友好

## 部署
看 [SETUP-GUIDE.md](./SETUP-GUIDE.md)

## 本地开发
```bash
npm install
cp .env.local.example .env.local
# 填入 Supabase credentials
npm run dev
```

## 文件结构
```
app/
  page.tsx                # 登录页 (输入名字)
  home/page.tsx           # 主页 (打卡 + 数据)
  play/page.tsx           # 游戏页 (10题挑战)
  leaderboard/page.tsx    # 排行榜
  profile/page.tsx        # 个人成就
lib/
  vocab.json              # 130 个词汇数据
  types.ts                # TypeScript 类型
  gameLogic.ts            # XP/等级/段位/成就逻辑
  questionGenerator.ts    # 5种题型生成器
  supabase.ts             # 数据库操作
supabase-schema.sql       # 数据库建表脚本
```
