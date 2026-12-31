# 2026-12-31 · 建立本地开发、测试与双远端推送技能及操作记录规范

- 时间：2026-12-31（Asia/Shanghai）
- 用户目标：本地开发、测试、远程推送形成相关 skills；凡是操作有记录、可追溯；可参考 superpowers。
- 关联技能：`local-dev-workflow`、`local-test-verify`、`dual-remote-push`、`operation-log`（本次新建）
- 仓库 / 分支：`G:\job-workbench` / `main`
- 起始 HEAD：`bd00b158375bdbbea78a69ae113b4ff45dbe2cb4`
- 工作区初始状态：存在任务开始前已有的多项未提交改动（项目档案/题库/投递状态分阶段等既有工作，未提交）；本次未改动这些文件。

## 变更范围

- 新增：
  - `.agents/skills/operation-log/SKILL.md`
  - `.agents/skills/operation-log/agents/openai.yaml`
  - `.agents/skills/local-dev-workflow/SKILL.md`
  - `.agents/skills/local-dev-workflow/agents/openai.yaml`
  - `.agents/skills/local-dev-workflow/references/project-commands.md`
  - `.agents/skills/local-test-verify/SKILL.md`
  - `.agents/skills/local-test-verify/agents/openai.yaml`
  - `.agents/skills/local-test-verify/references/verification-matrix.md`
  - `.agents/skills/dual-remote-push/SKILL.md`
  - `.agents/skills/dual-remote-push/agents/openai.yaml`
  - `.agents/skills/dual-remote-push/references/git-remotes.md`
  - `docs/operations/README.md`
  - `docs/operations/2026-12-31-dev-workflow-skills.md`（本文件）
- 修改：
  - `docs/PROJECT.md`（补充研发流程 Skill 与操作记录规范说明）
- 删除：无
- 未触碰：任务开始前工作区中已有的其它修改与未跟踪文件。

## 操作与命令记录

| 序号 | 操作 | 命令 / 工具 | 结果与证据 |
| --- | --- | --- | --- |
| 1 | 参考 superpowers 工作流与技能写法 | WebFetch `https://github.com/obra/superpowers`、`skills/writing-skills/SKILL.md`、`skills/verification-before-completion/SKILL.md`、`skills/finishing-a-development-branch/SKILL.md` | 获取方法论：设计→计划→TDD→验证证据→分支收尾；技能使用可触发 description、铁律、流程、红线表 |
| 2 | 查看现有技能格式 | `Get-ChildItem -Recurse -File .agents/skills`、读取 `.agents/skills/resume-improvement/SKILL.md` 与 `agents/openai.yaml` | 确认仓库现有技能采用 `SKILL.md` + `references/` + `agents/openai.yaml` 结构 |
| 3 | 核对仓库状态与远端拓扑 | `git remote -v`、`git config --get-regexp "remote\..*\.(url\|pushurl)\|http\..*\.proxy"`、`git log --oneline -12`、`git branch --show-current`、`git status -sb` | `origin` 有 Gitee + GitHub 两个 push URL；`github` 独立远端；GitHub 代理 `http://127.0.0.1:9674`；当前分支 `main`，起始 HEAD `bd00b15` |
| 4 | 核对本地开发约定 | 读取 `package.json`、`docs/PROJECT.md` 开发指南、`.env.example`、`.env.local` 键名、`src/lib/ai/secrets.ts` | 确认 `ZHITU_SETTINGS_SECRET` 与旧名 `LUJIE_SETTINGS_SECRET` 兼容；`predev` 执行 `node scripts/migrate.mjs`；端口 3000 / 桌面 43187 |
| 5 | 创建技能与操作记录规范文件 | Write 工具写入 12 个技能/规范文件 + 本记录 | 见“变更范围” |
| 6 | 更新项目文档 | SearchReplace `docs/PROJECT.md` 第 7 节后说明 | 增补 4 个研发流程 Skill 与 `docs/operations/` 记录规范 |
| 7 | 校验技能结构 | `node -e ...` 检查各技能 frontmatter `name` 与目录一致、description 非空、`references/` 相对链接存在、`agents/openai.yaml` 存在 | 输出 `operation-log ok`、`local-dev-workflow ok`、`local-test-verify ok`、`dual-remote-push ok`、`ALL SKILLS OK`，退出码 0 |
| 8 | 核对工作区新增范围 | `git status --short -- .agents docs/operations docs/PROJECT.md` | 仅 `docs/PROJECT.md` 修改、4 个技能目录与 `docs/operations/` 新增 |

## 验证结果

- 针对性单测：未执行（本次仅新增 Markdown/YAML 技能与文档，无 TS/JS 代码变更）。
- 类型检查：未执行（无代码/类型定义变更）。
- Lint：未执行（无代码变更）。
- 结构校验：`node -e ...` 检查四个技能 frontmatter、引用链接与 `agents/openai.yaml` → 退出码 0，输出 `ALL SKILLS OK`。
- 运行时冒烟：未执行（未改动运行时功能；本任务期间未启动或停止 dev server）。

## 版本与推送

- 提交：`3336fd62011923a29dec191f33a32c027341b61a` `docs: 沉淀本地开发、测试验证与双远端推送技能及操作记录`（14 files changed，905 insertions；包含本记录、`2026-12-31-dual-push-and-deploy.md` 初稿与 4 个技能目录）
- 推送：`git push origin main` 退出码 0，输出 `bd00b15..3336fd6  main -> main`，同时推往 Gitee 与 GitHub 两个 push URL
- 双远端校验：`git ls-remote origin refs/heads/main` 与 `git ls-remote github refs/heads/main` 均为 `3336fd62011923a29dec191f33a32c027341b61a`，与本地 HEAD 一致
- 说明：本次提交在后续“双推至代码仓库并线上部署”任务中推送；同次推送前还提交了功能改动 `c149c3d82623698533b5727e02771032d1d84d39`。

## 遗留问题与后续

- 后续每次任务按 `operation-log` 在 `docs/operations/` 新建/更新记录；本地修改按 `local-dev-workflow` 与 `local-test-verify` 执行。
- 在 `c149c3d` 提交前修复了 `src/app/api/agent/chat/route.test.ts` 的旧上下文预算夹具（`repeat(5_000)` → `repeat(10_000)`），并同步更新本任务新建的 `local-test-verify` 技能与 `references/verification-matrix.md`，将已知基线改为“无既有失败”；该改动含在 `c149c3d` 中。
