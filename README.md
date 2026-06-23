# AI 简报

一个面向 AI 产品经理场景的个性化新闻简报产品 Demo。项目聚焦“信息过载下的高效阅读”，通过兴趣权重、新闻聚合、AI 中文摘要和用户反馈，把传统新闻流改造成更适合每日决策和行业跟踪的工作台。

## 项目亮点

- **今日日报**：按用户兴趣聚合 AI、科技、游戏等方向的重点新闻，提供推荐理由、中文标题和一句话摘要。
- **快讯**：展示更即时的新闻更新，适合追踪行业热点和突发动态。
- **兴趣管理**：支持调整兴趣方向和权重，用于影响后续推荐排序。
- **历史点赞**：沉淀用户点过赞的新闻，帮助回看高价值内容。
- **热点速览**：用更轻量的列表方式呈现热点标题，点击后可跳转原文。
- **固定详情栏**：阅读中间新闻列表时，右侧详情保持可见，减少反复回到顶部的操作成本。
- **中文 AI 摘要**：对英文新闻做中文标题、中文摘要、中文详情和推荐理由生成。

## 技术栈

- 前端：React、Vite、Lucide React
- 后端：Node.js、Express
- 数据源：NewsAPI、公开 RSS、本地种子数据兜底
- AI 摘要：DeepSeek 或 OpenAI，按环境变量自动选择
- 本地状态：localStorage

## 目录结构

```text
.
├── server/              # Express API 服务
├── src/                 # React 前端源码
├── AI简报-PRD.md        # 产品需求文档
├── AI简报-竞品分析.md   # 竞品分析文档
├── .env.example         # 环境变量示例
├── package.json         # 项目脚本与依赖
└── vite.config.js       # Vite 配置
```

## 快速开始

安装依赖：

```bash
npm install
```

复制环境变量示例：

```bash
cp .env.example .env
```

在 `.env` 中填写自己的 API Key：

```env
DEEPSEEK_API_KEY=
DEEPSEEK_MODEL=deepseek-chat
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
NEWS_API_KEY=
PORT=8787
```

启动前后端：

```bash
npm run dev
```

默认情况下：

- 前端运行在 Vite 输出的本地地址
- 后端运行在 `http://localhost:8787`

## 可用脚本

```bash
npm run dev       # 同时启动前端和后端
npm run client    # 只启动 Vite 前端
npm run server    # 只启动 Express 后端
npm run build     # 构建生产包
npm run preview   # 预览生产构建
```

## API

当前后端提供以下接口：

- `GET /api/health`：服务健康检查
- `GET /api/brief?domains=ai,tech,game`：获取个性化日报内容
- `GET /api/alerts?domains=ai,tech,game`：获取快讯内容

当外部新闻或 AI 服务不可用时，系统会使用 RSS 或本地种子数据兜底，保证 Demo 可展示。

## 产品思路

这个项目不是做“新闻越多越好”的传统门户，而是尝试回答一个更产品化的问题：用户每天真正需要看的新闻，应该如何被筛选、解释和沉淀。

当前推荐逻辑以兴趣权重、新闻新鲜度、可信来源、AI 相关度和用户反馈作为核心信号。它不会假设推荐一定准确，而是通过“热点速览 + 推荐日报 + 历史点赞”的组合，让用户既能快速看重点，也能保留主动探索空间。

## 后续计划

- 接入用户登录和云端画像存储
- 增加推送通道，例如邮件、企业微信或浏览器通知
- 引入更完整的反馈闭环，例如不感兴趣、收藏、已读时长
- 优化推荐权重，让点赞和跳转行为对后续推荐产生更明显影响
- 增加管理后台或数据看板，用于展示推荐效果和用户兴趣变化

## 安全说明

请不要提交 `.env` 文件或任何真实 API Key。仓库只保留 `.env.example` 作为配置示例，真实密钥应保存在本地环境变量或部署平台的 Secret 配置中。
