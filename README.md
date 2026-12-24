# MockMate · AI 智能面试教练

面向「2026 第九届传智杯 AI WEB 网页开发挑战赛」的参赛作品。候选人上传简历和目标岗位 JD，选择面试官风格，AI 以多轮对话方式进行追问，并生成结构化复盘报告。

> **在线体验**：https://mockmate-one-pink.vercel.app/
> **代码仓库**：https://github.com/HoYoPy/mockmate
> **体验说明**：无需登录，打开即可上传简历 / JD，开始模拟面试。

## 一、项目介绍

**产品定位**：面向应届生的 AI 模拟面试训练与复盘工具。

**要解决的问题**：应届生缺少真实面试训练机会，不知道面试官会问什么、自己的回答差在哪、怎么针对性提升。

**核心方案**：候选人粘贴简历和目标岗位 JD，选择一个面试官风格（技术面 / HR 面 / 压力面 / 群面），AI 以多轮对话方式进行追问，最后生成结构化复盘报告。

**核心能力**

- 多面试官人格：技术面、HR 面、压力面、群面（多面试官轮流提问）
- 流式多轮追问
- 向量检索（RAG）：内置 201 道结构化面试题，智谱 `embedding-3` 语义检索 + TF-IDF 自动回退
- Agent 化面试流程：显式状态机 opening→questioning→followup→wrapup + evaluate_answer / pick_next_question / finish_interview 工具调用
- 结构化复盘：多维度评分 + 能力雷达图 + 改进建议
- 内容安全：敏感信息脱敏 + 违规拦截 + 不友好用语过滤 + LLM 二次审核
- 模型工程：主模型自动降级、报告 JSON 强约束与重试、SSE 流式 + token 统计
- 前端工程化：组件拆分、错误边界与加载态、报告懒加载、移动端响应式、思考状态可视化
- 简历 × 岗位差距分析：匹配度、缺口技能、可能被问到的问题
- 能力成长曲线：本地保存历史面试成绩并绘制趋势
- 多模态输入：简历文件上传解析（PDF/DOCX/TXT）+ 扫描版 PDF 浏览器端 OCR + JD 截图视觉理解（GLM-4.6V-Flash，OCR 兜底）
- 语音闭环：语音输入（Web Speech API）+ 面试官语音朗读（TTS）
- 基于 OpenAI 兼容接口，可切换 DeepSeek / 智谱 / 通义千问等模型

### 项目截图

| 系统首页 | 简历 × 岗位差距分析 |
|---|---|
| ![系统首页](docs/image.png) | ![差距分析](docs/image-1.png) |

| 模拟面试对话 | 能力雷达图与复盘报告 |
|---|---|
| ![模拟面试](docs/image-2.png) | ![复盘报告](docs/image-3.png) |

![能力成长曲线](docs/image-4.png)

## 二、技术架构

```text
浏览器 (Next.js 前端)
   │  用户输入简历 / JD / 面试回答 / 语音
   ▼
Next.js App Router
   ├── POST /api/chat            对话（Agent + RAG + SSE）
   ├── POST /api/report          结构化复盘报告
   ├── POST /api/gap-analysis    简历 × 岗位差距分析
   └── POST /api/parse-resume    简历文件解析
   ▼
服务端逻辑层
   ├── RAG 检索：智谱 embedding-3 语义向量 + TF-IDF 回退
   ├── Agent 工具循环：评估 → 选题 → 追问 → 收尾
   ├── 内容安全：敏感信息脱敏 + 违规内容拦截
   └── 多模型降级：主模型失败自动切换
   ▼
OpenAI 兼容接口（DeepSeek / 智谱 / OpenAI）
   │  SSE 流式 token / 结构化 JSON
   ▼
前端流式渲染 + 能力雷达图 + 成长曲线
```

| 层 | 技术选型 |
|---|---|
| 前端框架 | Next.js 14（App Router）+ React 18 |
| 语言 | TypeScript |
| 样式 | Tailwind CSS |
| AI 接入 | openai SDK（OpenAI 兼容接口） |
| 流式响应 | ReadableStream（SSE 式逐字输出） |
| 检索增强（RAG） | 智谱 embedding-3 语义向量 + TF-IDF 自动回退 |
| 结构化复盘 | JSON 多维度评分 + 雷达图 |
| 文档解析 | mammoth（DOCX）+ pdf-parse（PDF） |
| 端侧 OCR | tesseract.js（图片识别，免视觉模型） |
| 语音 | Web Speech API（输入）+ SpeechSynthesis（朗读） |
| 内容安全 | guard：敏感信息脱敏 + 违规拦截 + 不友好用语过滤 |
| 可靠性 | 多模型降级 + 报告 JSON 强约束与重试 |
| 部署 | Vercel |

