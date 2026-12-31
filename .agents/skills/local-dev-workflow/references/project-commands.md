# job-workbench 本地命令与注意事项

仓库：`G:\job-workbench`（Windows / PowerShell 7）。所有命令默认在仓库根目录执行。

## 常用脚本

| 目的 | 命令 | 说明 |
| --- | --- | --- |
| 启动开发服务器 | `npm run dev` | `predev` 执行 `scripts/migrate.mjs`，默认 `http://localhost:3000` |
| 生产构建 / 启动 | `npm run build` / `npm start` | `prestart` 也会执行迁移 |
| 全量单测 | `npm test` | `vitest run`，约 30 秒 |
| 针对性单测 | `npx vitest run <文件路径...>` | 先跑受影响测试，再跑全量 |
| 类型检查 | `npx tsc --noEmit` | 无输出即通过 |
| ESLint | `npx eslint <文件...>` / `npm run lint` | 改动文件优先跑范围检查 |
| 重新生成 Prisma Client | `npx prisma generate` | Windows 下先停占用进程 |
| 应用迁移 | `node scripts/migrate.mjs` | 默认 `DATABASE_URL=file:./dev.db`（相对 `prisma/`） |
| 校验校招数据 | `npm run check:campus -- <file>` | 不传路径检查 `data/campus/current.json` |
| 桌面运行时检查 | `npm run desktop:check` | Node 内置测试 |
| 桌面端打包相关 | `npm run desktop:prepare`、`npm run desktop:build`、`npm run desktop:smoke` | 仅在任务涉及桌面端时使用 |

## 环境变量与本地数据

- `.env.local`（gitignored）常用键：
  - `DATABASE_URL="file:./dev.db"`
  - `ZHITU_SETTINGS_SECRET`（兼容旧名 `LUJIE_SETTINGS_SECRET`）
  - 可选的 `OPENAI_BASE_URL` / `OPENAI_MODEL`
- 不要在回复、记录、命令输出中暴露密钥或 `.env.local` 的值。
- 开发数据库：`prisma/dev.db`（gitignored）。直接查询时可先设置 `$env:DATABASE_URL="file:./dev.db"`。
- 上传目录默认在数据库同级 `uploads/`（源码运行为 `prisma/uploads`），不进仓库。

## 启动、停止与端口排查（PowerShell）

后台启动：

```powershell
npm run dev
```

确认端口监听与占用进程（只结束目标进程，不要误杀其它 node 进程）：

```powershell
$conns = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
$conns | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object {
  Get-Process -Id $_ -ErrorAction SilentlyContinue | Select-Object Id, ProcessName
}
Stop-Process -Id <pid> -Force
```

## 数据库结构变更流程

1. 修改 `prisma/schema.prisma`。
2. 新增 `prisma/migrations/<timestamp>_<name>/migration.sql`（不要改已发布迁移）。
3. 若 dev server 正在运行，先停止占用端口进程（Prisma 查询引擎 DLL 在 Windows 上会被锁，导致 `EPERM`）。
4. 执行 `npx prisma generate`。
5. 执行 `node scripts/migrate.mjs` 应用迁移；或通过 `npm run dev` 的 `predev` 自动应用。
6. 直接查库验证数据迁移时，用单引号包裹 JS，避免 PowerShell 提前展开 `$`：

   ```powershell
   $env:DATABASE_URL="file:./dev.db"
   node -e 'const {PrismaClient}=require("@prisma/client"); const p=new PrismaClient(); p.application.findMany().then(async r=>{console.log(JSON.stringify(r.map(a=>({id:a.id,status:a.status})))); await p.$disconnect();})'
   ```

## PowerShell 注意事项

- 本环境不一定有 `rg`；优先使用编辑器 Grep/Glob/Read 工具。
- `$pid` 是只读自动变量，不要用它存进程号；用 `$procId` 等名字。
- `node -e "..."` 双引号会先被 PowerShell 插值；包含 `$` 的 JS 用单引号包裹或写成临时脚本并随后删除。
- 含方括号的路径（如 `src/app/api/applications/[id]/route.ts`）在 PowerShell 命令中要加引号；使用 cmdlet 时可用 `-LiteralPath`。
- PowerShell 里不要使用 `cd /g/job-workbench`，保持工作目录在 `G:\job-workbench` 或使用绝对路径。

## 文档同步清单（`docs/PROJECT.md`）

行为/契约发生变化时按需更新：

- `6.2 模型说明`：枚举、字段说明；
- `6.3 迁移记录`：新增迁移目录与目的；
- `7 功能模块说明`：视图/能力变化；
- `8 API 路由一览`：接口参数或语义变化；
- `12 开发指南`：命令、环境变量、约定变化；
- `16 近期变更`：补充“未提交改动”条目。

## 清理检查

- `git status --short` 只应出现预期修改/新增文件（忽略原本已有的无关改动）。
- 不留下临时脚本、查询输出、截图、导出的 `.json` / `.md` 临时文件。
- 若为了冒烟改了 `prisma/dev.db` 中的记录，完成后恢复原值并记录。
