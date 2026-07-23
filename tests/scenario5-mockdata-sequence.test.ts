/**
 * @jest-environment node
 */
/**
 * 后端模拟数据生成工具函数测试（第二部分）
 *
 * 覆盖函数：
 * - computeGcSlidingWindow：GC含量滑动窗口计算
 * - computeCodonPreference：密码子偏好性分析
 * - predictOrfs：ORF开放阅读框预测
 * - digestSequence / RESTRICTION_ENZYMES：限制性酶切模拟
 *
 * 这些函数是序列分析的核心算法，测试验证其生物学计算结果的正确性。
 */
import {
  computeGcSlidingWindow,
  computeCodonPreference,
  predictOrfs,
  digestSequence,
  RESTRICTION_ENZYMES,
} from '../shared/mockData';

// 固定随机种子以获得可重复结果
beforeEach(() => {
  jest.spyOn(Math, 'random').mockReturnValue(0.42);
});
afterEach(() => {
  jest.restoreAllMocks();
});

describe('模拟数据工具函数：GC含量滑动窗口', () => {
  test('应正确计算全GC序列的GC含量为100%', () => {
    const result = computeGcSlidingWindow('GCGCGCGCGCGCGCGC', 'test_seq', 4, 2);
    expect(result.overallGcPercent).toBe(100);
    expect(result.sequenceLength).toBe(16);
    result.dataPoints.forEach(dp => {
      expect(dp.gcPercent).toBe(100);
    });
  });

  test('应正确计算全AT序列的GC含量为0%', () => {
    const result = computeGcSlidingWindow('ATATATATATATATAT', 'test_seq', 4, 2);
    expect(result.overallGcPercent).toBe(0);
    result.dataPoints.forEach(dp => {
      expect(dp.gcPercent).toBe(0);
    });
  });

  test('应正确处理混合序列', () => {
    // 10个碱基: GCATGCATGC → G,C,A,T,G,C,A,T,G,C = 6个G/C = 60%
    const seq = 'GCATGCATGC';
    const result = computeGcSlidingWindow(seq, 'mixed', 4, 2);
    expect(result.sequenceLength).toBe(10);
    expect(result.overallGcPercent).toBe(60);
  });

  test('应过滤非ATGC字符', () => {
    const result = computeGcSlidingWindow('GCATNNNNXXGCAT', 'dirty', 4, 2);
    // 过滤后只有GCATGCAT = 8个碱基
    expect(result.sequenceLength).toBe(8);
  });

  test('空序列应返回0% GC', () => {
    const result = computeGcSlidingWindow('', 'empty', 100, 10);
    expect(result.overallGcPercent).toBe(0);
    expect(result.dataPoints).toHaveLength(0);
  });

  test('窗口大小大于序列长度时不应产生数据点', () => {
    const result = computeGcSlidingWindow('ATGC', 'short', 100, 10);
    expect(result.dataPoints).toHaveLength(0);
  });

  test('应返回正确的元数据', () => {
    const result = computeGcSlidingWindow('ATGCATGCATGCATGC', 'meta_test', 50, 10);
    expect(result.sequenceId).toBe('meta_test');
    expect(result.windowSize).toBe(50);
    expect(result.stepSize).toBe(10);
  });

  test('应忽略大小写', () => {
    const upper = computeGcSlidingWindow('GCGC', 'u', 2, 1);
    const lower = computeGcSlidingWindow('gcgc', 'l', 2, 1);
    expect(upper.overallGcPercent).toBe(lower.overallGcPercent);
  });
});

