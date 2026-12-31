# 职途 CareerKit（job-workbench）项目说明文档

> 本文档面向开发者与维护者，说明项目的定位、技术栈、目录结构、架构分层、数据模型、功能模块、API 约定、AI 与 Agent 设计、构建部署方式及已知限制。
>
> 产品视角的介绍、安装步骤、功能演示和版本更新请先阅读根目录的 [README.md](../README.md)。
>
> 文档基于仓库当前代码（`package.json` 版本 `0.5.0`，`main` 分支最新提交 `a8c3bb1`）整理，最后更新于 2026-12-30。

## 目录

1. 项目概览
2. 技术栈
3. 运行形态与数据位置
4. 目录结构
5. 架构与关键流程
6. 数据模型
7. 功能模块说明
8. API 路由一览
9. AI 能力与模型配置
10. 国际化与 UI 约定
11. 环境变量
12. 开发指南
13. 构建、部署与发布
14. 安全与隐私
15. 测试体系
16. 近期变更
17. 已知限制与改进建议
18. 关键文件索引

---

## 1. 项目概览

**职途 / Zhitu CareerKit** 是一个本地优先的求职 Agent 工作台，面向实习、校招和社招求职场景，把求职全流程收拢在一个应用里：

- 结构化简历编辑、模板/主题切换与 PDF / PNG / DOCX 导出
- AI 简历诊断与优化、JD 匹配定制、求职信与平台招呼语生成
- 面试准备资料生成、四类模拟面试与 AI 复盘
- 面试题库管理（按 Docker / K8s / Linux 等领域分组分类、侧栏筛选、搜索、编辑、收藏、上传 PDF/Word/TXT/MD/JSON 自动识别并预览题目后再导入）
- 项目经历信息库（技术栈标签、角色、亮点、关键数据、附件上传与预览下载）
- 社招信息库（用工性质、甲方、投递状态、薪资、联系人、匹配度）
- 校招信息库（内置 JSON 数据快照 + 自定义数据校验脚本）
- 求职资料库（按岗位档案或资料类型聚合所有成果）与统一回收站
- 投递看板/列表跟进，支持绑定具体简历版本
- 应用内 Agent：自然语言检索并调用内置工具，写操作需用户确认
- 四个可复用的编码代理 Skill（`.agents/skills/`）

应用形态包括：本地源码运行（Next.js）、Docker 镜像、Tauri 2 桌面客户端，以及维护者提供的在线预览。个人数据保存在本机 SQLite，不依赖云端账号体系。

## 2. 技术栈

| 层次 | 选型 | 说明 |
| --- | --- | --- |
| 框架 | Next.js 16（App Router）+ React 19 + TypeScript 5 | 页面为 Server Component，业务交互集中在客户端单页壳 |
| 样式与组件 | Tailwind CSS 4、shadcn/base-ui、lucide-react、recharts、dnd-kit | 设计令牌与主题位于 `src/app/globals.css`，UI 基元位于 `src/components/ui` |
| 客户端状态 | React 状态 + Zustand（`src/stores`） | `CareerKitApp` 持有全局业务状态，编辑器使用 Zustand store |
| 国际化 | next-intl 4 | `messages/zh-CN.json`、`messages/en.json`，语言持久化在 `NEXT_LOCALE` Cookie |
| 持久化 | Prisma 6 + SQLite | Schema 位于 `prisma/schema.prisma`，迁移位于 `prisma/migrations` |
| AI | Vercel AI SDK 6（`ai`、`@ai-sdk/react`、`@ai-sdk/openai`、`@ai-sdk/openai-compatible`、`@openrouter/ai-sdk-provider`） | 兼容 OpenAI 协议的多服务商接入；Agent 使用 `ToolLoopAgent` |
| 校验 | Zod 4 | API 请求体、AI 结构化输出、表单草稿均以 Zod 校验 |
| 文档处理与导出 | docx、jspdf、pdf-parse、word-extractor、modern-screenshot、qrcode | 简历与面试资料导出、上传解析、扫码图生成 |
| 桌面壳 | Tauri 2（Rust，`src-tauri`） | 打包 Node 独立运行时作为 sidecar 后端，WebView 指向本地端口 |
| 测试 | Vitest 4 + Node 内置 `node --test` | 79 个 `*.test.ts(x)` 文件与桌面运行时检查脚本 |
| 自动化 | Node ESM 脚本（`scripts/*.mjs`） | 数据库迁移、校招数据校验、桌面构建与烟测 |

## 3. 运行形态与数据位置

| 形态 | 入口 | 数据位置 | 说明 |
| --- | --- | --- | --- |
| 本地源码 | `npm run dev`（端口 3000） | `prisma/dev.db`，密钥来自 `.env.local` | `predev` 自动执行迁移与示例数据初始化 |
| Docker | `docker run` / `docker compose up` | 数据卷 `zhitu-data:/data/dev.db` | `ZHITU_SETTINGS_SECRET` 由环境注入 |
| 桌面版（Tauri） | 安装包启动，内嵌后端运行在 `127.0.0.1:43187` | 应用数据目录 `careerkit.db` + `settings.key` | 升级前自动备份数据库与密钥；打开时提示新版本 |
| 在线预览 | `https://lujie.chozzc.dev` | 浏览器本地存储 | 与本地/Docker 数据不互通 |

各形态之间不会自动同步个人数据；`careerkit.db` 与 `settings.key` 必须成对备份。

## 4. 目录结构

```text
.agents/skills/         四个求职 Agent Skill（resume-improvement / prepare-job-interview /
                        mock-interview-coach / job-application-writer），供 Codex、Claude Code 复用
.github/workflows/      desktop-check.yml（桌面运行时检查）、docker-image.yml（GHCR 镜像发布）
data/campus/current.json 校招招聘数据快照（自定义数据放 data/campus/custom，不提交）
docs/                   项目说明文档（本文件）
messages/               zh-CN.json / en.json 国际化文案
prisma/                 schema.prisma、migrations/ 迁移目录、本地 dev.db（不提交）
public/brand|images/    品牌资产与 README 演示素材
scripts/                migrate.mjs、check-campus.mjs、desktop-build.mjs、desktop-runtime.mjs、
                        desktop-platform.mjs、desktop-smoke.mjs、desktop-runtime.check.mjs
src/app/                Next.js 页面与 API 路由
  [view]/page.tsx       通用工作台视图页（校验路径与 NavKey 后渲染 CareerKitApp）
  resume/edit/          简历编辑器直达页（?version=<id>）
  library/[[...detail]] 求职资料库页（支持岗位档案/分类深链与 ?group=）
  api/**                业务 API（详见第 8 节）
src/components/         业务视图与共享组件
  app/                  应用壳：careerkit-app、侧边栏、顶栏、引导、回收站、导航
  agent/                Agent 助手面板
  dashboard|resume|match|interview|library|pipeline|qbank|projects|social-jobs|campus|settings
  editor|preview|ui|shared|ai-elements
src/hooks/              浏览器 Hook（如语音识别 use-speech-recognition）
src/i18n/               next-intl 配置（config.ts、request.ts）
src/lib/                领域逻辑、数据访问、AI 能力、导出与解析
  agent/                Agent 定义、工具集、上下文裁剪、线程存储
  ai/                   Provider 注册表、设置与密钥、任务封装、错误归一化
  repository.ts         核心数据访问与首屏数据聚合
  db.ts                 双 Prisma 客户端（含软删除扩展）
  trash.ts              回收站与快照恢复
  career-library.ts     资料库聚合模型
  resume-*.ts           简历内容/适配/主题/导出/解析/命名/版本
  interview*.ts         模拟面试与面试准备资料
  project.ts / project-document.ts / project-questions.ts / project-link.ts / project-document-export.ts / social-job.ts / campus.ts / job-analysis.ts / pipeline.ts / dashboard.ts ...
src/proxy.ts            请求边界中间件（桌面会话校验、跨站写请求拦截）
src/stores/             简历编辑器状态（resume-store、editor-store）
src/types/              共享类型声明
src-tauri/              桌面壳（Rust 主进程、平台配置、打包资源 staging 目录 backend/）
third-party/            第三方许可证（JadeAI）
```

