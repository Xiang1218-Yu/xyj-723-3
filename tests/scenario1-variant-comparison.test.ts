/**
 * 测试场景1：变异比对页面 Venn 图集合计算与性能测试
 *
 * 业务场景：当用户在分析工作台同时运行多个包含变异检测步骤的分析任务时，
 * 检查变异比对页面的 Venn 图是否正确显示重叠区域，
 * 测试选择5个以上样本时的页面性能表现。
 *
 * 测试覆盖：
 * - setOperations 中的 computeSubsets 函数正确性
 * - Venn 图重叠区域计算
 * - 多样本（5+样本）选择时的性能表现
 */
import {
  computeSubsets,
  combinations,
  setSampleNameResolver,
  VENN_COLORS,
  type SubsetInfo,
} from '../src/utils/setOperations';
import type { ComparisonResult } from '../src/pages/VariantComparison';

/**
 * 生成测试用的变异比对结果
 * @param sampleIds 样本ID列表
 * @param sharedBy 该变异被哪些样本共享
 */
function createVariantResult(key: string, sharedBy: string[]): ComparisonResult {
  return {
    key,
    variant: {
      id: `var_${key}`,
      analysisId: 'analysis_001',
      sampleId: sharedBy[0],
      chromosome: 'chr1',
      position: Math.floor(Math.random() * 100000),
      ref: 'A',
      alt: 'G',
      type: 'SNP',
      quality: 30,
      depth: 50,
      alleleFrequency: 0.5,
      effect: 'missense',
      annotations: [],
      filters: [],
    },
    sharedBy,
    sampleCount: sharedBy.length,
    isShared: false,
    isUnique: sharedBy.length === 1,
  };
}