## 三、安装与运行

**快速体验（无需本地部署）**

1. 打开在线地址：https://mockmate-one-pink.vercel.app/
2. 上传或粘贴简历，填写岗位 JD
3. 点「开始分析」查看差距，再点「开始模拟面试」
4. 回答几轮后点「结束并生成复盘报告」

**环境要求**：Node.js 20+（见 `.nvmrc`）、npm。

**环境变量**

| 变量 | 必填 | 说明 |
|---|---|---|
| `OPENAI_API_KEY` | 是 | 大模型 API 密钥 |
| `OPENAI_BASE_URL` | 否 | 默认 `https://api.openai.com/v1`，DeepSeek/智谱等需替换 |
| `OPENAI_MODEL` | 否 | 默认 `gpt-4o-mini` |
| `OPENAI_FALLBACKS` | 否 | 主模型失败时的备用模型，JSON 数组 |
| `GLM_API_KEY` | 否 | 智谱 embedding 密钥；不配置时回退到 TF-IDF |
| `EMBEDDING_BASE_URL` | 否 | 默认 `https://open.bigmodel.cn/api/paas/v4` |
| `EMBEDDING_MODEL` | 否 | 默认 `embedding-3` |
| `VISION_MODEL` | 否 | 默认 `glm-4.6v-flash`（JD 截图视觉理解） |
| `VISION_BASE_URL` | 否 | 默认 `https://open.bigmodel.cn/api/paas/v4` |
| `ENABLE_LLM_MODERATION` | 否 | 默认 `true`，关闭内容安全 LLM 二审可设为 `false` |

**本地运行**

```bash
npm install
cp .env.example .env.local   # Windows PowerShell 用：Copy-Item .env.example .env.local
# 编辑 .env.local 填入 OPENAI_API_KEY
npm run dev
```

打开 http://localhost:3000。

**常用模型配置示例**

```ini
# DeepSeek
OPENAI_API_KEY=sk-你的key
OPENAI_BASE_URL=https://api.deepseek.com
OPENAI_MODEL=deepseek-chat
```

```ini
# 智谱 GLM
OPENAI_API_KEY=你的key
OPENAI_BASE_URL=https://open.bigmodel.cn/api/paas/v4
OPENAI_MODEL=glm-4-flash
```

## 四、目录结构

```text
mockmate/
├── app/
│   ├── api/chat/route.ts       # Agent 对话接口（工具调用 + RAG）
│   ├── api/gap-analysis/route.ts # 简历 × 岗位差距分析接口
│   ├── api/parse-resume/route.ts # 简历文件解析接口
│   ├── api/report/route.ts     # 结构化复盘报告接口
│   ├── error.tsx               # 页面错误边界
│   ├── loading.tsx             # 页面加载态
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/interview/
│   ├── interview-app.tsx       # 容器组件（状态与异步逻辑）
│   ├── interview-setup.tsx     # 面试配置页
│   ├── chat-panel.tsx          # 对话面板
│   ├── message-bubble.tsx      # 消息气泡
│   ├── report-panel.tsx        # 复盘报告（懒加载）
│   ├── gap-analysis.tsx        # 差距分析面板
│   ├── history-chart.tsx       # 成长曲线
│   ├── radar-chart.tsx         # 能力雷达图（SVG）
│   └── constants.ts            # 面试官风格常量
├── lib/
│   ├── ai/client.ts            # OpenAI 兼容客户端
│   ├── ai/guard.ts             # 内容安全过滤
│   ├── interview/
│   │   ├── prompts.ts          # 面试官系统提示词
│   │   ├── agent.ts            # 工具调用 Agent 循环
│   │   ├── state.ts            # 显式面试状态机
│   │   ├── gap.ts              # 差距分析构建与解析
│   │   ├── report.ts           # 复盘报告构建与解析
│   │   └── types.ts            # 类型定义
│   ├── rag/
│   │   ├── index.ts            # 语义优先 + TF-IDF 回退
│   │   ├── embedding-retriever.ts # 智谱 embedding 语义检索
│   │   └── vector-retriever.ts # TF-IDF 向量检索（回退）
│   └── storage/history.ts      # 历史成绩本地存储
├── scripts/                    # embedding 构建与测试脚本
├── docs/技术文档-要点.md        # 技术文档写作要点
├── data/question-bank.json     # 结构化面试题库
├── data/question-embeddings.json # 题库语义向量缓存
├── types/pdf-parse.d.ts        # pdf-parse 类型声明
├── .env.example                # 环境变量模板（密钥不提交）
├── .nvmrc
└── package.json
```