## 5. 架构与关键流程

### 5.1 分层与数据流

```text
浏览器 / Tauri WebView
  │
  ├─ Server Component 页面（[view]/page.tsx、/resume/edit、/library/[[...detail]]）
  │     └─ getAppData() 聚合首屏数据（InitialData）并注入 CareerKitApp
  │
  ├─ CareerKitApp（客户端单页壳）
  │     ├─ 业务视图组件（dashboard / resume / match / interview / qbank / projects /
  │     │   library / pipeline / campus / socialjobs / settings / trash）
  │     ├─ AgentAssistant（useChat + SSE，常驻右下角）
  │     └─ fetch("/api/...") ──▶ Route Handler（Zod 校验、错误映射）
  │                                     └─ src/lib 领域模块
  │                                           ├─ ai/*（模型调用与结构化输出）
  │                                           └─ repository.ts / trash.ts 等
  │                                                 └─ prisma（SQLite）
  └─ 桌面壳（src-tauri）：启动 Node sidecar、窗口管理、外链交给系统浏览器
```

- **首屏**：`InitialData` 包含 `questionBankItems`、`socialJobs`、`projects`、`versions`、`jobs`、`applications`、`interviews`、`interviewPreparations`、`settings`（已脱敏的 AI 配置）。
- **写操作**：客户端调用对应 `/api/*` 路由完成持久化，再更新本地状态或重新拉取列表；部分接口（如删除岗位、回收站操作）会直接回传最新 `getAppData()`。
- **预热**：`src/lib/ai-route-prewarm.ts` 定义 `AI_ROUTE_WARMUP_PATHS`，进入 AI 相关流程前以 `GET` 预热路由（各 AI 路由的 `GET` 返回 `204`）。
- **保存保护**：`src/lib/save-close-guard.ts` 在简历存在未保存编辑时拦截页面关闭/跳转。

### 5.2 前端单页壳

- `src/lib/navigation.ts` 维护 `NavKey` 与路径映射：`dashboard`、`campus`、`resume`、`match`、`pipeline`、`interview`、`qbank`、`socialjobs`、`projects`、`library`、`settings`、`trash`。
- `src/components/app/navigation.tsx` 定义侧边栏分组（`workflow` / `system`）。当前侧边栏展示：控制中心、简历编辑器、JD 匹配优化、面试助手、面试题库、项目信息库、求职资料库、投递岗位跟进，以及系统组的设置、回收站。
- 校招信息库（`/campus`）和社招信息库（`/socialjobs`）的路由、页面组件、API 仍保留，可直接通过 URL 访问，但入口已从侧边栏移除（见第 16 节）。
- `CareerKitApp` 负责视图切换、URL 同步、弹窗与全局提示、AI 配置就绪判断（`src/lib/ai/readiness.ts`）、首次使用引导（`src/lib/first-use-tour.ts`，10 步含欢迎页）、Agent 面板显隐偏好等。
- 简历编辑器另有直达路径 `/resume/edit?version=<resumeVersionId>`；资料库支持 `/library/<target>` 深链与 `?group=job|type` 分组。

### 5.3 数据访问层与软删除

- `src/lib/db.ts` 导出两个客户端：
  - `database`：原始 PrismaClient，供事务与底层操作使用；
  - `prisma`：通过 `$extends` 包装的客户端。对 `ResumeVersion`、`Application`、`InterviewSession`、`InterviewPreparation`、`AgentThread` 五张表的读取/更新类操作自动追加 `deletedAt: null` 条件；**绕过扩展的原始 SQL 写入必须自行过滤 `deletedAt`**。
- `src/lib/repository.ts` 集中业务读写：示例数据初始化（`ensureSeedData`）、重置与清理（`resetAppDataToSample`、`clearSampleData`）、`getAppData()`、AI 配置读写与测试记录、简历版本创建/更新/优化元数据、岗位与投递、面试与准备资料记录等。
- `src/lib/trash.ts` 负责回收站：`moveToTrash` / `moveManyToTrash`（写入 `deletedAt`）、`TrashSnapshot` 快照（清空示例数据时暂存 `job-analysis`，以及模拟面试单删的 `questions`、`feedback`）、恢复与永久删除（永久删除和清空需要显式 `confirmed: true`，并检测冲突）。

### 5.4 AI 调用层

- `src/lib/ai/provider-registry.ts`：维护模型服务商分组（国内、国际、聚合网关、本地、自定义）与默认模型、可编辑 Base URL、是否可省略 API Key，以及历史模型名映射（`AI_MODEL_RENAMES`）。
- `src/lib/ai/settings.ts`：校验与归一化 AI 设置、生成持久化补丁、对外脱敏（`redactAiSettings` 只返回 `apiKeyPreview` 与 `hasApiKey`）、计算运行时有效设置。
- `src/lib/ai/secrets.ts`：使用 AES-256-GCM 加密保存 API Key，格式为 `v1.<iv>.<tag>.<ciphertext>`；密钥由 `SHA-256(ZHITU_SETTINGS_SECRET ?? DATABASE_URL ?? 固定占位串)` 派生。更换 `ZHITU_SETTINGS_SECRET` 会导致旧 Key 无法解密。
- `src/lib/ai/client.ts`、`errors.ts`、`readiness.ts`：模型实例创建、错误归一化为可读文案、判断 AI 是否就绪（普通任务与视觉导入区分）。
- 具体任务：
  - `src/lib/ai-service.ts`：`tailorResumeWithAI`（JD 定制）、`optimizeResumeWithAI`（简历优化）、`analyzeResumeWithAI`（简历诊断）。
  - `src/lib/ai/`：`resume-diagnosis.ts`、`resume-import.ts`（上传简历解析与扫描版视觉识别导入）、`resume-draft.ts`、`resume-snapshot.ts`、`application-message.ts`（求职信/招呼语）、`tasks.ts`（连接测试等）、`interview-tasks.ts`（出题与复盘）、`interview-preparation-task.ts`（面试准备资料）。
- AI 结构化输出由 Zod Schema 约束，必须在服务端再次校验后才写入数据库（例如面试准备接口拒绝 `source !== "ai"` 的结果）。

### 5.5 应用内 Agent 子系统

核心文件位于 `src/lib/agent/` 与 `src/app/api/agent/`：

- **Agent 定义**（`career-agent.ts`）：基于 Vercel AI SDK 的 `ToolLoopAgent`，`id = zhitu-career-agent`，最多 8 步；指令中注入当前日期（`chinaDate()`）与语言。
- **工具集**：
  - 只读：`search_campus`（校招检索/详情）、`search_pipeline`（岗位与投递检索）、`get_resume_context`（按名称/岗位/技能/学校/公司/项目检索或按 ID 读取脱敏简历）；
  - 需审批写入：`update_application_card`、`create_resume_from_experience`、`create_jd_tailored_resume`、`create_interview_preparation`、`create_mock_interview`、`update_resume_presentation`；
  - 参数收集（不写库）：`configure_jd_optimization`、`configure_interview`，由前端渲染可选择卡片返回结果。
- **工具收敛**（`prepareStep`）：若最近已返回配置结果，则只放行待执行的写入工具（如 JD 定制、面试准备、模拟面试）；存在待完成配置写入时仅激活该工具，防止模型跳步或重复调用。
- **审批**：所有业务写入声明 `needsApproval: true`，前端展示具体对象与操作，用户确认后才执行；审批一旦被消费但结果未知，会标记为 `output-error` 并提示核对已有成果，避免同一次审批重放。
- **上下文控制**（`message-context.ts`）：
  - `AGENT_CONTEXT_TOKEN_BUDGET = 24_000`（按中英文混合估算）；
  - `prepareAgentContext` 先用 `pruneMessages` 移除旧轮次的推理内容，再从最新消息向前装入预算，**不裁剪当前轮次及仍在等待的调用/审批**；必须裁剪到受保护区间之外时抛出 `AgentContextError`（HTTP 422，提示缩短 JD 或分批提问）；
  - `mergeLatestMessage` 只允许客户端续接最后一条消息，且仅接受审批决定或配置结果，拒绝伪造调用历史。
