# job-workbench Git 远端与推送参考

以下为 2026-12-31 在 `G:\job-workbench` 实测的本机配置；执行前用命令再次确认，配置可能随系统代理或仓库变更。

## 远端拓扑

```text
github  https://github.com/LOYO521/job-workbench.git (fetch)
github  https://github.com/LOYO521/job-workbench.git (push)
origin  https://gitee.com/topyy/job-workbench.git (fetch)
origin  https://gitee.com/topyy/job-workbench.git (push)
origin  https://github.com/LOYO521/job-workbench.git (push)
```

对应配置：

```text
remote.origin.url             https://gitee.com/topyy/job-workbench.git
remote.origin.pushurl         https://gitee.com/topyy/job-workbench.git
remote.origin.pushurl         https://github.com/LOYO521/job-workbench.git
remote.github.url             https://github.com/LOYO521/job-workbench.git
http.https://github.com.proxy http://127.0.0.1:9674
```

- `git push origin main`：同时推送到 Gitee 与 GitHub（双推）。
- `git ls-remote origin refs/heads/main`：查询 origin 的 fetch URL，即 Gitee 的 main SHA。
- `git ls-remote github refs/heads/main`：查询 GitHub 的 main SHA。
- 本地 `main` 的 upstream 为 `origin/main`，`git status -sb` 可看领先/落后状态。
- 本仓库 `core.autocrlf=true`，可能出现 CRLF 警告，属于换行符提示，不影响提交内容，但不要借机批量改换行。

## 常用核对命令（PowerShell）

```powershell
git branch --show-current
git status --short
git diff --stat
git log --oneline -10
git remote -v
git config --get-regexp "^remote\.origin\..*url$|^remote\.origin\..*pushurl$|http\.https://github\.com\.proxy"
```

暂存指定文件并检查：

```powershell
git add <file1> <file2>
git diff --cached --stat
git diff --cached
```

提交与推送：

```powershell
git commit -m "feat: ..."
git rev-parse HEAD
git push origin main
git ls-remote origin refs/heads/main
git ls-remote github refs/heads/main
```

## 提交信息风格（参考历史）

- `feat: 品牌更名职途并新增题库导入上传、项目附件与鲸鱼主题 AI 对话框`
- `docs: 补充 GitHub / Gitee 仓库地址`
- `feat: 项目信息库支持上传本地文件自动整理`
- 也可使用 `fix:`、`chore:`、`test:`、`refactor:` 等前缀；主题说明用户可感知的改动，正文说明验证结果与影响范围。

## 常见问题

### GitHub 代理不可用

先检查代理端口是否监听与 git 配置是否存在：

```powershell
Test-NetConnection 127.0.0.1 -Port 9674
git config --get http.https://github.com.proxy
```

- 不要擅自修改 git 配置或远端 URL，也不要关闭代理直连。
- 若端口不可达，向用户报告阻塞与已有证据（例如 Gitee 已成功、GitHub 未推送），待代理恢复后重试。
- 系统代理端口变化时，由用户确认后再更新 `http.https://github.com.proxy`。

### 凭据

- Gitee / GitHub 凭据保存在 Windows 凭据管理器，命令通常直接复用。
- 不要在对话、命令参数、日志或操作记录中写入用户名密码、PAT、SSH 私钥内容。
- 认证失败时请用户在凭据管理器更新登录状态后重试。

### 只推一端或补推

- 若 `git push origin main` 中某端失败：先查看完整输出确认哪一端成功；排查后重跑 `git push origin main`，仍失败时可单独 `git push github main`（GitHub）或 `git push origin main`（重新尝试双端）。
- 补推后必须重新执行两端 `git ls-remote` 校验，并据实记录。

### 远端领先 / 非快进

```powershell
git fetch origin
git log --oneline --left-right --graph HEAD...origin/main
```

- 不要 `git push --force` 或 `--force-with-lease` 到 `main`。
- 向用户说明分叉情况并确认整合方式；整合后重新验证再推送。

## 推送后记录片段

```markdown
## 版本与推送

- 提交：`<sha>` `feat: ...`
- 推送：`git push origin main` → 退出码 0（Gitee + GitHub 均成功）
- 双远端校验：
  - 本地 HEAD：`<sha>`
  - Gitee `origin`：`<sha>`
  - GitHub `github`：`<sha>`
```
