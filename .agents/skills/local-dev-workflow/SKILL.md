---
name: local-dev-workflow
description: 用于在本地开发 job-workbench（改动代码、配置、文档或数据库，启动/重启本地环境，处理 Prisma 迁移与临时产物）时；要求先读现状、保留无关改动、小步实施、清理临时产物并写入操作记录。
---

# 本地开发流程

## 核心原则

**在自己的本地仓库 `G:\job-workbench` 工作；先看现状再动手，每一步都可回滚、可追溯。**

与 `operation-log`、`local-test-verify` 配合使用；只有本地验证有证据后，才进入 `dual-remote-push`。

## 铁律

```
不改无关改动 · 不留临时产物 · 不做未验证的收尾
```

- 不 `git reset --hard`、`git checkout --`、`git clean`、`git stash` 丢弃或收起用户/其他任务的未提交改动。
- 不把 `.env.local`、`prisma/dev.db`、`uploads/`、`.next/`、日志等运行产物提交到仓库。
- 不修改任务范围外的文件；临时脚本、查询脚本、导出文件用完即删。
- 不在 `prisma generate` 前保留占用 Prisma 查询引擎 DLL 的进程（Windows 常见 `EPERM`）。

## 第一步：建立上下文（每次必做）

1. 读取与任务相关的 `docs/PROJECT.md` 章节和目标源码，不要凭记忆改代码。
2. 检查工作区，区分“本次任务改动”和“已有未提交改动”：

   ```powershell
   git status --short
   git diff --stat
   git log --oneline -10
   git branch --show-current
   ```

3. 按 `operation-log` 建立 `docs/operations/YYYY-MM-DD-<slug>.md`，记下目标、起始 HEAD、已有改动范围和计划。
4. 若任务涉及数据库、接口或跨模块枚举，先用 Grep/Read 找出全部引用点，再开始修改。

## 第二步：准备本地环境

- Node.js 20.9 及以上、npm；依赖用 `npm ci`（`postinstall` 会执行 `prisma generate`）。
- `.env.local` 已在 `.gitignore` 中，本地至少包含：
  - `DATABASE_URL="file:./dev.db"`
  - `ZHITU_SETTINGS_SECRET`（兼容旧名 `LUJIE_SETTINGS_SECRET`；用于加密 AI Key）
  - 可选 `OPENAI_BASE_URL`、`OPENAI_MODEL`
- 读取 `.env.local` 时只看变量名或非敏感配置，不在回复和记录中输出密钥。
- `npm run dev`：`predev` 自动执行 `scripts/migrate.mjs`，默认端口 `3000`；桌面内嵌后端独立使用 `43187` 和数据目录，Web dev 与桌面数据隔离。

详细命令、端口排查与 PowerShell 注意事项见 [references/project-commands.md](references/project-commands.md)。

## 第三步：实施修改

1. **逻辑修复/新行为先写测试**（能构造失败用例时）：遵循 RED → GREEN → REFACTOR，见 `local-test-verify`。
2. **保持周边风格**：沿用现有命名、注释密度、错误处理与文案结构。
3. **数据库变更**：
   - 修改 `prisma/schema.prisma`；新增 `prisma/migrations/<timestamp>_<name>/migration.sql`，不要修改已发布迁移。
   - SQLite 中 Prisma enum 列以 TEXT 存储、无 CHECK 约束；新增/替换枚举值仍需写数据迁移 SQL（如旧值 `UPDATE` 为新值）。
   - Windows 下先停止占用端口的 dev server，再执行 `npx prisma generate`，然后 `node scripts/migrate.mjs`（或通过 `npm run dev` 的 `predev` 应用迁移）。
   - 同步更新 `docs/PROJECT.md` 的模型说明、迁移记录与功能描述。
4. **接口与文案**：Zod 校验、类型、示例数据、单测、`messages/zh-CN.json` 与 `messages/en.json` 保持同步。
5. **启动/调试本地服务**：后台启动 `npm run dev`，确认输出 `Ready` 且页面/接口可访问；需要停止时只结束监听目标端口的进程，不误杀无关进程。
6. **记录**：每完成一个关键步骤，就在 `docs/operations/` 记录中追加命令和结果。

## 第四步：收尾（进入测试前）

1. 检查 `git status --short` 与 `git diff --stat`：确认只有本次预期文件，加上原本就存在的无关改动。
2. 若行为、API、Schema、迁移、命令或开发约定有变化，同步更新 `docs/PROJECT.md`。
3. 删除本次产生的临时脚本、查询文件、导出文件；确认没有新增 `.db`、日志或上传文件待提交。
4. 恢复被冒烟测试改动过的本地开发数据（例如 `dev.db` 中的记录）。
5. 更新操作记录，然后进入 `local-test-verify` 获取本轮验证证据。

## 红线

| 借口 | 现实 |
| --- | --- |
| “这条改动顺带一起改了” | 范围外改动会污染提交和追溯，先确认再改。 |
| “临时脚本很小，留着吧” | 临时产物一律清理，需要复用就做成正式脚本并测试。 |
| “先 `git add -A` 省事” | 会把无关改动、运行产物甚至密钥带入提交。 |
| “Windows 下 generate 失败就重试” | 先停占用 dev server 的进程，再 `npx prisma generate`。 |
| “之前跑过测试，应该没问题” | 收尾必须有本轮新鲜验证证据，见 `local-test-verify`。 |
| “schema 改了，代码自动就知道了” | Prisma Client 需重新生成，类型、校验、示例和测试都要同步。 |