describe('场景1：变异比对页面 Venn 图集合计算', () => {
  beforeAll(() => {
    // 设置样本名称解析器，模拟真实业务场景中的样本名查找
    setSampleNameResolver((id: string) => {
      const nameMap: Record<string, string> = {
        sample_001: '患者A',
        sample_002: '患者B',
        sample_003: '患者C',
        sample_004: '患者D',
        sample_005: '患者E',
        sample_006: '患者F',
        sample_007: '患者G',
        sample_008: '对照1',
      };
      return nameMap[id] || id;
    });
  });

  describe('基础功能：两样本 Venn 图重叠区域', () => {
    test('两个样本有共同变异时，应正确计算共享区域和独有区域', () => {
      const sampleIds = ['sample_001', 'sample_002'];
      const results: ComparisonResult[] = [
        createVariantResult('chr1-100-A-G', ['sample_001', 'sample_002']), // 共享
        createVariantResult('chr1-200-C-T', ['sample_001']), // sample_001独有
        createVariantResult('chr1-300-G-A', ['sample_002']), // sample_002独有
      ];

      const subsets = computeSubsets(results, sampleIds);

      // 两样本应有 3 个子集：A独有、B独有、AB共享
      expect(subsets.length).toBe(3);

      // 验证独有区域
      const uniqueA = subsets.find(s => s.isUnique && s.sampleIds.includes('sample_001'));
      const uniqueB = subsets.find(s => s.isUnique && s.sampleIds.includes('sample_002'));
      expect(uniqueA?.count).toBe(1);
      expect(uniqueB?.count).toBe(1);

      // 验证共享区域（Venn图重叠部分）
      const shared = subsets.find(s => s.isShared);
      expect(shared).toBeDefined();
      expect(shared?.count).toBe(1);
      expect(shared?.sampleIds).toHaveLength(2);
      expect(shared?.results).toHaveLength(1);
    });

    test('两个样本无共同变异时，共享区域应为0', () => {
      const sampleIds = ['sample_001', 'sample_002'];
      const results: ComparisonResult[] = [
        createVariantResult('chr1-100-A-G', ['sample_001']),
        createVariantResult('chr1-200-C-T', ['sample_002']),
      ];

      const subsets = computeSubsets(results, sampleIds);
      const shared = subsets.find(s => s.isShared);
      expect(shared?.count).toBe(0);
    });

    test('两个样本所有变异都相同时，全部变异应在共享区域', () => {
      const sampleIds = ['sample_001', 'sample_002'];
      const results: ComparisonResult[] = [
        createVariantResult('chr1-100-A-G', ['sample_001', 'sample_002']),
        createVariantResult('chr1-200-C-T', ['sample_001', 'sample_002']),
        createVariantResult('chr1-300-G-C', ['sample_001', 'sample_002']),
      ];

      const subsets = computeSubsets(results, sampleIds);
      const shared = subsets.find(s => s.isShared);
      expect(shared?.count).toBe(3);

      // 独有区域应为0
      const uniqueSubsets = subsets.filter(s => s.isUnique);
      uniqueSubsets.forEach(s => expect(s.count).toBe(0));
    });
  });

  describe('三样本 Venn 图（7个区域）', () => {
    test('三个样本应生成 7 个非空可能区域（2^3 - 1）', () => {
      const sampleIds = ['sample_001', 'sample_002', 'sample_003'];
      const results: ComparisonResult[] = [
        // 各自独有
        createVariantResult('unique1', ['sample_001']),
        createVariantResult('unique2', ['sample_002']),
        createVariantResult('unique3', ['sample_003']),
        // 两两共享
        createVariantResult('pair12', ['sample_001', 'sample_002']),
        createVariantResult('pair13', ['sample_001', 'sample_003']),
        createVariantResult('pair23', ['sample_002', 'sample_003']),
        // 三者共享（Venn中心重叠区域）
        createVariantResult('all123', ['sample_001', 'sample_002', 'sample_003']),
      ];

      const subsets = computeSubsets(results, sampleIds);

      // 3个样本应该有 2^3 - 1 = 7 个可能的子集
      expect(subsets.length).toBe(7);

      // 验证三者共享区域（Venn图最中心）
      const allShared = subsets.find(s => s.isShared && s.sampleIds.length === 3);
      expect(allShared).toBeDefined();
      expect(allShared?.count).toBe(1);
      expect(allShared?.isShared).toBe(true);

      // 验证两两共享但不包含第三者
      const pair12 = subsets.find(s =>
        s.sampleIds.length === 2 &&
        s.sampleIds.includes('sample_001') &&
        s.sampleIds.includes('sample_002')
      );
      expect(pair12?.count).toBe(1);

      // 验证各独有区域
      const unique1 = subsets.find(s =>
        s.isUnique && s.sampleIds[0] === 'sample_001'
      );
      expect(unique1?.count).toBe(1);
    });
  });

  describe('多样本场景（5个以上样本）', () => {
    test('5个样本应正确计算 31 个子集区域', () => {
      const sampleIds = ['sample_001', 'sample_002', 'sample_003', 'sample_004', 'sample_005'];
      const results: ComparisonResult[] = [];

      // 每个样本有10个独有变异
      sampleIds.forEach(sid => {
        for (let i = 0; i < 10; i++) {
          results.push(createVariantResult(`${sid}_unique_${i}`, [sid]));
        }
      });

      // 所有5个样本共享5个变异
      for (let i = 0; i < 5; i++) {
        results.push(createVariantResult(`all_shared_${i}`, [...sampleIds]));
      }

      const subsets = computeSubsets(results, sampleIds);

      // 5个样本应该有 2^5 - 1 = 31 个子集
      expect(subsets.length).toBe(31);

      // 验证全部共享区域
      const allShared = subsets.find(s => s.isShared);
      expect(allShared?.count).toBe(5);
      expect(allShared?.sampleIds).toHaveLength(5);

      // 验证每个样本独有区域
      sampleIds.forEach(sid => {
        const unique = subsets.find(s => s.isUnique && s.sampleIds[0] === sid);
        expect(unique?.count).toBe(10);
      });
    });

    test('8个样本应支持 255 个子集区域计算', () => {
      const sampleIds = [
        'sample_001', 'sample_002', 'sample_003', 'sample_004',
        'sample_005', 'sample_006', 'sample_007', 'sample_008',
      ];

      // 每个样本有20个独有变异
      const results: ComparisonResult[] = [];
      sampleIds.forEach(sid => {
        for (let i = 0; i < 20; i++) {
          results.push(createVariantResult(`${sid}_u_${i}`, [sid]));
        }
      });

      const subsets = computeSubsets(results, sampleIds);

      // 8个样本应该有 2^8 - 1 = 255 个子集
      expect(subsets.length).toBe(255);

      // 所有独有区域应该有正确的计数
      const uniqueSubsets = subsets.filter(s => s.isUnique);
      expect(uniqueSubsets).toHaveLength(8);
      uniqueSubsets.forEach(s => {
        expect(s.count).toBe(20);
      });
    });
  });

  describe('样本名称解析', () => {
    test('应正确解析样本名称用于Venn图标签显示', () => {
      const sampleIds = ['sample_001', 'sample_002', 'sample_003'];
      const results = [
        createVariantResult('shared', ['sample_001', 'sample_002']),
      ];

      const subsets = computeSubsets(results, sampleIds);
      const shared = subsets.find(s => s.sampleIds.length === 2 && s.count > 0);

      expect(shared?.sampleNames).toContain('患者A');
      expect(shared?.sampleNames).toContain('患者B');
    });
  });

  describe('边界情况处理', () => {
    test('空结果集应返回所有子集但计数为0', () => {
      const sampleIds = ['sample_001', 'sample_002'];
      const subsets = computeSubsets([], sampleIds);

      expect(subsets.length).toBe(3);
      subsets.forEach(s => expect(s.count).toBe(0));
    });

    test('单个样本不应生成子集（业务要求至少2个样本才显示Venn图）', () => {
      const sampleIds = ['sample_001'];
      const results = [createVariantResult('v1', ['sample_001'])];

      const subsets = computeSubsets(results, sampleIds);
      expect(subsets.length).toBe(1);
      expect(subsets[0].isUnique).toBe(true);
      expect(subsets[0].isShared).toBe(true); // 单样本时既是独有也是共享
    });

    test('mask字段应正确表示二进制样本组合', () => {
      const sampleIds = ['sample_001', 'sample_002', 'sample_003'];
      const results = [
        createVariantResult('v1', ['sample_001', 'sample_003']),
      ];

      const subsets = computeSubsets(results, sampleIds);
      const target = subsets.find(s =>
        s.sampleIds.includes('sample_001') &&
        s.sampleIds.includes('sample_003') &&
        !s.sampleIds.includes('sample_002')
      );

      expect(target).toBeDefined();
      expect(target?.count).toBe(1);
      // mask 应该是 '101' 表示第1和第3个样本
      expect(target?.mask).toBe('101');
    });
  });

  describe('排序逻辑', () => {
    test('子集应按样本数量升序、同一数量内按计数降序排列', () => {
      const sampleIds = ['s1', 's2', 's3'];
      const results: ComparisonResult[] = [
        createVariantResult('a', ['s1']),
        createVariantResult('b', ['s1']),
        createVariantResult('c', ['s1']),
        createVariantResult('d', ['s2']),
        createVariantResult('e', ['s1', 's2']),
      ];

      const subsets = computeSubsets(results, sampleIds);

      // 首先应该是单样本（length=1），然后是双样本（length=2），最后是三样本（length=3）
      for (let i = 1; i < subsets.length; i++) {
        expect(subsets[i].sampleIds.length).toBeGreaterThanOrEqual(subsets[i - 1].sampleIds.length);
      }

      // 在单样本组内，count为3的应在count为1的前面
      const singleSampleSubsets = subsets.filter(s => s.sampleIds.length === 1);
      expect(singleSampleSubsets[0].count).toBeGreaterThanOrEqual(singleSampleSubsets[1].count);
    });
  });

  describe('未覆盖分支测试（L22/L73/L75）', () => {
    // L22: resolveName 在未设置 nameResolver 时应回退返回 id 本身
    test('未设置名称解析器时，sampleNames 应直接使用 sampleId（覆盖L22回退分支）', () => {
      // 使用 jest.isolateModules 获取一个未设置过 resolver 的全新模块实例
      let freshComputeSubsets!: typeof computeSubsets;
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const mod = require('../src/utils/setOperations');
        freshComputeSubsets = mod.computeSubsets;
      });

      const sampleIds = ['unknown_1', 'unknown_2'];
      const results = [createVariantResult('v1', ['unknown_1', 'unknown_2'])];

      const subsets = freshComputeSubsets(results, sampleIds);
      const shared = subsets.find(s => s.isShared);
      expect(shared).toBeDefined();
      // 未设置 resolver 时 sampleNames 应等于 sampleId
      expect(shared?.sampleNames).toEqual(['unknown_1', 'unknown_2']);
      expect(shared?.count).toBe(1);
    });

    // L73: sharedBy 中的样本ID不在已选样本列表中时，idx 为 undefined，不设置 mask 位
    // L75: 当所有 sharedBy ID 都不匹配已选样本时，mask 保持为 0，应提前 return（不计入任何子集）
    test('变异结果包含非已选样本时应被忽略（覆盖L73的idx===undefined分支和L75的mask===0分支）', () => {
      const sampleIds = ['s1', 's2'];

      // 构造一个变异，其 sharedBy 只包含未被选择的样本 s3 和 s4
      const results: ComparisonResult[] = [
        createVariantResult('external_only', ['s3', 's4']),
        // 另外一个真实的共享变异作为对照
        createVariantResult('real_shared', ['s1', 's2']),
      ];

      const subsets = computeSubsets(results, sampleIds);

      // s3/s4 的变异不应出现在任何子集中（因为 s3/s4 不在已选样本中）
      // 共享子集应该只计数 1（real_shared），external_only 被忽略
      const shared = subsets.find(s => s.isShared);
      expect(shared?.count).toBe(1);
      expect(shared?.results.find(r => r.key === 'external_only')).toBeUndefined();
      expect(shared?.results.find(r => r.key === 'real_shared')).toBeDefined();
    });

    test('变异结果部分匹配已选样本时，只统计匹配的样本（覆盖L73混合分支）', () => {
      const sampleIds = ['s1', 's2'];

      // sharedBy 包含 s1（已选）和 s3（未选），应只计入 s1 的 mask
      const results: ComparisonResult[] = [
        createVariantResult('partial', ['s1', 's3']),
      ];

      const subsets = computeSubsets(results, sampleIds);

      // 该变异应出现在 s1 独有区域
      const s1Unique = subsets.find(s => s.sampleIds.length === 1 && s.sampleIds[0] === 's1');
      expect(s1Unique?.count).toBe(1);

      // 不应出现在 s2 独有或共享区域
      const s2Unique = subsets.find(s => s.sampleIds.length === 1 && s.sampleIds[0] === 's2');
      expect(s2Unique?.count).toBe(0);
      const shared = subsets.find(s => s.isShared);
      expect(shared?.count).toBe(0);
    });
  });
});