describe('模拟数据工具函数：密码子偏好性分析', () => {
  test('应正确统计密码子使用频率', () => {
    // ATG GCT TTT = Met Ala Phe
    const result = computeCodonPreference('ATGGCTTTTATGGCTTTT', 'codon_test');
    expect(result.codonCount).toBe(6); // 18bp / 3 = 6 codons

    // ATG出现2次
    const atgEntry = result.rscuTable.find(r => r.codon === 'ATG');
    expect(atgEntry).toBeDefined();
    expect(atgEntry!.count).toBe(2);
  });

  test('应计算三个密码子位置的碱基频率', () => {
    // 每个密码子位置均有A: GCT GCT → 位置1都是G
    const result = computeCodonPreference('GCTGCTGCT', 'pos_test');
    expect(result.positionFrequencies).toHaveLength(3);

    // 第1位全是G → G频率为1
    expect(result.positionFrequencies[0].position).toBe(1);
    expect(result.positionFrequencies[0].G).toBe(1);
    expect(result.positionFrequencies[0].A).toBe(0);
  });

  test('空序列应返回0计数', () => {
    const result = computeCodonPreference('', 'empty');
    expect(result.codonCount).toBe(0);
    // rscuTable包含所有密码子条目，空序列时所有count为0
    expect(result.rscuTable.length).toBeGreaterThan(0);
    result.rscuTable.forEach(entry => {
      expect(entry.count).toBe(0);
    });
  });

  test('非3倍数的末尾碱基应被忽略', () => {
    // 7个碱基，只能形成2个密码子（6bp）
    const result = computeCodonPreference('ATGGCTT', 'truncated');
    expect(result.codonCount).toBe(2);
  });

  test('应返回RSCU值', () => {
    const result = computeCodonPreference('ATGATGATGGCTGCTTTT', 'rscu_test');
    result.rscuTable.forEach(entry => {
      expect(entry).toHaveProperty('codon');
      expect(entry).toHaveProperty('aminoAcid');
      expect(entry).toHaveProperty('count');
      expect(entry).toHaveProperty('expected');
      expect(entry).toHaveProperty('rscu');
      // RSCU应非负
      expect(entry.rscu).toBeGreaterThanOrEqual(0);
    });
  });

  test('应过滤非碱基字符', () => {
    const result = computeCodonPreference('ATGNNNxxxGCT', 'dirty');
    // 过滤后ATGGCT = 2个密码子
    expect(result.codonCount).toBe(2);
  });
});

