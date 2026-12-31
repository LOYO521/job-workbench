# 2026-12-31 · 提交全部本地改动、双推至 Gitee/GitHub 并更新线上部署

- 时间：2026-12-31（Asia/Shanghai）
- 用户目标：双推至代码仓库并线上部署。
- 关联技能：`operation-log`、`local-test-verify`、`dual-remote-push`
- 仓库 / 分支：`G:\job-workbench` / `main`
- 起始 HEAD：`bd00b158375bdbbea78a69ae113b4ff45dbe2cb4`
- 工作区初始状态：存在前序任务遗留的未提交改动（项目档案/题库/OCR/投递状态分阶段）与新增研发流程技能、操作记录；本次全部纳入提交与推送。

## 变更范围

- 修改：前序任务遗留的 tracked 改动（`docs/PROJECT.md`、`messages/*.json`、`prisma/schema.prisma`、`src/**`、`package*.json`、`next.config.ts`、`.gitignore`、`scripts/desktop-build.mjs` 等）
- 新增：
  - `prisma/migrations/20261231005154_project_document_and_question_link/`
  - `prisma/migrations/20261231120000_application_staged_status/`
  - `prisma/migrations/migration_lock.toml`
  - `src/lib/ocr.ts`、项目档案/题库联动相关模块与测试
  - `.agents/skills/{operation-log,local-dev-workflow,local-test-verify,dual-remote-push}/`
  - `docs/operations/`（含本记录）
- 删除：无（`src/lib/question-upload.ts` 中已删除的 `formatQuestionBulkText` 见 diff）
- 未触碰：无额外未提交改动；不提交 `.env.local`、`prisma/dev.db`、`prisma/uploads/`、`prisma/ocr/`、`.next/`

## 操作与命令记录

| 序号 | 操作 | 命令 / 工具 | 结果与证据 |
| --- | --- | --- | --- |
| 1 | 核对工作区与远端 | `git status --short`、`git branch --show-current`、`git log --oneline -5`、`git remote -v`、`git config --get-regexp ...` | 分支 `main`，HEAD `bd00b15`，`origin` 双 push URL（Gitee + GitHub），`github` 独立远端，GitHub 代理 `127.0.0.1:9674` 可用 |
| 2 | 确认线上入口 | `Invoke-WebRequest https://job.wuluyang.top` | 返回 307（重定向 `/dashboard`），线上可达 |
| 3 | 检查本地服务与端口 | `Get-NetTCPConnection -LocalPort 3000` | 3000 端口由 node PID 23296 监听；已停止该进程以免构建冲突 |
| 4 | 类型检查 | `npx tsc --noEmit` | 退出码 0，无报错 |
| 5 | Lint | `npx eslint .` | 退出码 0，0 errors，2 个既有 warning（`src/lib/ai/client.test.ts` 未使用参数） |
| 6 | 全量测试（首次） | `npx vitest run --reporter=dot` | 92 个文件，501 passed / 1 failed：既有失败 `src/app/api/agent/chat/route.test.ts`（24K 预算下旧夹具长度不足）；将夹具 `repeat(5_000)` 调整为 `repeat(10_000)` 后单文件 18/18 通过 |
| 7 | 全量测试（修复夹具后） | `npx vitest run --reporter=dot` | 退出码 0，92 个测试文件全部通过，502 passed / 0 failed |
| 8 | 生产构建 | `npm run build` | 退出码 0，Next.js 16.4.5 构建成功，包含 `/api/projects/[id]/document`、`/api/projects/[id]/questions` 等新路由 |
| 9 | 本地生产运行时冒烟 | `npm run start` + Node fetch | `/` 307 → `/dashboard`，`/projects` 200，`/qbank` 200，`/api/projects/list` 200，`/api/question-bank/list` 200；冒烟后已停止本地服务 |

## 验证结果

- 针对性单测：`npx vitest run src/app/api/agent/chat/route.test.ts --reporter=dot` → 退出码 0，18 passed
- 类型检查：`npx tsc --noEmit` → 退出码 0
- Lint：`npx eslint .` → 退出码 0，0 errors / 2 warnings（既有 `src/lib/ai/client.test.ts`）
- 全量测试：`npx vitest run --reporter=dot` → 退出码 0，92 个测试文件，502 passed / 0 failed（修复了旧上下文预算夹具）
- 构建：`npm run build` → 退出码 0
- 运行时冒烟：`npm run start` 后 `/` 307→`/dashboard`，`/projects` 与 `/qbank` 200，`/api/projects/list` 与 `/api/question-bank/list` 200；已停止本地服务

## 版本与推送

- 提交：`c149c3d82623698533b5727e02771032d1d84d39` `feat: 完善项目档案与题库 OCR、细分投递状态并修复上下文测试`（62 files changed，5234 insertions，548 deletions）
- 推送：待执行
- 双远端校验：待执行

## 线上部署

- 待执行

## 遗留问题与后续

- 待补充
