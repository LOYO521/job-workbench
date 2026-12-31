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

- 提交 1：`c149c3d82623698533b5727e02771032d1d84d39` `feat: 完善项目档案与题库 OCR、细分投递状态并修复上下文测试`（62 files changed，5234 insertions，548 deletions）
- 提交 2：`3336fd62011923a29dec191f33a32c027341b61a` `docs: 沉淀本地开发、测试验证与双远端推送技能及操作记录`（14 files changed，905 insertions）
- 推送：`git push origin main` 退出码 0，输出 `bd00b15..3336fd6  main -> main`，同时推往 Gitee 与 GitHub 两个 push URL
- 双远端校验：`git rev-parse HEAD`、`git ls-remote origin refs/heads/main`、`git ls-remote github refs/heads/main` 均为 `3336fd62011923a29dec191f33a32c027341b61a`，本地 / Gitee / GitHub 三处一致

## 线上部署

- 目标：阿里云 ECS `8.137.15.247`（cn-chengdu，实例 `i-2vcerzwurqu57v0dunic`），容器 `lujie-careerkit`（镜像 `lujie-careerkit:prebuilt-20261230`，挂载 `/root/lujie-app:/app`、`lujie-data:/data`，端口 `127.0.0.1:3012->3000`），Nginx 反代域名 `job.wuluyang.top`。
- 方案：不在服务器上编译（2C/1.7G 低内存易 OOM）。本机 `npm run build` 后打包 `.next` 与新增依赖，经 Gitee 临时分支中转（只推送 Gitee URL，不触碰 GitHub），通过云助手 `aliyun ecs RunCommand`（`cn-chengdu`，`Type=RunShellScript`，Base64 脚本，`DescribeInvocationResults` 取 Base64 输出解码）在服务器拉取、校验、部署。

### 部署产物

| 产物 | 大小 | SHA256 | 内容 |
| --- | --- | --- | --- |
| `app.tar.gz` | 63.28 MB | `c4a32493aa220797cf45f73a4c169ae3224baab6884466c105fac9460a4bf734` | `.next`（排除 `cache`、`dev`、`node_modules`）、`prisma/schema.prisma`、`prisma/migrations`、`public`、`scripts/migrate.mjs`、`package.json`、`package-lock.json`、`data/campus/current.json`；已确认不含 `dev.db`、`.env`、`uploads`、`ocr` |
| `deps.tar.gz` | 17.99 MB | `72f0d301d1deee775e0748ede15722de5bda41f97bbc1f70d5ee856708b2a944` | `node_modules/` 下 11 个包：`bmp-js`、`idb-keyval`、`is-url`、`opencollective-postinstall`、`tesseract.js`（含嵌套 `node-fetch`）、`tesseract.js-core`、`tr46`、`wasm-feature-detect`、`webidl-conversions`、`whatwg-url`、`zlibjs` |

- 本机打包命令：`tar -czf .deploy-tmp/app.tar.gz --exclude=.next/cache --exclude=.next/dev --exclude=.next/node_modules .next prisma/schema.prisma prisma/migrations public scripts/migrate.mjs package.json package-lock.json data/campus/current.json`；`deps.tar.gz` 打包上述 11 个包目录。
- 临时分支：两个独立临时仓库分别提交并 `git push https://gitee.com/topyy/job-workbench.git HEAD:refs/heads/deploy-artifact-20261231-app`（提交 `82aa393`）与 `...-deps`（提交 `de1d047`），避免走 `origin` 同时推到 GitHub。

### 服务器执行记录（云助手）

