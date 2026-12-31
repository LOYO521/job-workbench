# 操作记录（Operation Log）

本目录用于记录本地开发、测试验证、提交与远程推送等操作，保证**凡是操作，有记录，可追溯**。相关流程已固化为 `.agents/skills/` 下的开发技能：

- `local-dev-workflow`：本地开发流程、环境与数据库变更、临时产物清理；
- `local-test-verify`：新鲜验证证据、分层测试与冒烟、既有失败区分；
- `dual-remote-push`：提交、双远端推送（Gitee + GitHub）与两端一致校验；
- `operation-log`：本目录记录的格式与写入规则。

## 记录原则

1. **开始就建记录**：每个任务开始时创建记录骨架，不事后凭记忆补写。
2. **只写事实**：命令、退出码、通过/失败数量、响应状态码、commit SHA 必须来自实际输出。
3. **证据先于结论**：没有本轮验证输出，不写“已通过/已修复/可推送”。
4. **可追溯**：记录变更文件、验证证据、commit SHA、双远端校验结果，能与 `git log` 相互印证。
5. **不写入敏感信息**：API Key、Cookie、密码、`.env.local` 的值、带签名的链接一律脱敏或不记。
6. **不覆盖历史**：一个任务一个文件，只追加/修订本任务记录。

## 文件命名

```text
docs/operations/YYYY-MM-DD-<slug>.md
```

- `<slug>` 使用小写英文、数字和连字符，例如 `application-staged-status`、`dev-workflow-skills`。
- 同一天多个任务使用不同 slug。

## 记录模板

```markdown
# 2026-12-31 · <任务标题>

- 时间：2026-12-31 15:00（Asia/Shanghai）
- 用户目标：<原文要点>
- 关联技能：<local-dev-workflow / local-test-verify / dual-remote-push / operation-log>
- 仓库 / 分支：G:\job-workbench / main
- 起始 HEAD：<sha 或“无法读取”>
- 工作区初始状态：<已有未提交改动概述>

## 变更范围

- 修改：`path/to/file`
- 新增：`path/to/new-file`
- 删除：无
- 未触碰：<已有的无关改动>

## 操作与命令记录

| 序号 | 操作 | 命令 | 结果与证据 |
| --- | --- | --- | --- |
| 1 | 跑针对性单测 | `npx vitest run src/lib/pipeline.test.ts` | 退出码 0，8/8 通过 |

## 验证结果

- 针对性单测：<命令与结果>
- 类型检查：<命令与结果>
- Lint：<命令与结果>
- 全量测试：<命令、通过/失败数量、既有失败说明>
- 运行时冒烟：<命令或请求、响应、数据恢复情况>

## 版本与推送

- 提交：未提交（原因） / `<sha>` `<message>`
- 推送：未推送（原因） / `git push origin main` 结果
- 双远端校验：未执行 / 本地 HEAD = Gitee SHA = GitHub SHA = `<sha>`

## 遗留问题与后续

- <无 / 具体事项>
```

## 追溯方式

- 查看某次任务：直接打开对应 `docs/operations/*.md`；
- 查看记录变更历史：`git log -- docs/operations/`；
- 查看完整代码变更：记录中的 commit SHA → `git show <sha> --stat`；
- 校验远端同步：`git ls-remote origin refs/heads/main`（Gitee）与 `git ls-remote github refs/heads/main`（GitHub）与本地 `git rev-parse HEAD` 对比。