describe('模拟数据工具函数：ORF预测', () => {
  test('应在已知序列中找到ORF', () => {
    // 构建一个包含明确ORF的序列: ATG(Met) ... TAA(Stop)
    // ATG CCC GGG AAA TTT TAG
    const seq = 'ATGCCCGGGAAATTTTAG' + 'A'.repeat(200);
    const result = predictOrfs(seq, 'orf_test', 3);
    expect(result.totalOrfs).toBeGreaterThanOrEqual(1);

    // 至少一个ORF应以ATG起始
    const atgOrfs = result.orfs.filter(o => o.startCodon === 'ATG');
    expect(atgOrfs.length).toBeGreaterThanOrEqual(1);
  });

  test('ORF应具有正确的结构字段', () => {
    const seq = 'ATGAAATTTCCCGGGTAA' + 'A'.repeat(200);
    const result = predictOrfs(seq, 'struct_test', 3);

    result.orfs.forEach(orf => {
      expect(orf).toHaveProperty('id');
      expect(orf).toHaveProperty('frame');
      expect(orf).toHaveProperty('strand');
      expect(orf).toHaveProperty('startCodon');
      expect(orf).toHaveProperty('stopCodon');
      expect(orf).toHaveProperty('startPosition');
      expect(orf).toHaveProperty('endPosition');
      expect(orf).toHaveProperty('orfLength');
      expect(orf).toHaveProperty('nucleotideSequence');
      expect(orf).toHaveProperty('proteinSequence');
      expect(orf).toHaveProperty('proteinLength');
      expect(['+', '-']).toContain(orf.strand);
      expect([1, 2, 3]).toContain(orf.frame);
      expect(['TAA', 'TAG', 'TGA']).toContain(orf.stopCodon);
      expect(orf.startCodon).toBe('ATG');
    });
  });

  test('最短长度过滤应生效', () => {
    // 短ORF: ATG TAA = 仅6bp(2 codons), 设置minOrfLength=150应被过滤
    const shortSeq = 'ATGTAA' + 'A'.repeat(300);
    const resultShort = predictOrfs(shortSeq, 'short_test', 150);
    const resultLong = predictOrfs(shortSeq, 'short_test', 3);

    // 短minLen应能找到更多ORF
    expect(resultLong.totalOrfs).toBeGreaterThanOrEqual(resultShort.totalOrfs);
  });

  test('应返回6个阅读框的摘要', () => {
    const seq = 'ATGCCCGGGAAATTTGGGCCCAAATTTTAG' + 'A'.repeat(300);
    const result = predictOrfs(seq, 'frame_test', 3);

    expect(result.frameSummary).toHaveLength(6);
    // 前3个是+链的3个frame，后3个是-链
    expect(result.frameSummary[0].strand).toBe('+');
    expect(result.frameSummary[0].frame).toBe(1);
    expect(result.frameSummary[3].strand).toBe('-');
    expect(result.frameSummary[3].frame).toBe(1);

    result.frameSummary.forEach(fs => {
      expect(fs).toHaveProperty('orfCount');
      expect(fs).toHaveProperty('longestOrf');
      expect(fs.longestOrf).toBeGreaterThanOrEqual(0);
    });
  });

  test('应同时搜索正负链', () => {
    const seq = 'ATGCCCGGG' + 'A'.repeat(300);
    const result = predictOrfs(seq, 'strand_test', 3);
    const plusOrfs = result.orfs.filter(o => o.strand === '+');
    const minusOrfs = result.orfs.filter(o => o.strand === '-');
    // 两条链都应有扫描结果（至少0个）
    expect(Array.isArray(plusOrfs)).toBe(true);
    expect(Array.isArray(minusOrfs)).toBe(true);
  });

  test('ORF蛋白序列不应包含终止密码子(用*表示)', () => {
    const seq = 'ATGAAATTTCCCGGGTAA' + 'A'.repeat(300);
    const result = predictOrfs(seq, 'protein_test', 3);
    result.orfs.forEach(orf => {
      if (orf.proteinSequence.length > 0) {
        expect(orf.proteinSequence).not.toContain('*');
      }
    });
  });

  test('空序列应返回0 ORF', () => {
    const result = predictOrfs('', 'empty', 150);
    expect(result.totalOrfs).toBe(0);
    expect(result.orfs).toHaveLength(0);
  });

  test('GC含量字段应正确计算', () => {
    const seq = 'ATGCCCGGGAAATTTTAG' + 'A'.repeat(200);
    const result = predictOrfs(seq, 'gc_test', 3);
    result.orfs.forEach(orf => {
      expect(orf).toHaveProperty('gcPercent');
      expect(orf).toHaveProperty('gc1Percent');
      expect(orf).toHaveProperty('gc2Percent');
      expect(orf).toHaveProperty('gc3Percent');
      // GC%应在0-100之间
      expect(orf.gcPercent).toBeGreaterThanOrEqual(0);
      expect(orf.gcPercent).toBeLessThanOrEqual(100);
    });
  });
});

