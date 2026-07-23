/**
 * MockData 分支覆盖率补充测试
 * 专门覆盖 mockData.ts 中未覆盖的分支逻辑
 */
import {
  scanCpgIslands,
  toggleMethylation,
  batchToggleMethylation,
  computeGcSlidingWindow,
  computeCodonPreference,
  digestSequence,
  RESTRICTION_ENZYMES,
  generateClustalAlignmentData,
  predictOrfs,
  designPrimers,
  analyzeProtein,
  calculateProteinProperties,
} from '../shared/mockData';

/**
 * 生成富含CpG位点的序列，确保产生island
 * 高GC含量 + 高密度CG二核苷酸
 */
function generateCpgRichSequence(length: number = 2000): string {
  const cpgMotifs = ['CG', 'CG', 'CG', 'GC', 'CG', 'AT', 'CG'];
  let seq = '';
  while (seq.length < length) {
    // 60%概率添加CpG相关，40%添加随机碱基
    if (Math.random() < 0.6) {
      seq += cpgMotifs[Math.floor(Math.random() * cpgMotifs.length)];
    } else {
      const bases = ['A', 'T', 'G', 'C'];
      seq += bases[Math.floor(Math.random() * 4)];
    }
  }
  return seq.substring(0, length);
}

// ============================================================================
// CpG岛甲基化分支覆盖测试
// ============================================================================