- **对话持久化**（`thread-store.ts`）：`AgentThread.messages` 以 JSON 字符串保存；保存时以 `updatedAt` 做乐观并发控制，冲突抛 `AgentThreadConflictError`（HTTP 409）；首条用户消息自动生成最多 28 字的标题；删除为软删除进入回收站。
- **对话接口**（`/api/agent/chat`）：校验请求、加载线程、校验并转换 UI 消息、消费审批前先做上下文检查、以 SSE 流式返回（`toUIMessageStream`），`onFinish` 持久化；`maxDuration = 60`。
- **隐私**：`get_resume_context` 读取简历时过滤邮箱、电话等联系方式；管线检索列表中的 JD 截断为前 400 字（精确读取单条岗位时才返回完整 JD），避免 20 条记录撑爆单轮预算。
- **Agent 工具目前未覆盖**面试题库、项目信息库、社招信息库（见第 17 节）。

### 5.6 简历数据模型、导入与导出

- 简历内容保存在 `ResumeVersion.content`（JSON），分区类型见 `src/lib/constants.ts` 的 `SECTION_TYPES`（个人信息、教育、工作、实习、项目、证书、自我评价、摘要、技能、语言、GitHub、二维码、自定义等），模板见 `TEMPLATES`。
- `src/lib/resume-content.ts` 提供内容校验与归一化；`resume-adapter.ts` 负责不同形态简历数据的适配；`resume-theme.ts` 归一化主题（颜色、字体、字号、行距、页边距、分区间距、头像样式、标志大小），非法值自动回退默认。
- 版本管理：`resume-versioning.ts` 与 `repository.ts` 的 `createResumeVersion` 支持从原简历复制生成独立版本；优化版本需同时携带 `sourceResumeId`、`baseResume` 与 `optimizationMeta`（`/api/resume-versions` 中有强校验）；`DELETE /api/resume-versions?scope=optimized` 用于清理优化版本。
- 导入解析：`resume-file-parsers.ts` 提取 PDF 文本、Word 文本并归一化；扫描版 PDF 可通过视觉模型导入（`/api/ai/resume-import`）。`src/lib/ocr.ts` 封装 tesseract.js 本地 OCR（chi_sim + eng，单例 worker 串行识别，语言包首次使用时下载到上传目录同级的 `ocr/` 并缓存），供题库导入离线识别扫描版 PDF。
- 导出：
  - 简历：PDF（jspdf/打印）、PNG（modern-screenshot）、可编辑 DOCX；版式与 DOCX 样式分别由 `resume-export-layout.ts`、`resume-inline-layout.ts`、`resume-docx-style.ts` 控制；
  - 面试准备资料：Word（docx）与适合打印的 PDF（`interview-preparation-export.ts`，打印使用独立 HTML 而不是弹窗依赖）；
  - 命名规则统一在 `resume-naming.ts`。

## 6. 数据模型

### 6.1 关系概览

```text
Resume 1 ─── N ResumeVersion
Job    1 ─── N ResumeVersion（岗位定制版本，可空）
Job    1 ─── 1 Application（jobId 唯一）
Job    1 ─── N InterviewSession / InterviewPreparation（可空）
ResumeVersion 1 ─── N Application / InterviewSession / InterviewPreparation
Settings（单例 id = "singleton"）
AgentThread / TrashSnapshot / SocialJob（各自独立）
QuestionBankItem N ─── 1 Project（可空，projectId 关联项目）
```

### 6.2 模型说明

| 模型 | 职责 | 关键字段 | 软删除 |
| --- | --- | --- | --- |
| `Resume` | 简历主档 | `name`、时间戳 | 否 |
| `ResumeVersion` | 简历版本快照 | `name`、`summary`、`content`(JSON)、`resumeId`、`jobId` | 是（`deletedAt`） |
| `Job` | 岗位与完整 JD | `company`、`title`、`city`、`source`、`jd`、`link`、`deadline`、`analysis`(JSON) | 否（删除岗位会级联处理关联投递并同步快照） |
| `Application` | 投递跟进卡片 | `status`(枚举)、`interviewRound`、`appliedAt`、`stageDate`、`nextFollowUpAt`、`notes`、`resumeVersionId`、`jobId`(唯一) | 是 |
| `InterviewSession` | 模拟面试 | `mode`、`status`、`context`、`questions`、`answers`、`feedback`、`currentQuestionIndex`、`completedAt` | 是 |
| `InterviewPreparation` | 面试准备资料 | `mode`、`context`(JSON)、`content`(JSON) | 是 |
| `Settings` | 全局设置单例 | `aiProvider`、`aiModel`、`aiBaseUrl`、`aiApiKey`(密文)、`aiEnabled`、`aiTemperature`、`aiLastTestedAt`、`aiLastTestStatus`、`sampleDataCleared` | 否 |
| `AgentThread` | Agent 会话 | `title`、`messages`(JSON 字符串)、`summary` | 是 |
| `TrashSnapshot` | 回收站快照 | `kind`(`job-analysis` / `questions` / `feedback`)、`recordId`、`name`、`content`(JSON) | 否（随永久删除清理） |
| `QuestionBankItem` | 面试题库条目 | `question`、`answer`、`category`、`tags`、`source`、`starred`、`projectId`（可空，关联 Project） | 否（硬删除） |
| `SocialJob` | 社招岗位记录 | `company`、`nature`、`client`、`title`、`jd`、`status`、`appliedAt`、`interviewAt`、`salary`、`contact`、`contactInfo`、`channel`、`notes`、`matchScore`(0-100) | 否（硬删除） |
| `Project` | 项目经历信息 | `name`、`company`、`summary`、`role`、`period`、`techStack`、`description`、`highlights`、`metrics`、`keywords`、`link`、`sourceDoc`、`document`（提炼后的项目档案 Markdown）、`documentUpdatedAt` | 否（硬删除） |

`ApplicationStatus` 枚举（分阶段投递状态）：`APPLIED`（已投递）、`RESUME_PASSED`（简历通过，进入面试）、`ASSESSMENT`（笔试 / 测评）、`INTERVIEW`（面试中）、`OFFER`、`RESUME_REJECTED`（简历未通过，未进入面试）、`ASSESSMENT_REJECTED`（笔试 / 测评未通过）、`INTERVIEW_REJECTED`（面试未通过）、`ARCHIVED`（归档）。面试轮次（`interviewRound`）取值：`""`、`FIRST`、`SECOND`、`THIRD`、`HR`。

### 6.3 迁移记录

迁移按时间顺序位于 `prisma/migrations/`：

1. `20260624163000_initial_local_schema`
2. `20260716130000_add_interview_preparations`
3. `20260815090000_remove_follow_up_log`
4. `20260815170000_redesign_data_relationships`
5. `20260815180000_align_redesigned_schema`
6. `20260819150000_add_agent_threads`
7. `20260824090000_track_sample_data_clear`
8. `20260926090000_refresh_sample_dates`
9. `20261112110000_unified_trash`
10. `20261230000000_add_question_bank`
11. `20261230120000_add_social_job_and_project`
12. `20261230130000_add_project_company`
13. `20261230140000_add_project_attachments`
14. `20261231005154_project_document_and_question_link`（`Project.document` / `documentUpdatedAt`、`QuestionBankItem.projectId`）
15. `20261231120000_application_staged_status`（投递状态分阶段化：旧 `REJECTED` 数据迁移为 `RESUME_REJECTED`）

