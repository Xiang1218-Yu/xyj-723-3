import { computeSubsets, combinations, setSampleNameResolver, VENN_COLORS } from '@/utils/setOperations';
import type { ComparisonResult } from '@/pages/VariantComparison';

/**
 * 场景 1：变异比对页面 Venn 图重叠区域正确性 + 多样本性能
 *
 * 业务背景：用户在分析工作台同时运行多个包含“变异检测”步骤的分析任务后，
 * 进入变异比对页面。页面基于 computeSubsets 把各样本共有/特有的变异位点划分为
 * Venn 图的各个子集区域。本测试验证：
 *   - 每个重叠区域（子集）归类正确、计数准确；
 *   - 全部共有 / 单样本特有 的标记正确；
 *   - 选择 5 个以上样本时仍能在可接受时间内完成计算（性能）。
 */

/** 构造一个用于测试的 ComparisonResult；sharedBy 表示该变异被哪些样本共享 */
function makeResult(key: string, sharedBy: string[]): ComparisonResult {
  return {
    key,
    // variant 字段在 computeSubsets 中不参与运算，用最小结构占位
    variant: { id: key } as unknown as ComparisonResult['variant'],
    sharedBy,
    sampleCount: sharedBy.length,
    isShared: false,
    isUnique: sharedBy.length === 1,
  };
}

describe('场景1: Venn 图重叠区域计算 (computeSubsets)', () => {
  beforeEach(() => {
    // 用可预测的名称解析器，便于断言 sampleNames
    setSampleNameResolver((id) => `Sample-${id}`);
  });

  it('两样本时应生成 3 个子集：A特有、B特有、AB共有', () => {
    const samples = ['s1', 's2'];
    const results = [
      makeResult('v1', ['s1']),        // s1 特有
      makeResult('v2', ['s2']),        // s2 特有
      makeResult('v3', ['s1', 's2']),  // 共有
      makeResult('v4', ['s1', 's2']),  // 共有
    ];

    const subsets = computeSubsets(results, samples);

    // 2 个样本的非空子集组合数为 2^2 - 1 = 3
    expect(subsets).toHaveLength(3);

    const shared = subsets.find((s) => s.sampleIds.length === 2)!;
    expect(shared.count).toBe(2);        // v3, v4 落在共有区
    expect(shared.isShared).toBe(true);
    expect(shared.results.map((r) => r.key).sort()).toEqual(['v3', 'v4']);

    const s1Only = subsets.find((s) => s.id === 's1')!;
    expect(s1Only.count).toBe(1);
    expect(s1Only.isUnique).toBe(true);
    expect(s1Only.sampleNames).toEqual(['Sample-s1']);
  });

  it('应正确处理三样本的全部 7 个重叠区域并精确计数', () => {
    const samples = ['a', 'b', 'c'];
    const results = [
      makeResult('x1', ['a']),
      makeResult('x2', ['b']),
      makeResult('x3', ['c']),
      makeResult('x4', ['a', 'b']),
      makeResult('x5', ['a', 'c']),
      makeResult('x6', ['b', 'c']),
      makeResult('x7', ['a', 'b', 'c']),
      makeResult('x8', ['a', 'b', 'c']),
    ];

    const subsets = computeSubsets(results, samples);

    // 3 个样本 => 2^3 - 1 = 7 个子集
    expect(subsets).toHaveLength(7);

    // 所有子集的计数之和应等于命中样本集合的变异总数（此处 8 个全部命中）
    const totalCount = subsets.reduce((sum, s) => sum + s.count, 0);
    expect(totalCount).toBe(8);

    // 三样本全共有区应只有 1 个，且计数为 2（x7, x8）
    const allShared = subsets.filter((s) => s.isShared);
    expect(allShared).toHaveLength(1);
    expect(allShared[0].count).toBe(2);
  });

  it('sharedBy 中包含未被选中的样本时，应只按选中样本归类', () => {
    const samples = ['a', 'b'];
    // 变异被 a、b、以及未选中的 z 共享；应仅归入 a∩b
    const results = [makeResult('v', ['a', 'b', 'z'])];

    const subsets = computeSubsets(results, samples);
    const shared = subsets.find((s) => s.sampleIds.length === 2)!;
    expect(shared.count).toBe(1);
  });

  it('sharedBy 全部为未选中样本时应被忽略（mask 为 0）', () => {
    const samples = ['a', 'b'];
    const results = [makeResult('v', ['z'])];

    const subsets = computeSubsets(results, samples);
    const total = subsets.reduce((sum, s) => sum + s.count, 0);
    expect(total).toBe(0);
  });

  it('Venn 配色至少提供 5 种，支持 5 个样本的图形着色', () => {
    expect(VENN_COLORS.length).toBeGreaterThanOrEqual(5);
  });

  describe('性能: 选择 5 个以上样本', () => {
    /** 随机为每个变异分配一组共享样本 */
    function buildDataset(sampleCount: number, variantCount: number): {
      samples: string[];
      results: ComparisonResult[];
    } {
      const samples = Array.from({ length: sampleCount }, (_, i) => `s${i + 1}`);
      const results: ComparisonResult[] = [];
      for (let i = 0; i < variantCount; i++) {
        const sharedBy = samples.filter((_, idx) => (i >> idx) % 2 === 0 || Math.random() > 0.5);
        const shared = sharedBy.length > 0 ? sharedBy : [samples[0]];
        results.push(makeResult(`v${i}`, shared));
      }
      return { samples, results };
    }

    it('6 个样本、2000 个变异应在合理时间内完成且子集数正确', () => {
      const { samples, results } = buildDataset(6, 2000);

      const start = Date.now();
      const subsets = computeSubsets(results, samples);
      const elapsed = Date.now() - start;

      // 6 个样本 => 2^6 - 1 = 63 个子集
      expect(subsets).toHaveLength(63);
      // 性能基线：应远小于 1 秒
      expect(elapsed).toBeLessThan(1000);
    });

    it('8 个样本时子集数量为 255，计算不应抛错', () => {
      const { samples, results } = buildDataset(8, 500);
      const subsets = computeSubsets(results, samples);
      expect(subsets).toHaveLength(255);
    });
  });

  it('combinations 辅助函数应生成 2^n - 1 个非空组合', () => {
    expect(combinations(['a', 'b', 'c'])).toHaveLength(7);
    expect(combinations(['a'])).toHaveLength(1);
  });
});