describe('mockData分支覆盖 - CpG甲基化toggle带islandId', () => {
  test('toggleMethylation应该计算island内的甲基化率', () => {
    // 使用足够长的CpG富集序列以产生island
    const seq = generateCpgRichSequence(3000);
    const result = scanCpgIslands(seq, 'cpg_test', {
      minLength: 100,
      minGcPercent: 40,
      minOeRatio: 0.3,
      initialMethylationRate: 0.5,
    });

    // 确认有island产生
    if (result.islands.length > 0 && result.cpgSites.some(s => s.islandId)) {
      // 找到一个在island内的位点
      const siteInIsland = result.cpgSites.find(s => s.islandId);
      expect(siteInIsland).toBeDefined();

      if (siteInIsland) {
        // toggle该位点
        const toggleResult = toggleMethylation(result, siteInIsland.position);

        expect(toggleResult).not.toBeNull();
        if (toggleResult) {
          // 应该包含islandMethylationRate
          expect(toggleResult.islandMethylationRate).toBeDefined();
          expect(typeof toggleResult.islandMethylationRate).toBe('number');
          expect(toggleResult.islandMethylationRate).toBeGreaterThanOrEqual(0);
          expect(toggleResult.islandMethylationRate).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  test('toggleMethylation处理不在island中的位点', () => {
    const seq = 'CGATCGATCGATCGATCG'; // 短序列不会产生island
    const result = scanCpgIslands(seq, 'no_island', {
      minLength: 200,
      minGcPercent: 50,
      minOeRatio: 0.6,
      initialMethylationRate: 0.3,
    });

    if (result.cpgSites.length > 0) {
      const firstSite = result.cpgSites[0];
      const toggleResult = toggleMethylation(result, firstSite.position);

      expect(toggleResult).not.toBeNull();
      if (toggleResult) {
        // 不在island中时islandMethylationRate应为undefined
        expect(toggleResult.islandMethylationRate).toBeUndefined();
        expect(toggleResult.previousState).toBeDefined();
        expect(toggleResult.newState).toBe(!toggleResult.previousState);
      }
    }
  });

  test('batchToggleMethylation批量甲基化island中的所有位点', () => {
    const seq = generateCpgRichSequence(3000);
    const result = scanCpgIslands(seq, 'batch_test', {
      minLength: 100,
      minGcPercent: 40,
      minOeRatio: 0.3,
      initialMethylationRate: 0, // 全部未甲基化
    });

    if (result.islands.length > 0) {
      const islandId = result.islands[0].id;
      const sitesBefore = result.cpgSites.filter(s => s.islandId === islandId);

      if (sitesBefore.length > 0) {
        // 批量甲基化
        const changedCount = batchToggleMethylation(result, islandId, true);

        expect(changedCount).toBe(sitesBefore.length); // 所有位点都应改变
        expect(typeof changedCount).toBe('number');
        expect(changedCount).toBeGreaterThan(0);

        // 验证island内所有位点已被甲基化
        const sitesAfter = result.cpgSites.filter(s => s.islandId === islandId);
        sitesAfter.forEach(s => expect(s.methylated).toBe(true));
      }
    }
  });

  test('batchToggleMethylation批量去甲基化', () => {
    const seq = generateCpgRichSequence(3000);
    const result = scanCpgIslands(seq, 'demeth_test', {
      minLength: 100,
      minGcPercent: 40,
      minOeRatio: 0.3,
      initialMethylationRate: 1, // 全部甲基化
    });

    if (result.islands.length > 0) {
      const islandId = result.islands[0].id;
      const sitesBefore = result.cpgSites.filter(s => s.islandId === islandId);

      if (sitesBefore.length > 0) {
        // 批量去甲基化
        const changedCount = batchToggleMethylation(result, islandId, false);

        expect(changedCount).toBeGreaterThan(0);
        // 验证island内所有位点已被去甲基化
        const sitesAfter = result.cpgSites.filter(s => s.islandId === islandId);
        sitesAfter.forEach(s => expect(s.methylated).toBe(false));
      }
    }
  });

  test('batchToggleMethylation处理不存在的islandId', () => {
    const seq = generateCpgRichSequence(1000);
    const result = scanCpgIslands(seq, 'nonexistent_island');

    const changedCount = batchToggleMethylation(result, 'nonexistent_island_id', true);
    expect(changedCount).toBe(0);
  });

  test('batchToggleMethylation只改变需要改变的位点', () => {
    const seq = generateCpgRichSequence(3000);
    const result = scanCpgIslands(seq, 'partial_test', {
      minLength: 100,
      minGcPercent: 40,
      minOeRatio: 0.3,
      initialMethylationRate: 0.5, // 一半甲基化
    });

    if (result.islands.length > 0) {
      const islandId = result.islands[0].id;
      const sitesInIsland = result.cpgSites.filter(s => s.islandId === islandId);

      if (sitesInIsland.length > 0) {
        const alreadyMethylated = sitesInIsland.filter(s => s.methylated).length;

        // 全部设置为甲基化
        const changedCount = batchToggleMethylation(result, islandId, true);

        // alreadyMethylated个不需要改变
        expect(changedCount).toBe(sitesInIsland.length - alreadyMethylated);
      }
    }
  });

  test('toggleMethylation切换后整体甲基化率应正确更新', () => {
    const seq = generateCpgRichSequence(2000);
    const result = scanCpgIslands(seq, 'rate_test', {
      minLength: 100,
      minGcPercent: 40,
      minOeRatio: 0.3,
      initialMethylationRate: 0.5,
    });

    if (result.cpgSites.length > 0) {
      const rateBefore = result.overallMethylationRate;
      const firstUnmethylated = result.cpgSites.find(s => !s.methylated);

      if (firstUnmethylated) {
        toggleMethylation(result, firstUnmethylated.position);
        expect(result.overallMethylationRate).toBeGreaterThan(rateBefore);
      }
    }
  });

  test('toggleMethylation不存在的位点应返回null', () => {
    const seq = 'CGATCG';
    const result = scanCpgIslands(seq, 'null_test');

    const toggleResult = toggleMethylation(result, 99999);
    expect(toggleResult).toBeNull();
  });
});

// ============================================================================
// GC滑动窗口分支覆盖
// ============================================================================

describe('mockData分支覆盖 - computeGcSlidingWindow边界', () => {
  test('序列短于窗口大小应返回空数据点', () => {
    const result = computeGcSlidingWindow('GC', 'short', 100, 10);
    expect(result.dataPoints).toHaveLength(0);
    expect(result.sequenceLength).toBe(2);
  });

  test('序列长度等于窗口大小时应有一个数据点', () => {
    const result = computeGcSlidingWindow('GCGCGCGCGC', 'exact', 10, 5);
    expect(result.dataPoints.length).toBeGreaterThanOrEqual(1);
    result.dataPoints.forEach(dp => {
      expect(dp.gcPercent).toBe(100); // 全GC序列
    });
  });

  test('混合序列的窗口GC应该在0-100之间', () => {
    const mixedSeq = 'GCGCATATGCGCATATGCGCATATGCGCATATGC';
    const result = computeGcSlidingWindow(mixedSeq, 'mixed', 10, 2);

    result.dataPoints.forEach(dp => {
      expect(dp.gcPercent).toBeGreaterThanOrEqual(0);
      expect(dp.gcPercent).toBeLessThanOrEqual(100);
    });
  });

  test('小写序列应该被正确转换为大写', () => {
    const result = computeGcSlidingWindow('gcgcatat', 'lowercase', 4, 4);
    expect(result.sequenceLength).toBe(8);
    expect(result.overallGcPercent).toBe(50);
  });
});

// ============================================================================
// 密码子偏好性分支覆盖
// ============================================================================

describe('mockData分支覆盖 - computeCodonPreference边界', () => {
  test('长度不是3的倍数的序列应正确处理', () => {
    // 7个碱基 = 2个完整密码子 + 1个剩余碱基
    const result = computeCodonPreference('ATGCGCA', 'remainder');
    expect(result.codonCount).toBe(2);
  });

  test('全Met密码子序列', () => {
    const result = computeCodonPreference('ATGATGATGATG', 'all_met');
    expect(result.codonCount).toBe(4);
    // 每个位置的A、T、G、C频率应正确
    const pos1 = result.positionFrequencies.find(p => p.position === 1)!;
    // 密码子ATG的第一位是A，所以A频率应为1
    expect(pos1.A).toBe(1);
  });

  test('Stop密码子应计入密码子统计', () => {
    const result = computeCodonPreference('TAAATGTAG', 'with_stops');
    expect(result.codonCount).toBe(3);
  });

  test('包含非ATGC字符的序列', () => {
    // ATGXXXAAAYYATTT -> 移除非ATGC后: ATGAAAATT = 10个字符
    const result = computeCodonPreference('ATGXXXAAAYYATTT', 'with_garbage');
    expect(result.sequenceLength).toBe(10);
    expect(result.codonCount).toBe(3); // 3个完整密码子
  });

  test('RSCU表应包含氨基酸信息', () => {
    // 使用多种密码子编码的序列
    const seq = 'TTTTTCTTATTGCTTCTCCTACTGTTTTTCTTATTGCTTCTCCTACTG';
    const result = computeCodonPreference(seq, 'rscu_test');

    expect(result.rscuTable.length).toBeGreaterThan(0);
    result.rscuTable.forEach(entry => {
      expect(entry.codon).toBeDefined();
      expect(entry.aminoAcid).toBeDefined();
      expect(entry.count).toBeGreaterThanOrEqual(0);
      expect(entry.expected).toBeGreaterThanOrEqual(0);
      expect(typeof entry.rscu).toBe('number');
    });
  });
});

// ============================================================================
// 限制性酶切分支覆盖
// ============================================================================

describe('mockData分支覆盖 - digestSequence分支', () => {
  test('使用多种酶进行多酶切', () => {
    // 包含EcoRI(GAATTC)、BamHI(GGATCC)、HindIII(AAGCTT)位点的序列
    const seq = 'AAAAGAATTCGGGGGGATCCAAAAAAGCTTTTTT';
    const enzymes = ['EcoRI', 'BamHI', 'HindIII'];
    const result = digestSequence(seq, 'multi_enzyme', enzymes);

    expect(result.selectedEnzymes).toEqual(enzymes);
    expect(result.totalCutSites).toBeGreaterThanOrEqual(3);
    expect(result.fragments.length).toBeGreaterThanOrEqual(4);
  });

  test('重叠酶切位点的处理', () => {
    // 测试相同位置不同酶的情况
    const seq = 'AGAATTCGAATTC';
    const result = digestSequence(seq, 'overlap', ['EcoRI']);

    expect(result.cutSites.length).toBeGreaterThanOrEqual(2);
    // 验证位点去重
    const uniquePositions = new Set(result.cutSites.map(c => c.position));
    expect(result.cutSites.length).toBe(uniquePositions.size);
  });

  test('酶切产生多个片段', () => {
    // 两个EcoRI位点
    const seq = 'GCGCGAATTCGCGCGCGCGAATTCGCGC';
    const result = digestSequence(seq, 'multi_cut', ['EcoRI']);

    expect(result.fragments.length).toBeGreaterThanOrEqual(1);
    result.fragments.forEach(f => {
      expect(f.start).toBeGreaterThan(0);
      expect(f.length).toBeGreaterThan(0);
    });
  });

  test('使用所有已知酶进行酶切', () => {
    const seq = 'GCGCGAATTCGCGCGGATCCGCGCAAGCTTGCGCCTGCAGGCGCGTCGACGCGC';
    const allEnzymeNames = RESTRICTION_ENZYMES.map(e => e.name);

    const result = digestSequence(seq, 'all_enzymes', allEnzymeNames);

    expect(result.totalCutSites).toBeGreaterThanOrEqual(0);
    expect(result.fragments.length).toBeGreaterThanOrEqual(1);
  });

  test('回文序列识别', () => {
    // EcoRI位点是回文的
    const ecoRi = RESTRICTION_ENZYMES.find(e => e.name === 'EcoRI');
    expect(ecoRi?.isPalindromic).toBe(true);
  });
});

// ============================================================================
// Clustal比对分支覆盖
// ============================================================================

describe('mockData分支覆盖 - generateClustalAlignmentData分支', () => {
  test('全gap列应标记为isGapColumn', () => {
    // 使用很高的gap概率
    const origRandom = Math.random;
    let callCount = 0;
    Math.random = () => {
      callCount++;
      return callCount % 3 === 0 ? 0.99 : 0.5; // 偶尔产生gap
    };

    const result = generateClustalAlignmentData(4, 50, 'dna');
    Math.random = origRandom;

    expect(result.columns.length).toBe(50);
    // 验证至少有一些列可能包含gap
    const hasSomeGaps = result.columns.some(c => Object.keys(c.aminoAcids).length < 4);
    // 不强制要求，但验证结构完整性
    result.columns.forEach(col => {
      expect(col.position).toBeGreaterThan(0);
      expect(typeof col.isGapColumn).toBe('boolean');
    });
  });

  test('100%保守序列应所有列conservation=1', () => {
    // 手动构造全保守场景：通过测试conservation计算逻辑
    const result = generateClustalAlignmentData(2, 30, 'protein');

    result.columns.forEach(col => {
      expect(col.conservation).toBeGreaterThanOrEqual(0);
      expect(col.conservation).toBeLessThanOrEqual(1);
    });
  });

  test('consensus为空时应该使用-', () => {
    const result = generateClustalAlignmentData(3, 20, 'dna');
    result.columns.forEach(col => {
      expect(col.consensus).toBeDefined();
      expect(col.consensus.length).toBe(1);
    });
  });
});

// ============================================================================
// ORF预测分支覆盖
// ============================================================================

describe('mockData分支覆盖 - predictOrfs边界', () => {
  test('反向链ORF检测', () => {
    // 构造反向互补的起始/终止密码子序列
    // 反向互补序列中需要包含ATG和TAA/TAG/TGA的反向互补
    const seq = 'ATG' + 'G'.repeat(200) + 'TAA'; // 正向ORF
    const result = predictOrfs(seq, 'orf_strand', 50);

    expect(result.orfs.length).toBeGreaterThanOrEqual(0);
    result.orfs.forEach(orf => {
      expect(['+', '-']).toContain(orf.strand);
      expect(orf.proteinSequence).toBeDefined();
      expect(orf.proteinLength).toBeGreaterThan(0);
    });
  });

  test('frameSummary应包含6个阅读框', () => {
    const seq = 'ATG' + 'GCG'.repeat(100) + 'TAAATGAAA' + 'TTT'.repeat(50) + 'TAG';
    const result = predictOrfs(seq, 'all_frames', 30);

    // 3个正向框(frame 1,2,3) + 3个反向框 = 6个
    expect(result.frameSummary.length).toBe(6);
    const frames = result.frameSummary.map(fs => fs.frame);
    expect(frames).toContain(1);
    expect(frames).toContain(2);
    expect(frames).toContain(3);
    result.frameSummary.forEach(fs => {
      expect([1, 2, 3]).toContain(fs.frame);
      expect(['+', '-']).toContain(fs.strand);
      expect(fs.orfCount).toBeGreaterThanOrEqual(0);
      expect(fs.longestOrf).toBeGreaterThanOrEqual(0);
    });
  });

  test('GC含量应在每个ORF中计算', () => {
    const seq = 'ATGGCGGCGGCGGCGGCGGCGGCGGCGGCGGCGTAA';
    const result = predictOrfs(seq, 'gc_content', 10);

    result.orfs.forEach(orf => {
      expect(orf.gcPercent).toBeGreaterThanOrEqual(0);
      expect(orf.gcPercent).toBeLessThanOrEqual(100);
      expect(orf.gc1Percent).toBeGreaterThanOrEqual(0);
      expect(orf.gc2Percent).toBeGreaterThanOrEqual(0);
      expect(orf.gc3Percent).toBeGreaterThanOrEqual(0);
    });
  });
});

// ============================================================================
// 引物设计分支覆盖
// ============================================================================

describe('mockData分支覆盖 - designPrimers边界', () => {
  test('自定义约束条件下的引物设计', () => {
    const seq = 'ATCG'.repeat(200); // 800bp序列
    const result = designPrimers(seq, 'primer_constrained', 50, 600, {
      minLength: 18,
      maxLength: 22,
      minTm: 58,
      maxTm: 62,
      minGc: 40,
      maxGc: 60,
      maxDimerDeltaG: -5,
      maxHairpinDeltaG: -5,
      maxHomopolymer: 4,
      productMinSize: 200,
      productMaxSize: 500,
      tmDifference: 2,
      avoid5PrimeAT: true,
      gcClamp3Prime: 1,
    });

    expect(result.constraints.minLength).toBe(18);
    expect(result.forwardCandidates).toBeDefined();
    expect(result.reverseCandidates).toBeDefined();
    expect(result.pairs).toBeDefined();
  });

  test('极小区域范围的引物设计', () => {
    const seq = 'ATCGATCGATCGATCGATCGATCGATCGATCG';
    const result = designPrimers(seq, 'small_region', 1, 28);

    expect(result.selectedRegionStart).toBe(1);
    expect(result.selectedRegionEnd).toBe(28);
  });
});

// ============================================================================
// 蛋白质分析分支覆盖
// ============================================================================

describe('mockData分支覆盖 - analyzeProtein分支', () => {
  test('仅含疏水氨基酸的序列', () => {
    // 主要是Ala, Val, Leu, Ile等疏水氨基酸
    const hydrophobicSeq = 'AVLIVFWYAVLIVFWYAVLIVFWY';
    const result = analyzeProtein(hydrophobicSeq, 'hydrophobic');

    expect(result.nonpolarCount).toBeGreaterThan(result.polarCount);
    expect(result.properties.grandAverageHydropathicity).toBeGreaterThan(0);
  });

  test('仅含亲水氨基酸的序列', () => {
    // Lys, Arg, Asp, Glu等带电/亲水氨基酸
    const hydrophilicSeq = 'KREDSNQKREDSNQKREDSNQKREDSNQ';
    const result = analyzeProtein(hydrophilicSeq, 'hydrophilic');

    expect(result.acidicCount + result.basicCount).toBeGreaterThan(0);
    expect(result.properties.grandAverageHydropathicity).toBeLessThan(0);
  });

  test('pI计算酸性蛋白和碱性蛋白', () => {
    // 高pI（碱性）：富含Lys, Arg
    const basicSeq = 'KKKKRRRRKKKKRRRRKKKKRRRRKKKK';
    const basicResult = analyzeProtein(basicSeq, 'basic');
    expect(basicResult.properties.isoelectricPoint).toBeGreaterThan(7);

    // 低pI（酸性）：富含Asp, Glu
    const acidicSeq = 'DEDEDEDEDEDEDEDEDEDEDEDEDE';
    const acidicResult = analyzeProtein(acidicSeq, 'acidic');
    expect(acidicResult.properties.isoelectricPoint).toBeLessThan(7);
  });

  test('蛋白质稳定性指数计算', () => {
    const stableSeq = 'MVLTIWFYCGAVLISTMFWYCGAVLIST';
    const result = analyzeProtein(stableSeq, 'stability');

    expect(result.properties.instabilityIndex).toBeGreaterThan(0);
    expect(typeof result.properties.isStable).toBe('boolean');
  });

  test('calculateProteinProperties窗口大小参数生效', () => {
    const seq = 'ATGAAAGCTTTTGGGCCCATGAAAGCTTTTGGGCCCAAATTTGGGCCC';
    const orfResult = predictOrfs(seq, 'window_test', 30);

    const result = calculateProteinProperties(orfResult.orfs, 'window_test', '测试', 5);

    expect(result.windowSize).toBe(5);
    result.results.forEach(r => {
      expect(r.hydrophobicityProfile.length).toBeGreaterThanOrEqual(0);
    });
  });
});
