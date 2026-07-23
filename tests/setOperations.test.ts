/**
 * 变异比对页面 Venn 图与集合运算测试
 * 
 * 测试场景：
 * 1. 当用户同时运行多个包含变异检测步骤的分析任务时，检查变异比对页面的 Venn 图是否正确显示重叠区域
 * 2. 测试选择5个以上样本时的页面性能表现
 * 3. 验证 computeSubsets 函数在各种样本数量下的正确性
 */
import { computeSubsets, combinations, setSampleNameResolver, VENN_COLORS } from '../src/utils/setOperations';
import type { SubsetInfo } from '../src/utils/setOperations';
import type { ComparisonResult } from '../src/pages/VariantComparison';

// ============================================================================
// 测试辅助函数：生成模拟变异比对结果
// ============================================================================

/**
 * 生成指定数量样本的模拟变异比对结果
 * @param sampleIds 样本ID列表
 * @param variantPerSample 每个样本的变异数量
 * @param sharedRatio 共有变异比例 (0-1)
 */
function generateMockComparisonResults(
  sampleIds: string[],
  variantPerSample: number = 50,
  sharedRatio: number = 0.3
): ComparisonResult[] {
  const results: ComparisonResult[] = [];
  let variantCounter = 0;

  // 生成每个样本特有的变异
  sampleIds.forEach((sampleId, sampleIdx) => {
    const uniqueCount = Math.floor(variantPerSample * (1 - sharedRatio));
    for (let i = 0; i < uniqueCount; i++) {
      results.push({
        key: `var_${String(variantCounter++).padStart(5, '0')}`,
        variant: {
          id: `var_${String(variantCounter).padStart(5, '0')}`,
          analysisId: 'analysis_001',
          sampleId,
          chromosome: ['chr1', 'chr2', 'chr3', 'chr7'][variantCounter % 4],
          position: 1000000 + variantCounter * 1000,
          ref: 'A',
          alt: 'G',
          type: 'SNP',
          quality: 30 + Math.random() * 60,
          depth: 30 + Math.floor(Math.random() * 70),
          alleleFrequency: Math.random(),
          effect: 'missense',
          gene: 'EGFR',
          annotations: [],
          filters: [],
        },
        sharedBy: [sampleId],
        sampleCount: 1,
        isShared: false,
        isUnique: true,
      });
    }
  });

  // 生成共有变异（所有样本共享）
  const sharedCount = Math.floor(variantPerSample * sharedRatio);
  for (let i = 0; i < sharedCount; i++) {
    results.push({
      key: `var_shared_${i}`,
      variant: {
        id: `var_shared_${i}`,
        analysisId: 'analysis_001',
        sampleId: sampleIds[0],
        chromosome: 'chr1',
        position: 2000000 + i * 10000,
        ref: 'T',
        alt: 'C',
        type: 'SNP',
        quality: 90,
        depth: 100,
        alleleFrequency: 0.5,
        effect: 'synonymous',
        gene: 'TP53',
        annotations: [],
        filters: [],
      },
      sharedBy: [...sampleIds],
      sampleCount: sampleIds.length,
      isShared: true,
      isUnique: false,
    });
  }

  // 生成部分重叠的变异 (2-3个样本共享)
  for (let comboSize = 2; comboSize < sampleIds.length; comboSize++) {
    const combos = combinations(sampleIds).filter(c => c.length === comboSize);
    combos.forEach((combo, comboIdx) => {
      for (let i = 0; i < Math.floor(variantPerSample * 0.1); i++) {
        results.push({
          key: `var_combo_${comboIdx}_${i}`,
          variant: {
            id: `var_combo_${comboIdx}_${i}`,
            analysisId: 'analysis_001',
            sampleId: combo[0],
            chromosome: 'chr2',
            position: 3000000 + comboIdx * 10000 + i * 1000,
            ref: 'G',
            alt: 'A',
            type: 'SNP',
            quality: 50,
            depth: 50,
            alleleFrequency: 0.3,
            effect: 'intronic',
            annotations: [],
            filters: [],
          },
          sharedBy: [...combo],
          sampleCount: combo.length,
          isShared: combo.length === sampleIds.length,
          isUnique: combo.length === 1,
        });
      }
    });
  }

  return results;
}

// ============================================================================
// 测试套件：集合运算基础功能
// ============================================================================