| 序号 | 操作 | 命令要点 | 结果与证据 |
| --- | --- | --- | --- |
| 1 | 只读盘点 | `df -h`、`docker inspect lujie-careerkit`、`ls`、`docker exec ... ls /app/prisma/migrations` | 磁盘 40G / 可用 21G；容器镜像 `lujie-careerkit:prebuilt-20261230`，Restart `unless-stopped`，Memory `805306368`，Swap `1610612736`，Cmd `["npm","run","start","--","-H","0.0.0.0"]`；挂载 `/root/lujie-app:/app`、`lujie-data:/data`；迁移目录仅到 `20261230140000_add_project_attachments`；11 个新依赖目录全部 ABSENT；旧 `.next/node_modules` 有 `pdf-parse-08f4573089f02674`、`@prisma/client-2c3a283f134fdcb6` 两个相对软链 |
| 2 | 拉取产物并校验 | 服务器 `git init` + `git fetch --depth 1 https://gitee.com/topyy/job-workbench.git refs/heads/<temp>:refs/heads/artifact` + `git cat-file blob artifact:<file>`；`sha256sum` | 首次因服务器 `git 1.8.3.1` 不支持 `git -C` 失败（`Unknown option: -C`），改用子 shell `cd` 后成功；`sha256sum` 两产物与本地一致（`c4a32493...`、`72f0d301...`） |
| 3 | 备份数据库 | `docker run --rm -v lujie-data:/data lujie-careerkit:prebuilt-20261230 sh -c 'cp -a /data/dev.db /data/dev.db.bak-20261231'` | 退出码 0，备份 561152 bytes，时间 Dec 31 00:44 |
| 4 | 备份旧 `.next` 并解压新产物 | `mv /root/lujie-app/.next /root/lujie-next-bak-20261231`；`tar -xzf app.tar.gz -C /root/lujie-app`；`tar -xzf deps.tar.gz -C /root/lujie-app` | 退出码均为 0；`tesseract.js`、`tesseract.js-core`、`pdf-parse`、`@prisma/client` 均存在；迁移目录新增 `20261231005154_project_document_and_question_link`、`20261231120000_application_staged_status` |
| 5 | 修正构建路径 | `sed -i 's#G:\\\\job-workbench#/app#g'` 作用于 `.next/required-server-files.json` 与 `.next/required-server-files.js` | 残留 `grep 'G:\\\\job-workbench'` 0 处；`required-server-files.json` 中 `"appDir": "/app"` |
| 6 | 重建 `.next/node_modules` 相对软链 | `ln -sfn ../../node_modules/pdf-parse .../pdf-parse-08f4573089f02674`、`ln -sfn ../../node_modules/tesseract.js .../tesseract.js-ed25e4e50289e64d`、`ln -sfn ../../../node_modules/@prisma/client .../@prisma/client-2c3a283f134fdcb6` | 3 个软链创建成功；`tesseract.js-ed25e4e50289e64d` 名称与本地构建产物中引用一致 |
| 7 | 重新生成 Prisma Client | `docker run --rm -v /root/lujie-app:/app -w /app lujie-careerkit:prebuilt-20261230 npx prisma generate` | 退出码 0：`Generated Prisma Client (v6.19.3) to ./node_modules/@prisma/client in 5.77s`，生成 `libquery_engine-debian-openssl-3.0.x.so.node` |
| 8 | 重启容器（自动迁移） | `docker restart lujie-careerkit` | prestart `node scripts/migrate.mjs` 检测到 15 migrations，成功应用 `20261231005154_project_document_and_question_link`、`20261231120000_application_staged_status`；`next start -H 0.0.0.0` 输出 `✓ Ready in 500ms`；容器状态 `Up`，端口 `127.0.0.1:3012->3000/tcp` |
| 9 | 服务器本机健康检查 | `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3012/...` | `/` 307、`/dashboard` 200、`/projects` 200、`/qbank` 200、`/api/projects/list` 200、`/api/question-bank/list` 200 |
| 10 | 公网验证 | `Invoke-WebRequest https://job.wuluyang.top/...` | `/` 307、`/dashboard` 200、`/projects` 200、`/qbank` 200、`/api/projects/list` 200、`/api/question-bank/list` 200；题库接口响应 24944 字节且返回新字段 `"projectId":null`，确认线上为新 schema / 新版本 |
| 11 | 清理临时分支与中转目录 | Gitee `git push https://gitee.com/topyy/job-workbench.git --delete deploy-artifact-20261231-app` / `...-deps`；服务器 `rm -rf /root/deploy-20261231`；本机删除 `.deploy-tmp/` 与 `.inv.json` | 两临时分支均已删除（`git ls-remote ... 'refs/heads/deploy-artifact-*'` 无输出）；服务器 `/root/deploy-20261231` 不存在，磁盘可用 20G；本机 `git status --short` 为空 |

- 健康检查后再次核对：容器 `lujie-careerkit Up`，`/` 307、`/qbank` 200。
- 保留的回滚备份：数据库 `/data/dev.db.bak-20261231`（561152 bytes）、旧构建 `/root/lujie-next-bak-20261231`。

## 遗留问题与后续

- 回滚预案：若线上异常，先恢复 `/data/dev.db.bak-20261231` 与 `/root/lujie-next-bak-20261231`（并还原旧 `.next/node_modules` 软链）后 `docker restart lujie-careerkit`；注意新迁移已写入数据库，回滚数据库备份会回到旧 schema。
- 服务器 `git` 为 1.8.3.1，后续远程脚本不要使用 `git -C`，改用子 shell `cd` 或 `--git-dir`。
- 本轮线上未实际触发 OCR 请求；后续使用 OCR 功能时需关注容器内存限制（`805306368` 字节）及语言包下载是否成功。
- 本次操作记录回填提交：`docs: 回填双推与线上部署操作记录`（见 `main` 最新提交）。