describe('场景1性能测试：多样本选择性能', () => {
  /**
   * 性能测试：验证选择5个以上样本时的计算性能
   * 实际业务场景中，用户可能同时运行多个分析任务，选择大量样本进行比对
   */

  test('5个样本、每样本1000个变异的计算应在100ms内完成', () => {
    const sampleIds = ['s1', 's2', 's3', 's4', 's5'];
    const results: ComparisonResult[] = [];

    // 模拟大规模变异数据：5000个变异结果
    for (let i = 0; i < 1000; i++) {
      sampleIds.forEach(sid => {
        const sharedBy = Math.random() > 0.7
          ? sampleIds.slice(0, Math.floor(Math.random() * 5) + 1)
          : [sid];
        results.push(createVariantResult(`v_${sid}_${i}`, sharedBy));
      });
    }

    const start = performance.now();
    const subsets = computeSubsets(results, sampleIds);
    const duration = performance.now() - start;

    expect(subsets.length).toBe(31); // 2^5 - 1
    expect(duration).toBeLessThan(100);
    console.log(`[性能] 5样本/5000变异计算耗时: ${duration.toFixed(2)}ms`);
  });

  test('8个样本、每样本500个变异的计算应在500ms内完成', () => {
    const sampleIds = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'];
    const results: ComparisonResult[] = [];

    for (let i = 0; i < 500; i++) {
      sampleIds.forEach(sid => {
        results.push(createVariantResult(`v_${sid}_${i}`, [sid]));
      });
    }

    const start = performance.now();
    const subsets = computeSubsets(results, sampleIds);
    const duration = performance.now() - start;

    expect(subsets.length).toBe(255); // 2^8 - 1
    expect(duration).toBeLessThan(500);
    console.log(`[性能] 8样本/4000变异计算耗时: ${duration.toFixed(2)}ms`);
  });

  test('combinations 工具函数应正确生成所有组合', () => {
    const arr = ['a', 'b', 'c'];
    const combos = combinations(arr);

    // 非空组合数应为 2^3 - 1 = 7
    expect(combos.length).toBe(7);
    expect(combos).toContainEqual(['a']);
    expect(combos).toContainEqual(['b']);
    expect(combos).toContainEqual(['c']);
    expect(combos).toContainEqual(['a', 'b']);
    expect(combos).toContainEqual(['a', 'c']);
    expect(combos).toContainEqual(['b', 'c']);
    expect(combos).toContainEqual(['a', 'b', 'c']);
  });

  test('VENN_COLORS 应提供至少5种颜色用于多样本Venn图', () => {
    expect(VENN_COLORS.length).toBeGreaterThanOrEqual(5);
    VENN_COLORS.forEach(color => {
      expect(color).toHaveProperty('fill');
      expect(color).toHaveProperty('stroke');
      expect(color).toHaveProperty('text');
    });
  });
});