describe('集合运算工具函数 - combinations', () => {
  test('应该生成所有可能的非空组合', () => {
    const arr = ['A', 'B', 'C'];
    const result = combinations(arr);
    
    // 3个元素应该有 2^3 - 1 = 7 个非空组合
    expect(result).toHaveLength(7);
    
    // 验证所有组合都存在
    expect(result).toContainEqual(['A']);
    expect(result).toContainEqual(['B']);
    expect(result).toContainEqual(['C']);
    expect(result).toContainEqual(['A', 'B']);
    expect(result).toContainEqual(['A', 'C']);
    expect(result).toContainEqual(['B', 'C']);
    expect(result).toContainEqual(['A', 'B', 'C']);
  });

  test('空数组应返回空数组', () => {
    expect(combinations([])).toEqual([]);
  });

  test('单元素数组应返回单个组合', () => {
    expect(combinations(['X'])).toEqual([['X']]);
  });

  test('2个样本应返回3个组合', () => {
    const result = combinations(['S1', 'S2']);
    expect(result).toHaveLength(3);
  });
});

// ============================================================================
// 测试套件：VENN_COLORS 配置
// ============================================================================

describe('VENN_COLORS 颜色配置', () => {
  test('应该提供至少5种颜色用于多样本显示', () => {
    expect(VENN_COLORS.length).toBeGreaterThanOrEqual(5);
  });

  test('每个颜色配置应包含 fill、stroke、text 属性', () => {
    VENN_COLORS.forEach(color => {
      expect(color).toHaveProperty('fill');
      expect(color).toHaveProperty('stroke');
      expect(color).toHaveProperty('text');
      expect(typeof color.fill).toBe('string');
      expect(typeof color.stroke).toBe('string');
      expect(typeof color.text).toBe('string');
    });
  });
});

// ============================================================================
// 测试套件：computeSubsets - 2个样本场景
// ============================================================================

describe('computeSubsets - 2个样本 Venn 图重叠区域计算', () => {
  const sampleIds = ['sample_001', 'sample_002'];
  const sampleNames = ['肺癌样本-T', '肺癌样本-N'];

  beforeAll(() => {
    // 设置样本名称解析器
    setSampleNameResolver((id: string) => {
      const idx = sampleIds.indexOf(id);
      return idx >= 0 ? sampleNames[idx] : id;
    });
  });

  test('应该正确计算2个样本的3个子集', () => {
    const results = generateMockComparisonResults(sampleIds, 100, 0.3);
    const subsets = computeSubsets(results, sampleIds);

    // 2个样本应该有 2^2 - 1 = 3 个子集
    expect(subsets).toHaveLength(3);
  });

  test('应该正确标识独有和共有子集', () => {
    const results = generateMockComparisonResults(sampleIds, 100, 0.3);
    const subsets = computeSubsets(results, sampleIds);

    // 找到各个子集
    const uniqueA = subsets.find(s => s.id === 'sample_001');
    const uniqueB = subsets.find(s => s.id === 'sample_002');
    const shared = subsets.find(s => s.id === 'sample_001|sample_002');

    expect(uniqueA).toBeDefined();
    expect(uniqueB).toBeDefined();
    expect(shared).toBeDefined();

    // 验证标识属性
    expect(uniqueA!.isUnique).toBe(true);
    expect(uniqueA!.isShared).toBe(false);
    expect(uniqueB!.isUnique).toBe(true);
    expect(uniqueB!.isShared).toBe(false);
    expect(shared!.isUnique).toBe(false);
    expect(shared!.isShared).toBe(true);
  });

  test('子集计数总和应等于输入变异总数', () => {
    const results = generateMockComparisonResults(sampleIds, 50, 0.2);
    const subsets = computeSubsets(results, sampleIds);

    const totalCounted = subsets.reduce((sum, s) => sum + s.count, 0);
    expect(totalCounted).toBe(results.length);
  });

  test('应该正确解析样本名称', () => {
    const results = generateMockComparisonResults(sampleIds, 10, 0.3);
    const subsets = computeSubsets(results, sampleIds);

    subsets.forEach(subset => {
      expect(subset.sampleNames.length).toBe(subset.sampleIds.length);
      subset.sampleNames.forEach(name => {
        expect(sampleNames).toContain(name);
      });
    });
  });

  test('mask字段应该正确表示二进制掩码', () => {
    const results = generateMockComparisonResults(sampleIds, 10, 0.5);
    const subsets = computeSubsets(results, sampleIds);

    subsets.forEach(subset => {
      expect(subset.mask).toMatch(/^[01]{2}$/);
      // 验证 mask 中的 '1' 数量等于 sampleIds 长度
      const onesCount = (subset.mask.match(/1/g) || []).length;
      expect(onesCount).toBe(subset.sampleIds.length);
    });
  });
});