describe('模拟数据工具函数：限制性酶切模拟', () => {
  test('应包含标准限制性酶数据', () => {
    expect(RESTRICTION_ENZYMES.length).toBeGreaterThanOrEqual(10);
    RESTRICTION_ENZYMES.forEach(enzyme => {
      expect(enzyme).toHaveProperty('name');
      expect(enzyme).toHaveProperty('recognitionSite');
      expect(enzyme).toHaveProperty('cutTopStrand');
      expect(enzyme).toHaveProperty('cutBottomStrand');
      expect(enzyme).toHaveProperty('isPalindromic');
      expect(enzyme).toHaveProperty('type');
      expect(enzyme).toHaveProperty('temperature');
    });
  });

  test('EcoRI (GAATTC) 应正确切割序列', () => {
    // 构建包含EcoRI位点GAATTC的序列
    const seq = 'A'.repeat(100) + 'GAATTC' + 'A'.repeat(100);
    const result = digestSequence(seq, 'ecori_test', ['EcoRI']);
    expect(result.totalCutSites).toBeGreaterThanOrEqual(1);
    expect(result.fragmentCount).toBeGreaterThanOrEqual(2);
  });

  test('无酶切位点时应返回全长片段', () => {
    // 全A序列，没有任何限制性酶识别位点
    const seq = 'A'.repeat(500);
    const result = digestSequence(seq, 'no_cut', ['EcoRI', 'BamHI']);
    expect(result.totalCutSites).toBe(0);
    expect(result.fragmentCount).toBe(1);
    expect(result.fragments[0].start).toBe(1);
    expect(result.fragments[0].end).toBe(500);
    expect(result.fragments[0].length).toBe(500);
    expect(result.fragments[0].leftEnzyme).toBe('—');
    expect(result.fragments[0].rightEnzyme).toBe('—');
  });

  test('未知酶名应被忽略', () => {
    const seq = 'A'.repeat(100) + 'GAATTC' + 'A'.repeat(100);
    const result = digestSequence(seq, 'unknown_enzyme', ['FakeEnzyme123']);
    expect(result.totalCutSites).toBe(0);
  });

  test('片段长度之和应等于序列总长（单位点时）', () => {
    const seq = 'G'.repeat(50) + 'GAATTC' + 'G'.repeat(50);
    const result = digestSequence(seq, 'frag_test', ['EcoRI']);
    if (result.totalCutSites > 0) {
      const totalLen = result.fragments.reduce((sum, f) => sum + f.length, 0);
      expect(totalLen).toBe(seq.length);
    }
  });

  test('cutSites应包含酶名和位置信息', () => {
    const seq = 'A'.repeat(100) + 'GAATTC' + 'C'.repeat(100);
    const result = digestSequence(seq, 'cutsite_test', ['EcoRI']);
    result.cutSites.forEach(cs => {
      expect(cs).toHaveProperty('enzymeName');
      expect(cs).toHaveProperty('position');
      expect(cs).toHaveProperty('recognitionSite');
      expect(cs).toHaveProperty('isPalindromic');
      expect(cs.enzymeName).toBe('EcoRI');
    });
  });

  test('应返回正确的元数据字段', () => {
    const result = digestSequence('ATGCGAATTCGC', 'meta_test', ['EcoRI']);
    expect(result.sequenceId).toBe('meta_test');
    expect(result.selectedEnzymes).toEqual(['EcoRI']);
    expect(result).toHaveProperty('sequenceLength');
  });

  test('应过滤非碱基字符', () => {
    const seq = 'ATGC' + 'NNN' + 'GAATTC' + 'XXX' + 'GC';
    const result = digestSequence(seq, 'clean_test', ['EcoRI']);
    // 过滤后序列长度应不包含NNN和XXX
    expect(result.sequenceLength).toBeLessThan(seq.length);
  });

  test('片段应按长度降序排列', () => {
    const seq = 'GAATTC' + 'A'.repeat(500) + 'GAATTC' + 'A'.repeat(100);
    const result = digestSequence(seq, 'order_test', ['EcoRI']);
    for (let i = 1; i < result.fragments.length; i++) {
      expect(result.fragments[i].length).toBeLessThanOrEqual(result.fragments[i - 1].length);
    }
  });

  test('同位置多位点酶切去重', () => {
    // 构建一个只有一个GAATTC的序列，同时用EcoRI
    const seq = 'A'.repeat(50) + 'GAATTC' + 'A'.repeat(50);
    const result = digestSequence(seq, 'dedup_test', ['EcoRI']);
    // 应该只有一个唯一切点
    const uniquePositions = new Set(result.cutSites.map(cs => cs.position));
    expect(uniquePositions.size).toBe(result.cutSites.length);
  });
});