`scripts/migrate.mjs` 在 `predev`、`prestart` 中自动执行 `prisma migrate deploy`，并兼容极早期库结构（把旧 `Resume.content` 迁移为 `ResumeVersion`，将重复的 `READY` 投递归档）。桌面端在迁移前会对比本地迁移历史：数据库属于更新版本时拒绝降级，需要升级时先用 `VACUUM INTO` 备份数据库与 `settings.key`。

## 7. 功能模块说明

| 视图 | 路径 | 主要组件 / 逻辑 | 要点 |
| --- | --- | --- | --- |
| 控制中心 | `/dashboard` | `components/dashboard/dashboard-workspace.tsx`、`lib/dashboard.ts` | 统计投递岗位、活跃流程、到期跟进、Offer；近期处理事项与阶段分布；快速入口 |
| 简历编辑器 | `/resume`、`/resume/edit` | `components/resume/*`、`components/editor/*`、`components/preview/*`、`stores/resume-store.ts` | 简历库与编辑器两种模式；模板、主题、分区布局、AI 诊断/优化、上传导入、导出 PDF/PNG/DOCX、保存状态与离开拦截 |
| JD 匹配优化 | `/match` | `components/match/match-view.tsx`、`lib/ai-service.ts`、`lib/job-analysis.ts` | 粘贴完整 JD，选择优化方向后生成独立定制版本并保存岗位分析；不覆盖原简历 |
| 面试助手 | `/interview` | `components/interview/*`、`lib/interview.ts`、`lib/interview-service.ts`、`lib/interview-preparation.ts` | 准备资料（概览、能力画像、证据矩阵、知识点、深挖、针对性问题、计划）与模拟面试（综合 8 题 / 项目 6 题 / 行为 6 题 / HR 6 题）；逐题作答、语音输入、AI 复盘与再生成、导出 Word/PDF |
| 面试题库 | `/qbank` | `components/qbank/question-bank-view.tsx`、`src/lib/question-categories.ts`、`src/lib/question-upload.ts`、`src/lib/question-answer.ts`、`src/lib/ai/question-import.ts`、`/api/question-bank*` | 预置 7 组 26 个分类（容器与云原生 / 系统与网络 / 数据库与缓存 / 中间件与消息队列 / 编程语言与前端 / 架构与算法 / 面试综合，含 Docker、Kubernetes、Linux、MySQL、Redis、Kafka 等）并支持自定义分类；顶部统计卡（题目总数 / 覆盖分类 / 重点收藏）、按领域分组的图标化分类看板（彩色分类标签 + 计数，点击筛选）、关键词搜索、仅看重点、卡片式题目列表（分类色块图标、标签、来源）、展开查看答案；答案自动图示化（编号步骤→时间线，`A → B → C`→流程图，`- ` 要点→要点列表，` ``` `→代码块，`**加粗**` 与行内代码），详情见 `src/components/qbank/question-answer-view.tsx` 与 `question-visuals.tsx`；支持上传本地文件（PDF/DOC/DOCX/TXT/MD/JSON）自动识别为多道题目，以结构化预览列表逐条编辑/移除后一次性导入（`POST /api/question-bank` 仍支持 `{items:[...]}` 批量写入并可选 `projectId`，单次最多 2000 条）；关联项目的题目在卡片上显示项目标记，搜索可按项目名匹配，展开后可一键跳转到项目信息库；PDF 提取不要求每页都有文本层（含封面页/图页仍可读取），无文本层的扫描版 PDF 会渲染页面交给视觉模型识别，未配置或识别失败时回退 tesseract.js 本地 OCR（中英文，语言包首次使用时下载并缓存到上传目录同级的 `ocr/`）提取文字再整理；DOCX 在 word-extractor 失败时回退解析 `word/document.xml`；TXT/MD 自动识别 UTF-16/GB18030 编码；未配置模型时按 Q/A 标记、Markdown 标题、编号分块与标签行做本地提取，模型整理失败或无 Key 时自动回退 |
| 项目信息库 | `/projects` | `components/projects/project-view.tsx`、`src/lib/project.ts`、`src/lib/project-upload.ts`、`src/lib/project-attachments.ts`、`src/lib/project-attachment-storage.ts`、`src/lib/ai/project-import.ts`、`/api/projects*` | 记录项目名称、所属公司（可绑定公司）、角色（负责/参与/主导）、起止时间、技术栈（逗号/顿号分隔并作为筛选项）、描述、亮点、量化数据、关键词、链接、原始文档；支持搜索与展开；支持上传本地文件（PDF/DOC/DOCX/TXT/MD/JSON）自动整理为草稿，未配置模型时按 `公司：`、`时间：`、`技术：` 等标签行做本地提取；支持项目附件（PDF/Word/Excel/PPT/TXT/MD/JSON/CSV/图片/ZIP，单个 ≤20 MB，最多 20 个）：草稿阶段暂存待上传附件、随项目保存上传，展开后可预览（图片/PDF/文本）、下载与删除，上传解析的源文件也会作为附件保留；**项目档案提炼**：展开项目点「提炼项目档案」调用 `POST /api/projects/[id]/document`，将原始资料整理为可复用的项目档案 Markdown（项目概览、核心内容提炼、职责与工作内容、亮点与难点、量化成果、简历项目表述、面试讲述稿、可能的面试追问），已配置模型时由模型归纳，无 Key 或失败时回退本地规则（`project-document.ts`）并保存到 `Project.document`；档案以阅读卡片展示，支持复制、下载 Markdown / Word（`project-document-export.ts`，Word 动态加载 `docx`）、手动编辑并保存（`PATCH /api/projects/[id]/document`）；**与题库联动**：提炼时会同时生成项目面试题草稿，也可单独点「生成面试题」（`POST /api/projects/[id]/questions`），草稿列表可勾选后批量导入题库并写入 `projectId`，展开区展示已关联的题目及参考答案，可跳转题库；**与简历联动**：「写入简历」面板列出简历版本，可把项目（优先使用档案中的「简历项目表述」要点，否则回退本地提炼）写入版本的同名项目（覆盖）或追加，并可直接打开该简历编辑；简历编辑器的项目分区也支持「从项目信息库导入」（同名更新、否则追加）；原始资料与附件折叠在「原始资料与附件」中 |
| 求职资料库 | `/library` | `components/library/*`、`src/lib/career-library.ts` | 按岗位档案或资料类型聚合原始 JD、定制简历、面试准备、模拟问答与复盘；支持公司分组、搜索、排序、重命名、局部编辑、删除与重生成复盘 |
| 投递岗位跟进 | `/pipeline` | `components/pipeline/pipeline-workspace.tsx`、`src/lib/pipeline.ts` | 看板与列表双视图，按公司/岗位搜索、按阶段和渠道筛选、按日期排序；卡片可绑定/解绑简历版本；展示阶段时间线；新增投递时若岗位已存在则复用；状态按阶段区分：进行中（已投递→简历通过→笔试 / 测评→面试中→Offer）与各阶段结果（简历未通过、笔试 / 测评未通过、面试未通过、归档），编辑弹窗下拉使用完整阶段文案（如「简历通过，进入面试」「简历未通过（未进入面试）」） |
| 校招信息库 | `/campus` | `components/campus/campus-workspace.tsx`、`src/lib/campus.ts`、`data/campus/current.json` | 关键词与多项条件筛选、排序、分页与招聘详情；数据只读，不自动写入个人岗位或投递；支持自定义 JSON 清单（`npm run check:campus`） |
| 社招信息库 | `/socialjobs` | `components/social-jobs/social-job-view.tsx`、`src/lib/social-job.ts`、`/api/social-jobs*` | 字段：公司、用工性质（自研/外包/甲方/外企）、甲方、岗位、JD、状态（待投递→已放弃 8 档）、投递/面试时间、薪资、联系人及信息、渠道、备注、匹配度；支持状态与性质筛选、搜索 |
| 设置 | `/settings` | `components/settings/*`、`src/lib/ai/settings.ts` | 模型服务商、Base URL、模型、API Key、温度、连接测试；语言切换；一键清空示例数据；重置并恢复示例数据 |
| 回收站 | `/trash` | `components/app/trash-view.tsx`、`src/lib/trash.ts` | 支持恢复/恢复全部/永久删除/清空；区分简历、投递记录、模拟面试、面试资料、Agent 对话及岗位资料/问答/复盘快照 |
| 应用内 Agent | 右下角助手 | `components/agent/agent-assistant.tsx`、`src/lib/agent/*`、`/api/agent/*` | 会话列表、新建与删除、审批卡片、参数配置卡片、结果跳转；详细设计见 5.5 |

此外，`.agents/skills/` 下提供四个产品类独立 Agent Skill：`resume-improvement`、`prepare-job-interview`、`mock-interview-coach`、`job-application-writer`，可供仓库外的编码智能体直接读取执行；同时提供四个本地研发流程 Skill：`local-dev-workflow`（本地开发与迁移/环境约定）、`local-test-verify`（分层验证与证据要求）、`dual-remote-push`（提交与 Gitee/GitHub 双远端推送校验）、`operation-log`（操作记录规范）。所有开发、测试、提交与推送操作按记录规范沉淀到 `docs/operations/YYYY-MM-DD-<slug>.md`，确保操作有记录、可追溯（规范见 `docs/operations/README.md`）。

## 8. API 路由一览

所有业务接口位于 `src/app/api/`，均为 Next.js Route Handler；写接口使用 Zod 校验并以 JSON 返回，错误信息为可读中文（部分 AI/面试路由区分中英文）。

| 路由 | 方法 | 用途 |
| --- | --- | --- |
| `/api/agent/chat` | `POST` | Agent 对话（SSE 流式），含审批与线程持久化 |
| `/api/agent/threads` | `GET` `POST` | 会话列表 / 新建会话 |
| `/api/agent/threads/[id]` | `GET` `DELETE` | 读取会话消息 / 删除会话（移入回收站） |
| `/api/ai/application-message` | `GET` `POST` | 预热 / 生成求职信或平台招呼语 |
| `/api/ai/resume-analyze` | `GET` `POST` | 预热 / AI 简历诊断 |
| `/api/ai/resume-import` | `POST` | 上传简历文件解析为结构化内容（扫描版走视觉模型） |
| `/api/ai/resume-optimize` | `GET` `POST` | 预热 / 按所选问题优化简历 |
| `/api/ai/resume-tailor` | `GET` `POST` | 预热 / 按 JD 定制简历 |
| `/api/applications` | `POST` | 新增投递（关联或创建岗位） |
| `/api/applications/[id]` | `PATCH` `DELETE` | 更新状态/轮次/日期/备注/绑定简历版本 / 移入回收站 |
| `/api/jobs` | `GET` `POST` | 预热或列表 / 新增岗位 |
| `/api/jobs/[id]` | `PATCH` `DELETE` | 更新岗位与所属投递 / 删除岗位（需 `confirmed: true`） |
| `/api/jobs/[id]/analysis` | `PATCH` `DELETE` | 更新岗位 JD / 清空岗位分析（移入快照） |
| `/api/interviews` | `GET` `POST` `DELETE` | 预热 / 创建模拟面试 / 清理面试记录 |
| `/api/interviews/[id]` | `GET` `PATCH` `DELETE` | 读取 / 保存进度或整体编辑 / 删除整场或单删问答、复盘 |
| `/api/interviews/[id]/report` | `POST` | 结束面试并生成（或重新生成）AI 复盘报告 |
| `/api/interviews/preparation` | `GET` `POST` `DELETE` | 预热 / 生成面试准备资料 / 清空准备资料 |
| `/api/interviews/preparation/[id]` | `GET` `PATCH` `DELETE` | 读取 / 编辑 / 删除准备资料 |
| `/api/resume` | `POST` | 保存简历版本内容（`versionId` + `content`） |
| `/api/resume-versions` | `POST` `DELETE` | 创建版本（可带优化元数据） / 删除全部优化版本（`?scope=optimized`） |
| `/api/resume-versions/[id]` | `PATCH` `DELETE` | 更新版本名称等 / 移入回收站 |
| `/api/question-bank` | `GET` `POST` | 预热 / 新建题目（单条或 `{items:[...]}` 批量，可带 `projectId` 关联项目，项目不存在时返回 400） |
| `/api/question-bank/list` | `GET` | 题库列表（按更新时间倒序） |
| `/api/question-bank/import` | `POST` | 上传题库文件（FormData `file`，≤10 MB）识别为多道题目：JSON 数组/`{items:[...]}`/单对象直接读取；TXT/MD 按 BOM/GB18030 解码；PDF 提取全部可读文本（不要求每页有文本层），无文本层时渲染页面图像：已配置视觉模型则先由模型识别并校验图片确实被模型读取，未配置或失败时回退 tesseract.js 本地 OCR（chi_sim + eng）识别文字后再整理；Word 读取失败时回退解压 DOCX 读取正文；文本由模型拆分问答，失败或无 Key 时回退本地规则解析（Q/A 标记、Markdown 标题、编号分块、分类/标签/来源行） |
| `/api/question-bank/[id]` | `PATCH` `DELETE` | 更新题目、收藏或调整关联项目 `projectId`（校验项目存在） / 删除（硬删除） |
| `/api/projects`、`/api/projects/list` | `GET` `POST`、`GET` | 预热 / 新建项目；项目列表 |
| `/api/projects/import` | `POST` | 上传项目资料文件（FormData `file`，≤10 MB）解析为项目草稿：JSON 直接按 Schema 读取，文本/PDF/Word 提取正文后由模型归纳，失败或无 Key 时回退本地规则提取 |
| `/api/projects/[id]` | `PATCH` `DELETE` | 更新 / 删除（硬删除，同时清理附件记录与磁盘文件） |
| `/api/projects/[id]/document` | `POST` `PATCH` | 提炼项目档案（AI 归纳，失败或无 Key 回退本地规则）并保存到项目，同时返回面试题草稿、提炼结果与来源 / 保存用户手动编辑后的档案 Markdown |
| `/api/projects/[id]/questions` | `POST` | 基于项目资料生成项目面试题草稿（可选 `{limit}`，不直接入库） |
| `/api/projects/[id]/attachments` | `POST` | 上传项目附件（FormData `file`，≤20 MB，每项目最多 20 个），保存到上传目录并写入记录 |
| `/api/projects/[id]/attachments/[attachmentId]` | `GET` `DELETE` | 下载附件（`?inline=1` 且为可预览类型时内联展示）/ 删除附件记录与文件 |
| `/api/social-jobs`、`/api/social-jobs/list` | `GET` `POST`、`GET` | 预热 / 新建社招记录；社招列表 |
| `/api/social-jobs/[id]` | `PATCH` `DELETE` | 更新 / 删除（硬删除） |
| `/api/campus` | `GET` | 校招数据检索（筛选、排序、分页、单条详情） |
| `/api/settings/ai` | `GET` `PATCH` | 读取脱敏 AI 设置 / 保存设置 |
| `/api/settings/ai/test` | `POST` | 保存并测试 AI 连接，记录测试结果 |
| `/api/settings/sample-data` | `DELETE` | 一键清空示例数据（保留用户数据） |
| `/api/settings/reset-data` | `POST` | 重置并恢复示例数据 |
| `/api/trash` | `GET` `POST` | 回收站列表 / 执行 `restore`、`restoreAll`、`delete`、`empty` |
| `/api/desktop/update` | `GET` | 桌面端检查 GitHub Releases 新版本（仅在桌面会话下生效） |
| `/api/github/repo` | `GET` | 读取 GitHub 仓库信息（项目库填写链接辅助，5 分钟缓存） |

约定：返回 `204` 的 `GET` 路由为预热占位；`parseJsonRequest`（`src/lib/api-request.ts`）统一 JSON 解析与日期字段校验；`/api/trash`、`/api/jobs/[id]` 等破坏性操作要求 `confirmed: true`。

## 9. AI 能力与模型配置

### 9.1 服务商与模型

- 分组：国内模型、国际模型、聚合网关、本地模型、自定义。
- 内置服务商：DeepSeek、MiniMax、通义千问 / 阿里云百炼、Moonshot / Kimi、智谱 GLM、火山方舟 / 豆包、硅基流动、OpenAI、Anthropic Claude（经 OpenRouter）、Google Gemini（经 OpenRouter）、Mistral、xAI Grok、Groq、OpenRouter、One API / New API、Ollama / LM Studio / vLLM、自定义 OpenAI-compatible。
- 部分服务商支持编辑 Base URL；本地模型可省略 API Key；历史模型名通过 `AI_MODEL_RENAMES` 自动映射到新名称。
- 默认配置：`deepseek` / `deepseek-flash`；`Settings` 初始值以 `.env` 中的 `OPENAI_BASE_URL`、`OPENAI_MODEL` 作为首次默认。

### 9.2 配置流程与约束

1. 用户进入设置页选择服务商、填写 Base URL、模型与 API Key，保存后记录状态为 `untested`。
2. 点击测试连接：`POST /api/settings/ai/test` 可携带新设置先保存再测试，结果写入 `aiLastTestedAt` 与 `aiLastTestStatus`。
3. API Key 仅以 AES-256-GCM 密文入库；接口只返回 `hasApiKey` 与首尾四位预览；支持显式 `clearApiKey`。
4. `getEffectiveAiRuntimeSettings()` 是所有 AI 入口的统一配置来源；未完成配置（缺 Key、禁用或测试失败后的状态由前端就绪判断处理）时，前端提示前往设置，Agent 接口返回 503。

### 9.3 隐私与边界

- 仅将完成任务所需的简历、JD、对话片段发送给所选模型服务；本地保存不等于完全离线。
- Agent 工具读取简历时过滤邮箱、电话等联系方式；写入类操作必须经过用户审批。
- AI 不会覆盖已有简历正文，也不执行删除或访问外部招聘网站。

## 10. 国际化与 UI 约定

- 支持 `zh-CN`（默认）与 `en`，通过 Cookie `NEXT_LOCALE` 持久化，配置位于 `src/i18n/config.ts` 与 `src/i18n/request.ts`（next-intl 插件在 `next.config.ts` 中接入）。
- 文案文件 `messages/zh-CN.json` 与 `messages/en.json` 顶层命名空间：`app`、`resumeSourcePicker`、`jdPreparation`、`match`、`interview`、`pipeline`、`resumeWorkbench`、`optimizationResult`、`settings`、`editor`、`firstUseTour`、`careerLibrary`、`agent`、`themeEditor`、`trash`、`qbank`。
- **新增文案需同时更新中英文两份文件**。当前 `docs` 中记录的 `qbank`、`projects`、`socialjobs` 文案均已在 `app.nav`、`app.pages`、`qbank` 等位置提供。
- UI 基元集中在 `src/components/ui/`（shadcn 配置见 `components.json`），共享组件在 `src/components/shared/`，流式 Markdown 消息渲染在 `src/components/ai-elements/` 与 `streamdown`。

## 11. 环境变量

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `DATABASE_URL` | 是 | SQLite 连接串，如 `file:./dev.db`（Docker 为 `file:/data/dev.db`） |
| `ZHITU_UPLOAD_DIR` | 否 | 项目附件存储目录；默认在 SQLite 数据库同级 `uploads/`（Docker 为 `/data/uploads`，源码运行为 `prisma/uploads`，桌面端为数据目录） |
| `ZHITU_SETTINGS_SECRET` | 是 | 本地加密密钥（用于加密 API Key），请使用足够长的随机字符串；更换后旧 Key 需重新填写 |
| `OPENAI_BASE_URL`、`OPENAI_MODEL` | 否 | 仅首次初始化默认值；真实 Key 在应用内设置页配置 |
| `PORT` | 否 | Web 服务端口（Docker 默认 3000；桌面内嵌后端使用 43187） |
| `ZHITU_DESKTOP_BUILD` | 否 | 设为 `1` 时启用 Next.js `standalone` 输出与资源裁剪，供桌面打包 |
| `ZHITU_DESKTOP_SESSION`、`ZHITU_DESKTOP_VERSION`、`ZHITU_DESKTOP_DATA_DIR` | 否 | 桌面 sidecar 运行时注入：会话令牌、当前版本、数据目录 |

`proxy.ts` 行为：未设置 `ZHITU_DESKTOP_SESSION` 时（浏览器/Docker），仅拦截跨站非 GET 的 `/api/*` 请求；设置后（桌面版），只允许 `127.0.0.1:${PORT}` 同源访问，通过一次性令牌换取 `HttpOnly`、`SameSite=Strict` 会话 Cookie，并附加 `Referrer-Policy: no-referrer`、`X-Frame-Options: DENY`。

## 12. 开发指南

### 12.1 环境准备

- Node.js 20.9 及以上、npm（Docker 与桌面打包使用 Node 22）
- 推荐 Chrome/Edge 以获得完整语音识别体验（`src/hooks/use-speech-recognition.ts`）

```bash
npm ci                                   # 安装依赖，postinstall 执行 prisma generate
cp .env.example .env.local               # Windows: Copy-Item .env.example .env.local
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # 写入 ZHITU_SETTINGS_SECRET
npm run dev                              # predev 自动迁移并初始化示例数据，访问 http://localhost:3000
```

### 12.2 常用脚本

| 脚本 | 说明 |
| --- | --- |
| `npm run dev` | 启动开发服务器（webpack）；`predev` 执行 `scripts/migrate.mjs` |
| `npm run build` / `npm start` | 生产构建 / 启动（`prestart` 执行迁移） |
| `npm test` | Vitest 运行全部单元测试 |
| `npm run lint` | ESLint（`eslint.config.mjs`） |
| `npm run check:campus -- <file>` | 校验校招 JSON 清单（不传路径则检查 `data/campus/current.json`） |
| `npm run desktop:prepare` | 构建桌面后端资源并 staging 到 `src-tauri/backend` |
| `npm run desktop:dev` / `desktop:build` | Tauri 开发运行 / 打包安装包 |
| `npm run desktop:check` | Node 内置测试运行桌面运行时检查（`scripts/desktop-runtime.check.mjs`） |
| `npm run desktop:smoke` | 对打包后端执行端到端烟测（隔离数据目录、本地假 Provider、验证导出与加密） |

### 12.3 修改数据库结构

1. 修改 `prisma/schema.prisma`。
2. 新增迁移目录 `prisma/migrations/<timestamp>_<name>/migration.sql`（不要修改已发布的迁移文件）。
3. 本地运行 `npx prisma migrate dev` 或直接 `npm run dev`（`migrate.mjs` 会执行 `migrate deploy`）并重新生成客户端。
4. 同步更新 `src/lib/repository.ts` 的类型映射、序列化函数与测试；涉及软删除的表需确认 `db.ts` 的 `trashModels` 是否需要加入。
5. 桌面端升级会在迁移前自动备份；请在提交前用 `npm run test` 验证。

### 12.4 测试与代码约定

- 测试与被测模块同目录（`*.test.ts(x)`），共 92 个测试文件，覆盖数据访问、回收站、资料库、管线、校招数据、AI 任务校验、Agent 工具与上下文、简历适配/导出/解析、项目文件导入、项目档案提炼/出题/联动与导出、导航与首次引导、组件渲染等。
- 新增业务接口应保持：Zod 入参校验、可读错误文案、明确的 HTTP 状态码（400 参数、404 不存在、409 冲突、422 上下文超限、503 未配置 AI）。
- 客户端请求优先复用 `src/lib/api-request.ts` 的约定，涉及删除等破坏性操作需二次确认。

## 13. 构建、部署与发布

### 13.1 Docker

- 多阶段构建（`Dockerfile`）：构建阶段安装依赖并 `next build`，运行阶段复制 `node_modules`、`.next`、`public`、Prisma schema/迁移、`scripts/migrate.mjs` 与校招数据快照；启动命令 `npm run start -- -H 0.0.0.0`（先跑迁移）。
- `docker-compose.yml`：本地构建镜像 `zhitu-careerkit:local`，绑定 `127.0.0.1:3000`，数据卷 `zhitu-data:/data`。
- `.github/workflows/docker-image.yml` 负责构建并发布 GHCR 镜像 `ghcr.io/chozzc/zhitu-careerkit`。

### 13.2 桌面端（Tauri 2）

- 流程：`npm run desktop:prepare` 以 `ZHITU_DESKTOP_BUILD=1` 执行 Next 构建，将 `.next/standalone`、静态资源、public（排除 README 媒体）、Prisma 引擎与 `data/campus` 复制到 `src-tauri/backend`，并下载对应平台的 Node 可执行文件；`tauri build` 生成安装包（Windows NSIS `currentUser`、macOS dmg、Linux deb/AppImage，平台配置见 `tauri.linux.conf.json`、`tauri.macos.conf.json`、`tauri.windows.conf.json`）。
- Rust 主进程（`src-tauri/src/main.rs`）：启动并守护后端 sidecar（Windows 使用 Job Object 在关闭时结束子进程，Unix 使用进程组）、窗口标题与图标、外部链接交由系统浏览器打开、加载页与启动错误展示。
- 运行时（`scripts/desktop-runtime.mjs` 与主进程配合）：
  - 数据目录保存 `careerkit.db` 与 `settings.key`（缺失 `settings.key` 但存在数据库时拒绝启动，避免误解密失败）；
  - 迁移前执行 `VACUUM INTO` 备份至 `backups/before-upgrade-*`；
  - 配置 Prisma 引擎路径，校验平台与目标一致；
  - 通过 `ZHITU_DESKTOP_SESSION` 一次性令牌打开窗口，配合 `proxy.ts` 限制访问来源。
- 更新：`/api/desktop/update` 查询 GitHub Releases 最新正式版并比对平台安装包名称，仅在有更新且处于桌面会话时返回下载信息。
- 检查与烟测：`desktop-check.yml` 运行 `npm run desktop:check`；`npm run desktop:smoke` 对打包后端做端到端验证（不访问真实模型服务）。

### 13.3 校招自定义数据

`data/campus/current.json` 为受版本控制的快照；自定义清单放在本地，需通过 `npm run check:campus -- <path>` 校验（UTF-8 无 BOM、≤50 MiB、≤50,000 条，`id` 唯一，日期字段为 `YYYY-MM-DD` 或 `null`，链接为 `http(s)://` 或 `null`）。Docker 场景通过只读挂载将目录映射到 `/app/data/campus`，替换时先写入临时文件再原子重命名。详细步骤见 README「怎么使用自己的校招数据」。

## 14. 安全与隐私

- **本地优先**：默认单用户单机部署，SQLite 文件是唯一业务数据源；不内置云端账号与同步。
- **密钥保护**：API Key 加密存储（AES-256-GCM），接口不回传明文；`ZHITU_SETTINGS_SECRET` 丢失或更换会导致既有 Key 不可用。
- **请求边界**：`proxy.ts` 拦截跨站写请求；桌面会话模式下强制同源、Cookie 鉴权与防嵌套响应头。
- **操作确认**：Agent 写操作、删除岗位、永久删除/清空回收站、清空示例数据、重置数据均需显式确认。
- **数据可恢复**：五类业务表软删除进入回收站，清空示例数据时对被清理的岗位资料、问答与复盘保存快照，可逐项或全部恢复；恢复检测冲突避免覆盖新修改。
- **模型调用边界**：只发送必要内容；Agent 读取简历时脱敏联系方式；列表检索截断长文本；不自动访问外部招聘站点。
- **不应提交的文件**：`prisma/dev.db`、`.env.local`、`data/campus/custom`、`tmp/`、`outputs/`、`src-tauri/backend`（打包产物）、`prisma/uploads/` 与 `uploads/`（项目附件文件）、`prisma/ocr/` 与 `ocr/`（OCR 语言包缓存）。

## 15. 测试体系

- 运行：`npm test`（Vitest，排除 `tmp/**`、`outputs/**`、`src-tauri/**`）；路径别名 `@` 指向 `src`。
- 覆盖重点：
  - 数据与领域：`repository.*.test.ts`、`trash.test.ts`、`career-library.test.ts`、`pipeline.test.ts`、`dashboard.test.ts`、`campus.test.ts`、`interview*.test.ts`、`resume-*.test.ts`、`application.test.ts`、`social-job` 相关逻辑等；
  - AI 与 Agent：`ai-service.test.ts`、`src/lib/ai/*.test.ts`、`src/lib/agent/*.test.ts`、`ai-route-prewarm.test.ts`；
  - 题库分类与项目附件：`question-categories.test.ts`、`question-answer.test.ts`、`project-attachments.test.ts`；
  - 项目档案与联动：`project-document.test.ts`、`project-questions.test.ts`、`project-link.test.ts`、`project-document-export.test.ts`、`src/lib/ai/project-document.test.ts`、`src/lib/ai/project-questions.test.ts`；
  - UI 与工具：`match-view.test.ts`、`resume-preview.test.tsx`、`api-request.test.ts`、`navigation.test.ts`、`first-use-tour.test.ts`、`speech-input.test.ts` 等。
- 桌面相关：`npm run desktop:check` 使用 `node --test` 校验 `scripts/desktop-runtime.check.mjs`；`desktop:smoke` 做打包后端烟测。
- 建议在提交前执行 `npm test` 与 `npm run lint`；数据库或导出逻辑变更时同步补充对应测试。

## 16. 近期变更

最新提交 `a8c3bb1`（`feat: 面试题库、项目信息库、投递简历绑定与 Agent 上下文修复`）在 v0.5.0 基础上新增：

- **面试题库**：`QuestionBankItem` 模型、迁移、`/api/question-bank*` 接口与 `/qbank` 视图（支持单条新增与上传文件后预览再批量导入、分类、收藏与搜索；未内置种子数据，由用户自行录入或上传导入）。
- **项目信息库**：`Project` 模型（含 `company` 字段，可绑定所属公司）、`/api/projects*` 接口与 `/projects` 视图。
- **项目档案提炼与项目-题库-简历联动**：`Project` 新增 `document` / `documentUpdatedAt`，`QuestionBankItem` 新增 `projectId`（迁移 `20261231005154_project_document_and_question_link`）；新增 `src/lib/project-document.ts`（清洗、大纲/技术/职责/亮点/简历表述/面试稿/追问提炼与 Markdown 渲染）、`project-questions.ts`（本地规则生成项目面试题）、`project-link.ts`（项目→简历条目/编辑器条目与合并）、`project-document-export.ts`（Markdown/Word 导出与复制）、AI 模块 `src/lib/ai/project-document.ts` 与 `project-questions.ts`（AI 归纳 + 本地回退）；新增 `POST/PATCH /api/projects/[id]/document`、`POST /api/projects/[id]/questions`，题库创建/更新支持 `projectId`；项目信息库 UI 支持提炼/重新提炼档案、展示与复制/下载/编辑保存、生成题目草稿并勾选导入题库、写入简历版本、查看关联题目；题库卡片显示项目标记并可跳转项目信息库；简历编辑器项目分区支持「从项目信息库导入」。
- **题库展示改版**：顶部统计卡 + 按领域分组的图标化分类看板（彩色分类标签与计数，取代原先左侧长列表）+ 卡片式题目列表与空状态引导，展开区改为「灰底内嵌白卡片」的阅读容器；新增 `src/lib/question-answer.ts`（答案解析，12 项单测）与 `question-answer-view.tsx`（Markdown 标题按文档内层级渲染为色条小节标题/浅底胶囊小节标题，`A → B → C` 流程图、编号步骤时间线、要点列表、表格、引用、代码块，行内 `**加粗**`/`` `代码` ``/链接，`---` 分隔线忽略）及 `question-visuals.tsx`（各组图标与配色）。
- **题库上传与扫描件 OCR**：新增 `src/lib/ocr.ts`（tesseract.js，chi_sim + eng 本地识别，语言包缓存到数据目录 `ocr/`）；PDF 取消逐页文本要求、DOCX 解析兜底、TXT/MD 编码识别；上传对话框去掉批量粘贴框，改为结构化预览后逐条编辑/移除再导入（`formatQuestionBulkText` 已删除）。
- **项目附件与题库分类**：新增 `ProjectAttachment` 模型与迁移 `20261230140000_add_project_attachments`，`/api/projects/[id]/attachments*` 上传/下载/删除接口与 `/projects` 附件管理；面试题库改为 7 组 26 个预置分类 + 自定义分类，新增 `question-categories.ts` 统一归一化与自动识别，支持编辑题目与分组侧栏筛选。
- **投递状态分阶段**：`ApplicationStatus` 由 `APPLIED / ASSESSMENT / INTERVIEW / OFFER / REJECTED / ARCHIVED` 扩展为 9 个分阶段状态（新增 `RESUME_PASSED`、`RESUME_REJECTED`、`ASSESSMENT_REJECTED`、`INTERVIEW_REJECTED`，移除通用 `REJECTED` 并由迁移 `20261231120000_application_staged_status` 将旧数据映射为 `RESUME_REJECTED`）；`pipeline.ts` 阶段时间线、阶段分布与看板调整为 5 步主流程 + 按阶段拒绝的展示，编辑投递弹窗新增 `pipeline.stageOption` 完整阶段文案（含「简历通过，进入面试」「简历未通过（未进入面试）」「笔试 / 测评未通过」「面试未通过」），同步更新控制中心、资料库、Agent 审批卡片与中英文文案。
- **投递跟进**：编辑表单支持绑定/解绑简历版本（`resumeVersionId`）。
- **Agent**：上下文预算由 12K 提升到 24K，管线检索 JD 摘要缩短（精确读取单条时才返回完整 JD），修复上下文超限报错。
- **导航精简**：校招信息库与社招信息库入口从侧边栏移除（路由与 API 保留）。
- **仓库配置**：修复 `.gitattributes`，避免二进制媒体文件被 CRLF 改写。

更早的 v0.5.0、v0.4.0、v0.3.0 更新内容见 README「版本更新」章节。

## 17. 已知限制与改进建议

**已知限制**

- 校招信息库（`/campus`）与社招信息库（`/socialjobs`）已从侧边栏隐藏，只能通过直接访问 URL 或后续恢复导航入口进入；首次引导（`first-use-tour.ts`）中仍保留校招步骤定义。
- 面试题库、项目信息库、社招信息库为硬删除，不进入回收站；Agent 工具集尚未覆盖这三类数据，也无法编辑它们。
- 应用内 Agent 无跨会话长期记忆与历史摘要，长对话早期条件会随预算裁剪；上下文超限时需缩短输入或分批提问。
- Web/Docker 形态没有登录鉴权，定位为个人本机或内网使用；对外暴露需自行加反向代理鉴权。
- 简历与面试资料导出效果依赖本机字体与浏览器打印环境；扫描版简历导入依赖支持视觉输入的模型；扫描版题库 PDF 默认用本地 OCR（首次需联网下载语言包，版式复杂时准确率有限，配置视觉模型可提高效果）。
- 在线预览与本地/Docker/桌面之间的数据互不同步。
- 项目附件保存在本地 `uploads/` 目录，不会随数据库一起迁移；跨机器/容器迁移需一并复制该目录（或设置 `ZHITU_UPLOAD_DIR`）。

**可考虑的后续方向**

- 将题库、项目库、社招记录接入 Agent 查询/写入工具，并纳入回收站软删除体系。
- 恢复校招/社招的导航入口（可放入资料库或顶栏菜单），同步更新首次引导。
- 为社招与投递跟进建立统一数据视图或迁移路径，减少两套状态模型的重叠。
- 提供数据导出/导入（备份包）能力，便于桌面与 Web 间迁移。
- 增加面试题库的查重与上传后逐条勾选/编辑的导入预览。

## 18. 关键文件索引

| 关注点 | 文件 |
| --- | --- |
| 应用壳与状态 | `src/components/app/careerkit-app.tsx`、`src/components/app/navigation.tsx`、`src/lib/navigation.ts` |
| 首屏数据与核心 CRUD | `src/lib/repository.ts`、`src/lib/db.ts`、`src/components/app/types.ts` |
| 数据模型与迁移 | `prisma/schema.prisma`、`prisma/migrations/*`、`scripts/migrate.mjs` |
| 回收站 | `src/lib/trash.ts`、`src/app/api/trash/route.ts`、`src/components/app/trash-view.tsx` |
| 简历 | `src/lib/resume-*.ts`、`src/components/resume/*`、`src/components/editor/*`、`src/components/preview/*`、`src/stores/resume-store.ts` |
| JD 匹配 | `src/components/match/*`、`src/lib/ai-service.ts`、`src/lib/job-analysis.ts` |
| 面试 | `src/lib/interview*.ts`、`src/components/interview/*`、`src/lib/ai/interview-*.ts` |
| 面试题库 | `src/components/qbank/question-bank-view.tsx`、`src/lib/question-categories.ts`、`src/lib/question-upload.ts`、`src/lib/ai/question-import.ts`、`src/lib/ocr.ts`、`src/app/api/question-bank/**`、`prisma/schema.prisma` 中的 `QuestionBankItem` |
| 项目信息库 | `src/components/projects/project-view.tsx`、`src/lib/project.ts`、`src/lib/project-upload.ts`、`src/lib/project-attachments.ts`、`src/lib/project-attachment-storage.ts`、`src/lib/project-document.ts`、`src/lib/project-questions.ts`、`src/lib/project-link.ts`、`src/lib/project-document-export.ts`、`src/lib/ai/project-import.ts`、`src/lib/ai/project-document.ts`、`src/lib/ai/project-questions.ts`、`src/app/api/projects/**`、`prisma/schema.prisma` 中的 `Project` / `ProjectAttachment` |
| 社招信息库 | `src/components/social-jobs/social-job-view.tsx`、`src/lib/social-job.ts`、`src/app/api/social-jobs/**` |
| 资料库 | `src/lib/career-library.ts`、`src/components/library/*`、`src/app/library/[[...detail]]/page.tsx` |
| 投递跟进 | `src/components/pipeline/*`、`src/app/api/applications/**`、`src/app/api/jobs/**` |
| 校招 | `src/lib/campus.ts`、`src/lib/campus-store.ts`、`data/campus/current.json`、`scripts/check-campus.mjs` |
| AI 配置 | `src/lib/ai/provider-registry.ts`、`src/lib/ai/settings.ts`、`src/lib/ai/secrets.ts`、`src/components/settings/*` |
| Agent | `src/lib/agent/*`、`src/app/api/agent/**`、`src/components/agent/agent-assistant.tsx` |
| 桌面端 | `src-tauri/tauri.conf.json`、`src-tauri/src/main.rs`、`scripts/desktop-*.mjs` |
| 部署 | `Dockerfile`、`docker-compose.yml`、`.github/workflows/*`、`src/proxy.ts` |
| 国际化 | `src/i18n/*`、`messages/zh-CN.json`、`messages/en.json` |
| 测试 | `vitest.config.ts`、`src/**/*.test.ts(x)`、`scripts/desktop-runtime.check.mjs` |