## 五、MVP 功能清单

### P0（已实现，可演示）

- [x] 选择面试官风格：技术面 / HR 面 / 压力面 / 群面
- [x] 输入简历文字与岗位 JD
- [x] 多轮对话式模拟面试（流式输出）
- [x] RAG 题库检索：根据简历 + 岗位检索高频面试题，增强追问
- [x] 结构化复盘：多维度评分 + 能力雷达图 + 改进建议
- [x] 语音输入（Web Speech API）+ 面试官语音朗读（TTS）
- [x] 重新开始 / 清空会话

### P1（冲奖优先实现）

- [x] 简历文件上传解析（PDF/DOCX/TXT）+ JD 截图 OCR（tesseract.js）
- [x] 向量化 RAG：智谱 embedding-3 语义检索 + TF-IDF 自动回退
- [x] Agent 化追问策略：evaluate_answer / pick_next_question / finish_interview 工具调用
- [x] 历史面试记录与成长曲线（localStorage）
- [ ] 用户登录与数据持久化

### P2（加分项）

- [ ] 岗位 JD 联网检索
- [ ] 群面模拟 / 多面试官角色
- [ ] 浏览器端本地模型（Transformers.js / WebGPU）
- [x] 内容安全过滤与隐私保护（敏感信息脱敏 + 违规拦截）

## 六、团队信息

- 学校：广州软件学院
- 团队成员：
  - 王煜（2640153219）
  - 李锐楷（2640153216）
  - 杨述涵（2640153214）
- 指导老师：许鑫 教师 广州软件学院

## 七、部署到 GitHub 与 Vercel

本项目带服务端 API 接口，不能部署到 GitHub Pages（纯静态）。推荐 Vercel，免费且支持流式接口。

### 1. 上传 GitHub

在 GitHub 新建 **Public** 空仓库（不要勾选自动生成 README），然后：

```bash
git init
git add .
git commit -m "feat: AI 智能面试教练骨架"
git branch -M main
git remote add origin https://github.com/HoYoPy/mockmate.git
git push -u origin main
```

### 2. 部署 Vercel

1. vercel.com 用 GitHub 登录 → Add New → Project → 导入 `mockmate` 仓库。
2. 框架自动识别为 Next.js，直接 Deploy。
3. 在 Project Settings → Environment Variables 添加 `OPENAI_API_KEY`、`OPENAI_BASE_URL`、`OPENAI_MODEL`。
4. Redeploy 后打开 `https://mockmate-one-pink.vercel.app/` 即可在线运行。

### 3. 注意事项

- API 密钥只放 Vercel 环境变量，不要提交到仓库。
- 部署后的在线地址可作为 Web 赛道「在线演示」加分项写进技术文档。

## 八、提交材料

比赛要求的提交材料已整理到 `docs/`：

- `docs/技术文档.md`：完整技术文档，可直接导出为 PDF（≤30 页）
- `docs/技术文档-要点.md`：社会价值、商业模式、市场空间与文档大纲
- `docs/演示视频脚本.md`：5-8 分钟演示视频的拍摄脚本
- `docs/提交材料清单.md`：提交前检查项

## 九、常见问题

- **需要登录吗？** 不需要，打开在线地址即可体验。
- **本地运行需要什么？** Node.js 20+，以及一个 OpenAI 兼容接口的 API Key。
- **支持哪些模型？** DeepSeek、智谱、OpenAI 等，通过 `OPENAI_BASE_URL` 和 `OPENAI_MODEL` 切换。
- **数据存在哪里？** 面试成绩只保存在浏览器 `localStorage`，不会上传到服务器。
- **项目截图和文档在哪里？** 都在 `docs/` 目录下。

## 十、已知限制与后续工作

- **文件大小**：单个简历文件限制 10MB，超大文件会提示压缩后重试。
- **扫描版 PDF**：带文字层的 PDF 直接解析；扫描版 PDF 会在浏览器端渲染后调用 tesseract.js OCR（最多处理前 4 页）。
- **语义检索**：当前优先使用智谱 `embedding-3` 语义向量，接口不可用时自动回退到 TF-IDF + 同义词扩展。
- **题库规模**：当前 201 道结构化题目，已覆盖前端、后端、AI、数据、测试、运维、安全、移动端和软素质，后续可继续扩充。
- **账号体系**：当前成绩保存在浏览器 `localStorage`，云端账号与跨设备同步为后续规划。