// ============================================================================
// 测试套件：computeSubsets - 3个样本场景
// ============================================================================

describe('computeSubsets - 3个样本 Venn 图重叠区域计算', () => {
  const sampleIds = ['sample_001', 'sample_002', 'sample_003'];

  test('应该正确计算3个样本的7个子集', () => {
    const results = generateMockComparisonResults(sampleIds, 60, 0.2);
    const subsets = computeSubsets(results, sampleIds);

    // 3个样本应该有 2^3 - 1 = 7 个子集
    expect(subsets).toHaveLength(7);
  });

  test('应该正确标识3样本共有区域', () => {
    const results = generateMockComparisonResults(sampleIds, 60, 0.25);
    const subsets = computeSubsets(results, sampleIds);

    const allShared = subsets.find(s => s.sampleIds.length === 3);
    expect(allShared).toBeDefined();
    expect(allShared!.isShared).toBe(true);
    expect(allShared!.count).toBeGreaterThan(0);
  });

  test('应该正确标识两两共享区域', () => {
    const results = generateMockComparisonResults(sampleIds, 60, 0.2);
    const subsets = computeSubsets(results, sampleIds);

    const pairwiseShared = subsets.filter(s => s.sampleIds.length === 2);
    expect(pairwiseShared).toHaveLength(3); // C(3,2) = 3
    pairwiseShared.forEach(s => {
      expect(s.isShared).toBe(false);
      expect(s.isUnique).toBe(false);
    });
  });
});

// ============================================================================
// 测试套件：computeSubsets - 5个以上样本场景 (UpSet Plot)
// ============================================================================

describe('computeSubsets - 5个以上样本性能与正确性测试', () => {
  // 生成6个样本的ID
  const sampleIds = Array.from({ length: 6 }, (_, i) => `sample_${String(i + 1).padStart(3, '0')}`);

  test('应该正确计算N个样本的 2^N - 1 个子集', () => {
    const results = generateMockComparisonResults(sampleIds, 30, 0.1);
    const subsets = computeSubsets(results, sampleIds);

    // 6个样本应该有 2^6 - 1 = 63 个子集
    expect(subsets).toHaveLength(63);
  });

  test('5个以上样本时计算性能应在可接受范围内 (<100ms)', () => {
    const results = generateMockComparisonResults(sampleIds, 100, 0.15);
    
    const startTime = performance.now();
    const subsets = computeSubsets(results, sampleIds);
    const endTime = performance.now();
    const duration = endTime - startTime;

    // 验证计算时间在100ms以内（性能要求）
    expect(duration).toBeLessThan(100);
    expect(subsets.length).toBeGreaterThan(0);
  });

  test('8个样本大规模数据性能测试 (<500ms)', () => {
    const eightSampleIds = Array.from({ length: 8 }, (_, i) => `s${i + 1}`);
    const results = generateMockComparisonResults(eightSampleIds, 200, 0.1);
    
    const startTime = performance.now();
    const subsets = computeSubsets(results, eightSampleIds);
    const endTime = performance.now();
    const duration = endTime - startTime;

    // 8个样本有255个子集，变异数量大，应在500ms内完成
    expect(duration).toBeLessThan(500);
    expect(subsets).toHaveLength(255); // 2^8 - 1
  });

  test('子集应按样本数量和计数排序', () => {
    const results = generateMockComparisonResults(sampleIds, 50, 0.2);
    const subsets = computeSubsets(results, sampleIds);

    // 验证排序：先按样本数量升序，同数量内按计数降序
    for (let i = 1; i < subsets.length; i++) {
      const prev = subsets[i - 1];
      const curr = subsets[i];

      if (prev.sampleIds.length === curr.sampleIds.length) {
        // 同一样本数量级别内，计数应降序排列
        expect(prev.count).toBeGreaterThanOrEqual(curr.count);
      } else {
        expect(prev.sampleIds.length).toBeLessThan(curr.sampleIds.length);
      }
    }
  });

  test('空结果集应返回所有空子集', () => {
    const subsets = computeSubsets([], sampleIds);

    expect(subsets).toHaveLength(63); // 2^6 - 1
    subsets.forEach(s => {
      expect(s.count).toBe(0);
      expect(s.results).toHaveLength(0);
    });
  });
});

