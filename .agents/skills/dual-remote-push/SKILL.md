---
name: dual-remote-push
description: 用于用户明确要求提交或推送 job-workbench 到远端（同步 Gitee 与 GitHub 双远端）时；要求先具备本地验证证据、只提交本次范围、一次推双远端、校验两端提交一致并回填操作记录。
---

# 双远端提交与推送

## 核心原则

**验证先行 → 只提交本次范围 → 双远端推送 → 校验两端 → 回填记录。**

“双推”不只是把代码推到远端：还必须确保提交范围干净、本地已有验证证据、Gitee 与 GitHub 两端指向同一个提交，并把 commit SHA 与推送结果写入操作记录。与 `local-test-verify`、`operation-log` 配合使用。

## 铁律

```
NO VERIFIED EVIDENCE → NO COMMIT / PUSH
```

- 只在用户明确要求提交或推送时执行；用户只要求本地修改时，不自动 commit/push，并在记录中写明“未提交 / 未推送”。
- 不 `git push --force`（尤其禁止强推 `main`）；不改写已推送历史。
- 不 `git add -A` / `git add .` 盲加；只暂存本次任务文件。
- 不提交密钥、`.env.local`、`prisma/dev.db`、`uploads/`、`.next/`、日志或临时产物。
- 不擅自修改 git 配置、远端 URL 或代理配置；发现不一致先报告并询问。
- 不丢弃工作区中已有的无关未提交改动。

## 远端拓扑（当前仓库）

- `origin`：fetch 与第一个 push URL 指向 Gitee `https://gitee.com/topyy/job-workbench.git`。
- `origin` 额外 push URL 指向 GitHub `https://github.com/LOYO521/job-workbench.git`。
- 因此 `git push origin main` 会同时推送到 Gitee 和 GitHub（双推）。
- 另有独立远端 `github` 指向同一个 GitHub 仓库，可用于单独校验或补推。
- 本机访问 GitHub 通过本地代理 `http.https://github.com.proxy=http://127.0.0.1:9674`（来自系统代理，可能变化）。
- 账号凭据由 Windows 凭据管理器保存，禁止在对话、命令输出或记录中打印凭据与令牌。

详见 [references/git-remotes.md](references/git-remotes.md)。执行前以实际 `git remote -v` 与 `git config --get-regexp ...` 输出为准。

## 前置条件

1. 用户已明确要求提交/推送，并确认当前分支（本仓库日常为 `main`）。
2. 本轮本地验证已完成：`local-test-verify` 的关键结果已写入 `docs/operations/` 记录；如存在既有失败，已在记录和汇报中如实说明。
3. 行为/接口/Schema/文档变更已同步到 `docs/PROJECT.md`（如适用）。
4. 临时产物已清理，测试中改动的本地数据已恢复。

## 执行步骤

### 1. 检查状态与归属

```powershell
git branch --show-current
git status --short
git diff --stat
git log --oneline -10
git remote -v
git config --get-regexp "^remote\.origin\..*url$|^remote\.origin\..*pushurl$|http\.https://github\.com\.proxy"
```

- 逐项辨认哪些是本次任务文件、哪些是任务开始前就存在的无关改动；本次只提交前者。
- 若同一文件混有无关改动，先确认能否只暂存本次 hunk/部分内容；不能区分时暂停并询问用户，不代替用户决定丢弃。

### 2. 暂存并核对

```powershell
git add <明确的文件路径...>
git diff --cached --stat
git diff --cached
```

- 确认暂存内容不含密钥、运行产物、数据库文件或临时脚本。
- 确认本次新增的 `docs/operations/YYYY-MM-DD-<slug>.md` 已记录到提交前状态（提交后再补充 commit SHA 与推送结果，形成第二个小提交或在推送后据实更新记录）。

### 3. 提交

- 提交信息沿用仓库历史风格（`feat:`、`fix:`、`docs:`、`chore:` 等，中文主题清晰说明改动）。
- 一个逻辑变更一个提交；不要把多个不相关任务混入同一提交。
- 提交后记录 SHA：

```powershell
git rev-parse HEAD
```

### 4. 双远端推送

```powershell
git push origin main
```

- 保留完整推送输出用于核对；正常应看到同时推往 Gitee 与 GitHub 两个 URL。
- 当前分支不是 `main` 时先向用户确认推送目标分支名，不用 `--force`。

### 5. 校验两个远端与本地一致

```powershell
git rev-parse HEAD
git ls-remote origin refs/heads/main
git ls-remote github refs/heads/main
```

- 三处 SHA 必须一致才算双远端同步成功。
- 若使用非 `main` 分支，把 `refs/heads/main` 换成对应分支。

### 6. 回填操作记录并报告

- 更新 `docs/operations/` 记录中的“版本与推送”：提交 SHA、提交信息、推送命令、推送结果摘要、Gitee SHA、GitHub SHA。
- 记录中不写任何凭据；推送失败时如实写明哪一端成功、哪一端失败及错误摘要。
- 若更新了操作记录文件本身，按需再提交并推送一次，确保记录与远端一致。

## 失败处理

| 现象 | 处理 |
| --- | --- |
| GitHub 代理连接失败 | 检查 `127.0.0.1:9674` 是否监听和 git 代理配置；不改配置、不绕过代理，报告阻塞，待代理恢复后重推。 |
| 某一远端成功、另一远端失败 | 不声称完成；保留成功端证据，排查失败端后重试 `git push origin main`（或单独 `git push github main` 补推），再重新校验两端 SHA。 |
| 凭据失效 | 提示用户在 Windows 凭据管理器重新登录；不要在对话中索要或记录密码/Token。 |
| 远端领先 / 非快进 | `git fetch` 后检查差异，向用户说明并确认合并/变基方案；绝不 force push `main`。 |
| 暂存区混入无关文件 | `git restore --staged <file>` 取消暂存，不删除工作区内容；重新逐路径核对。 |

## 红线

| 想法 | 现实 |
| --- | --- |
| “测试应该没问题，先推上去” | 无本轮验证证据不得提交/推送。 |
| “`git add -A` 不用挑文件” | 会把无关改动、密钥、数据库带入提交。 |
| “只推 origin 就够了” | 本仓库 origin 有两个 push URL；推送后必须校验 Gitee 与 GitHub 两个 SHA。 |
| “GitHub 报错就强推或改配置” | 不改 git 配置、不强推；按失败处理流程排查并报告。 |
| “推送完就不用写记录了” | 必须回填 commit SHA、推送命令、双远端一致证据。 |
| “用户没说推，但顺手推了吧” | 仅在用户明确要求时提交/推送。 |
