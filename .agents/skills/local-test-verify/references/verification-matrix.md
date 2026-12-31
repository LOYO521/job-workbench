# 验证命令、基线与冒烟示例

## 1. 针对性单测（先跑）

```powershell
npx vitest run src/lib/pipeline.test.ts src/lib/dashboard.test.ts
```

- 先按改动涉及的测试文件运行；失败时读完整失败输出，不要只看汇总。
- 修复 bug 时尽量先写/确认会失败的回归用例（RED），再改代码观察通过（GREEN）；需要时临时撤销修复验证测试确实会失败，再恢复并重跑。

## 2. 类型检查与 Lint

```powershell
npx tsc --noEmit
npx eslint <改动文件...>
```

- 含方括号的路径要加引号：

  ```powershell
  npx eslint "src/app/api/applications/[id]/route.ts"
  ```

- 无输出且退出码 0 才算通过；不要只看是否打印了部分错误。

## 3. 全量单测

```powershell
npm test
```

- 当前共 92 个测试文件、500 余个用例（约 30 秒），以实际输出为准。
- 截至 2026-12-31 的已知基线：无既有失败（当日已修复 `src/app/api/agent/chat/route.test.ts` 的旧上下文预算夹具）。
- 如果出现失败，按新失败处理，修复并重新运行。

## 4. 构建与专项检查

```powershell
npm run build
npm run desktop:check
npm run check:campus
```

- `npm run build` 会执行 Next 构建与类型/路由校验；改 `next.config.ts`、路由、依赖、服务端渲染时运行。
- 桌面端改动用 `npm run desktop:check`；打包链路必要时再运行 `npm run desktop:prepare` / `desktop:smoke`。
- 校招数据变更用 `npm run check:campus`（或传入文件路径）。

## 5. 运行时冒烟

启动开发服务器（后台，确认 `Ready`）：

```powershell
npm run dev
```

页面可达性检查（Node 自带 fetch）：

```powershell
node -e '(async()=>{const r=await fetch("http://localhost:3000/"); console.log("page", r.status);})()'
```

接口冒烟示例（修改状态后恢复原值）：

```powershell
node -e 'const id="<record-id>"; const original="APPLIED"; (async()=>{for (const status of ["RESUME_PASSED","RESUME_REJECTED",original]){const r=await fetch("http://localhost:3000/api/applications/"+id,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({status})}); const j=await r.json(); console.log(status, r.status, j.application?.status ?? j.error);}})()'
```

- 冒烟前记录原值，最后一步恢复；在操作记录中写明“已恢复”。
- UI 文案/交互改动优先用浏览器实际打开页面核对（例如编辑弹窗下拉选项），记录看到的选项文本或截图证据。
- 冒烟后如不再需要 dev server，可按 `local-dev-workflow` 的端口排查方式停止；若环境原本在运行则恢复运行并说明。

## 6. 证据记录格式

在 `docs/operations/` 的“验证结果”中按项记录：

```markdown
- 针对性单测：`npx vitest run src/lib/pipeline.test.ts src/lib/dashboard.test.ts` → 退出码 0，13 passed
- 类型检查：`npx tsc --noEmit` → 退出码 0，无输出
- 全量测试：`npm test` → 92 个测试文件、502 passed，0 failed
- 运行时冒烟：`PATCH /api/applications/<id>` 依次返回 200 `RESUME_PASSED` / `RESUME_REJECTED` / `APPLIED`（已恢复原值）；`GET /` 返回 200
```