// ============================================================================
// 测试套件：computeSubsets - 边界情况
// ============================================================================

describe('computeSubsets - 边界情况处理', () => {
  test('单个样本应返回1个子集', () => {
    const results = generateMockComparisonResults(['s1'], 50, 0);
    const subsets = computeSubsets(results, ['s1']);

    expect(subsets).toHaveLength(1);
    expect(subsets[0].count).toBe(50);
    expect(subsets[0].isUnique).toBe(true);
    expect(subsets[0].isShared).toBe(true); // 单样本时既是唯一也是共有
  });

  test('变异不属于任何选中样本时应被忽略', () => {
    const sampleIds = ['s1', 's2'];
    const results: ComparisonResult[] = [
      {
        key: 'external_var',
        variant: {} as ComparisonResult['variant'],
        sharedBy: ['s3'], // 不属于选中的样本
        sampleCount: 1,
        isShared: false,
        isUnique: true,
      },
    ];

    const subsets = computeSubsets(results, sampleIds);
    const totalCounted = subsets.reduce((sum, s) => sum + s.count, 0);
    expect(totalCounted).toBe(0);
  });

  test('部分样本共享的变异应正确归属', () => {
    const sampleIds = ['s1', 's2', 's3'];
    const results: ComparisonResult[] = [
      {
        key: 'partial_shared',
        variant: {} as ComparisonResult['variant'],
        sharedBy: ['s1', 's2'], // 只在 s1 和 s2 中存在
        sampleCount: 2,
        isShared: false,
        isUnique: false,
      },
    ];

    const subsets = computeSubsets(results, sampleIds);
    const s1s2Subset = subsets.find(s => s.id === 's1|s2');
    expect(s1s2Subset).toBeDefined();
    expect(s1s2Subset!.count).toBe(1);
  });
});

// ============================================================================
// 测试套件：多任务并发场景模拟
// ============================================================================

describe('多分析任务并发场景 - Venn 图数据一致性', () => {
  test('多次并发调用 computeSubsets 应返回一致结果', () => {
    const sampleIds = ['s1', 's2', 's3', 's4', 's5'];
    const results = generateMockComparisonResults(sampleIds, 80, 0.2);

    // 模拟5个并发任务同时计算
    const results1 = computeSubsets(results, sampleIds);
    const results2 = computeSubsets(results, sampleIds);
    const results3 = computeSubsets(results, sampleIds);
    const results4 = computeSubsets(results, sampleIds);
    const results5 = computeSubsets(results, sampleIds);

    // 所有结果应该完全一致
    expect(results1).toEqual(results2);
    expect(results2).toEqual(results3);
    expect(results3).toEqual(results4);
    expect(results4).toEqual(results5);
  });

  test('不同样本组合的独立计算不应相互干扰', () => {
    const allSampleIds = ['s1', 's2', 's3', 's4', 's5', 's6'];
    const allResults = generateMockComparisonResults(allSampleIds, 100, 0.15);

    // 不同的样本选择组合
    const combo1 = ['s1', 's2'];
    const combo2 = ['s3', 's4', 's5'];
    const combo3 = ['s1', 's3', 's5', 's6'];

    const subsets1 = computeSubsets(allResults, combo1);
    const subsets2 = computeSubsets(allResults, combo2);
    const subsets3 = computeSubsets(allResults, combo3);

    // 每个组合应产生正确数量的子集
    expect(subsets1).toHaveLength(3);  // 2^2 - 1
    expect(subsets2).toHaveLength(7);  // 2^3 - 1
    expect(subsets3).toHaveLength(15); // 2^4 - 1

    // 验证子集ID只包含选中的样本
    subsets1.forEach(s => {
      s.sampleIds.forEach(id => expect(combo1).toContain(id));
    });
    subsets2.forEach(s => {
      s.sampleIds.forEach(id => expect(combo2).toContain(id));
    });
    subsets3.forEach(s => {
      s.sampleIds.forEach(id => expect(combo3).toContain(id));
    });
  });
});
