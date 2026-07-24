# DNA 分析平台 — Jest 测试报告

- 测试框架：Jest 29 + ts-jest（TypeScript 直接编译）+ supertest（API 集成）
- 运行命令：`npm test`（等价 `jest`）/ `npm run test:coverage`（带覆盖率）
- 报告生成日期：2026-07-24
- 结果总览：**测试套件 4 / 4 通过，用例 99 / 99 通过**

---

## 一、测试结果汇总

| 测试套件 | 业务场景 | 用例数 | 结果 |
| --- | --- | --- | --- |
| `tests/scenario1.vennOverlap.test.ts` | 场景1：变异比对 Venn 图重叠区域 + 多样本性能 | 8 | ✅ 全通过 |
| `tests/scenario2.dagExport.test.ts` | 场景2：DAG 编辑器连线渲染 + 50 节点 SVG 导出 | 11 | ✅ 全通过 |
| `tests/scenario3.versionDiff.test.ts` | 场景3：报告历史版本差异 / 参数变更对比 | 7 | ✅ 全通过 |
| `tests/scenario4.api.test.ts` | 场景4：API 单元测试（函数 & 分支覆盖率 ≥ 80%） | 73 | ✅ 全通过 |
| **合计** | | **99** | **✅** |

---

## 二、覆盖率报告

> 详见 `coverage/`（HTML：`coverage/index.html`，另有 lcov、json-summary）。

```
File               | % Stmts | % Branch | % Funcs | % Lines
-------------------|---------|----------|---------|--------
All files          |   96.50 |    91.95 |   96.66 |   97.97
 api/index.ts      |   95.86 |    93.33 |   95.90 |   97.84
 src/utils         |   98.14 |    87.87 |  100.00 |   98.32
  dagExport.ts     |   95.83 |    90.00 |  100.00 |   96.87
  diffUtils.ts     |   98.87 |    87.23 |  100.00 |   98.61
  setOperations.ts |  100.00 |    88.88 |  100.00 |  100.00
```

- **场景4 要求：API 函数覆盖率 ≥ 80% → 实际 `api/index.ts` 函数覆盖率 95.90%，达标。**
- **补充要求：API 分支覆盖率 ≥ 80% → 实际 `api/index.ts` 分支覆盖率 93.33%（由 78.97% 提升），达标。**
- 已在 `jest.config.cjs` 中对 `./api/index.ts` 设置 `coverageThreshold.functions = 80` 与 `branches = 80`，低于阈值时 CI 会失败。

---

## 三、各场景测试要点

### 场景1 — 变异比对 Venn 图重叠区域与性能
被测模块：`src/utils/setOperations.ts`（`computeSubsets`，Venn 图各区域计算的核心）。
- 两样本 → 3 个子集（A 特有 / B 特有 / AB 共有），计数与归类正确。
- 三样本 → 7 个子集全覆盖，子集计数之和守恒，全共有区唯一。
- `sharedBy` 含未选中样本时只按选中样本归类；全为未选中样本时忽略。
- **性能**：模拟“同时运行多个变异检测任务”后选择 **6 个样本 / 2000 个变异**，要求计算 < 1s（实测远低于阈值）；**8 个样本**验证 255 个子集不报错。

### 场景2 — DAG 编辑器连线渲染与 SVG 导出
新增被测模块：`src/utils/dagExport.ts`（将画布几何与导出逻辑抽为可测纯函数）。
- 连线贝塞尔路径计算正确；缺失节点 / 端口时安全返回 `null`。
- **节点数 > 20**（21 节点链）时所有连线均生成合法路径。
- **50 个节点**整图导出：SVG 含全部 50 个节点（`data-node-id`）与 49 条连线，画布尺寸可容纳所有节点，导出耗时 < 500ms。
- 健壮性：非法连线被跳过并计入 `skippedEdges`；空图可导出；标签特殊字符做 XML 转义。

### 场景3 — 报告版本差异 / 参数变更对比
被测模块：`src/utils/diffUtils.ts`。
- 参数级：正确区分 修改 / 新增 / 删除 / 未变更，并按 key 排序稳定展示。
- 步骤级：多步骤工具链中正确标记 modified / added / removed / unchanged，保留参数变更明细。
- 样本集合差异：新增 / 移除样本识别正确并附名称。
- 完整版本对比 `computeVersionDiff`：聚合步骤、全局参数（如 `GRCh37 → GRCh38`）、样本差异并给出正确汇总统计；相同版本对比显示零变更。

### 场景4 — API 单元测试
被测模块：`api/index.ts`（通过 supertest 请求导出的 Express `app`）。
- 覆盖 projects / batches / samples / analyses / variants / tools / reports / primers / cpg / templates / protein 全部端点。
- 同时覆盖正常路径与异常分支（400 参数校验、404 未命中、内置资源保护等）。
- 分享链路（创建 → 访问 → 列表 → 撤销）、收藏切换、模板增删改用等完整业务流。

---

## 四、测试过程中发现并修复的缺陷

**Bug：`GET /api/templates/popular` 路由不可达（返回 404）。**
- 根因：`/api/templates/popular` 原注册在 `/api/templates/:id` 之后，Express 将 `popular` 当作 `:id` 参数匹配，导致热门模板接口永远走到“模板不存在”分支。
- 修复：将 `popular` 路由前移到 `:id` 路由之前（`api/index.ts`），删除末尾重复定义。
- 该缺陷由场景4 的测试用例 `GET /api/templates/popular 返回热门模板` 捕获。

---

## 五、工程改动说明

1. **测试可注入**：将 `api/index.ts` 的 `app.listen` 拆分到新文件 `api/server.ts`，`index.ts` 仅 `export { app, PORT }`，测试通过 supertest 复用同一 app 实例，不占用端口。`package.json` 的 `dev/dev:api` 已相应指向 `api/server.ts`。
2. **Jest 配置**：新增 `jest.config.cjs`（ts-jest、路径别名 `@/`、`@shared/`、ESM `.js` 后缀映射、覆盖率阈值 `functions/branches = 80`）与 `tsconfig.test.json`。
3. **测试状态隔离（修复状态泄漏）**：API 写操作会直接修改内存中的 `MOCK_PROJECTS` / `MOCK_ANALYSES` / `MOCK_REPORTS` 以及模板/收藏/分享/CpG 缓存等内部集合，用例间存在污染风险。为此在 `api/index.ts` 记录初始快照并导出测试专用的 `__resetState()`，测试通过 `beforeEach(() => __resetState())` 在每个用例前恢复初始状态；原先跨 `it` 共享变量（`customId`、`scanResult`）的用例已重构为在各自用例内自建数据，保证用例相互独立、可任意顺序执行。
4. **新增依赖（devDependencies）**：`jest`、`ts-jest`、`@types/jest`、`supertest`、`@types/supertest`、`jest-environment-jsdom`。
5. 全部测试代码均带中文注释，说明业务背景与断言意图。

---

## 六、复现方式

```bash
npm install
npm test              # 运行全部测试
npm run test:coverage # 运行并生成覆盖率报告（coverage/index.html）
```
