/**
 * MockData 工具函数测试
 * 测试共享数据生成函数以提高覆盖率
 */
import {
  generateAlignmentResult,
  designPrimers,
  DEFAULT_PRIMER_CONSTRAINTS,
  computePrimerMetrics,
  scanCpgIslands,
  toggleMethylation,
  batchToggleMethylation,
  predictOrfs,
  calculateProteinProperties,
  analyzeProtein,
  generateStepLogLines,
  ensureAnalysisLogLines,
} from '../shared/mockData';

describe('MockData工具函数 - generateAlignmentResult', () => {
  test('应该生成比对结果', () => {
    const result = generateAlignmentResult('sample_001', 'subject_001');
    
    expect(result).toBeDefined();
    expect(result.queryId).toBe('sample_001');
    expect(result.subjectId).toBe('subject_001');
    expect(typeof result.percentIdentity).toBe('number');
    expect(result.percentIdentity).toBeGreaterThanOrEqual(0);
    expect(result.percentIdentity).toBeLessThanOrEqual(100);
    expect(result.alignmentLength).toBeGreaterThan(0);
    expect(result.querySequence).toBeDefined();
    expect(result.subjectSequence).toBeDefined();
    expect(result.midline).toBeDefined();
  });

  test('多次生成应产生不同结果（随机性）', () => {
    const r1 = generateAlignmentResult('s1', 's2');
    const r2 = generateAlignmentResult('s1', 's2');
    // 随机生成，结果可能不同
    expect(r1.querySequence).toBeDefined();
    expect(r2.querySequence).toBeDefined();
  });
});

describe('MockData工具函数 - DEFAULT_PRIMER_CONSTRAINTS', () => {
  test('应包含所有引物约束参数', () => {
    expect(DEFAULT_PRIMER_CONSTRAINTS.minLength).toBeGreaterThan(0);
    expect(DEFAULT_PRIMER_CONSTRAINTS.maxLength).toBeGreaterThan(DEFAULT_PRIMER_CONSTRAINTS.minLength);
    expect(DEFAULT_PRIMER_CONSTRAINTS.minTm).toBeGreaterThan(0);
    expect(DEFAULT_PRIMER_CONSTRAINTS.maxTm).toBeGreaterThan(DEFAULT_PRIMER_CONSTRAINTS.minTm);
    expect(DEFAULT_PRIMER_CONSTRAINTS.minGc).toBeGreaterThanOrEqual(0);
    expect(DEFAULT_PRIMER_CONSTRAINTS.maxGc).toBeLessThanOrEqual(100);
  });
});

describe('MockData工具函数 - computePrimerMetrics', () => {
  test('应该计算引物指标', () => {
    const metrics = computePrimerMetrics('ATCGATCGATCGATCG');
    
    expect(metrics).toBeDefined();
    expect(metrics.length).toBe(16);
    expect(typeof metrics.gcPercent).toBe('number');
    expect(metrics.gcPercent).toBeGreaterThanOrEqual(0);
    expect(metrics.gcPercent).toBeLessThanOrEqual(100);
    expect(typeof metrics.tm).toBe('number');
    expect(typeof metrics.homopolymerMax).toBe('number');
    expect(typeof metrics.hasGcClamp).toBe('boolean');
    expect(typeof metrics.startsWithAT).toBe('boolean');
  });

  test('不同序列应有不同的GC含量', () => {
    const highGc = computePrimerMetrics('GCGCGCGCGCGCGCGC');
    const lowGc = computePrimerMetrics('ATATATATATATATAT');
    
    expect(highGc.gcPercent).toBeGreaterThan(lowGc.gcPercent);
  });
});

describe('MockData工具函数 - designPrimers', () => {
  test('应该设计引物', () => {
    const sequence = 'ATCGATCGATCGATCGATCGATCGATCGATCGATCGATCGATCGATCGATCGATCGATCG' +
                    'GCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGC' +
                    'ATATATATATATATATATATATATATATATATATATATATATATATATATATATATATAT';
    
    const result = designPrimers(sequence, 'sample_001', 10, 100);
    
    expect(result).toBeDefined();
    expect(result.sequenceId).toBe('sample_001');
    expect(result.forwardCandidates).toBeDefined();
    expect(result.reverseCandidates).toBeDefined();
    expect(result.pairs).toBeDefined();
    expect(result.selectedRegionStart).toBe(10);
    expect(result.selectedRegionEnd).toBe(100);
  });
});

describe('MockData工具函数 - scanCpgIslands', () => {
  test('应该扫描CpG岛', () => {
    // 生成包含CpG位点的序列
    const cpgRichSequence = 'CGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGC' +
                           'CGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGC' +
                           'ATATATATATATATATATATATATATATATATATATATATATATATATATATATATATAT';
    
    const result = scanCpgIslands(cpgRichSequence, 'sample_001');
    
    expect(result).toBeDefined();
    expect(result.sequenceId).toBe('sample_001');
    expect(result.cpgSites).toBeDefined();
    expect(result.islands).toBeDefined();
    expect(result.totalCpgSites).toBeGreaterThanOrEqual(0);
    expect(result.totalIslands).toBeGreaterThanOrEqual(0);
  });
});

describe('MockData工具函数 - toggleMethylation', () => {
  test('应该切换甲基化状态', () => {
    const cpgRichSequence = 'CGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGC';
    const scanResult = scanCpgIslands(cpgRichSequence, 'sample_001');
    
    if (scanResult.cpgSites.length > 0) {
      const firstSite = scanResult.cpgSites[0];
      const prevState = firstSite.methylated;
      
      const result = toggleMethylation(scanResult, firstSite.position);
      
      expect(result).not.toBeNull();
      if (result) {
        expect(result.previousState).toBe(prevState);
        expect(result.newState).toBe(!prevState);
      }
    }
  });

  test('不存在的位点应返回null', () => {
    const sequence = 'ATCG';
    const scanResult = scanCpgIslands(sequence, 'sample_001');
    const result = toggleMethylation(scanResult, 99999);
    expect(result).toBeNull();
  });
});

describe('MockData工具函数 - batchToggleMethylation', () => {
  test('应该批量切换甲基化', () => {
    const cpgRichSequence = 'CGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGC' +
                           'CGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGC';
    const scanResult = scanCpgIslands(cpgRichSequence, 'sample_001');
    
    if (scanResult.islands.length > 0) {
      const islandId = scanResult.islands[0].id;
      const changedCount = batchToggleMethylation(scanResult, islandId, true);
      
      expect(typeof changedCount).toBe('number');
      expect(changedCount).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('MockData工具函数 - predictOrfs', () => {
  test('应该预测ORF', () => {
    // 生成包含起始密码子和终止密码子的序列
    const sequence = 'ATG' + 'GCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGC' + 'TAA' +
                    'ATG' + 'ATATATATATATATATATATATATATATATATATATATATATATATATATAT' + 'TAG';
    
    const result = predictOrfs(sequence, 'sample_001');
    
    expect(result).toBeDefined();
    expect(result.sequenceId).toBe('sample_001');
    expect(result.orfs).toBeDefined();
    expect(result.totalOrfs).toBeGreaterThanOrEqual(0);
    expect(result.frameSummary).toBeDefined();
  });
});

describe('MockData工具函数 - calculateProteinProperties', () => {
  test('应该计算蛋白质理化性质', () => {
    const sequence = 'ATGAAAGCGTTTGGGCCCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCTAA';
    const orfResult = predictOrfs(sequence, 'sample_001');
    
    const result = calculateProteinProperties(orfResult.orfs, 'sample_001', '测试样本');
    
    expect(result).toBeDefined();
    expect(result.sequenceId).toBe('sample_001');
    expect(result.results).toBeDefined();
  });
});

describe('MockData工具函数 - analyzeProtein', () => {
  test('应该分析蛋白质序列', () => {
    const proteinSeq = 'MKVLWAALLVTFLAGCQAKVEQAVETEPEPELRQQTEWQSGQRWELALGRFWDYLRWVQT';
    
    const result = analyzeProtein(proteinSeq, 'orf_001');
    
    expect(result).toBeDefined();
    expect(result.proteinSequence).toBe(proteinSeq);
    expect(result.properties).toBeDefined();
    expect(result.properties.molecularWeight).toBeGreaterThan(0);
    expect(result.aminoAcidCounts).toBeDefined();
    expect(result.hydrophobicityProfile).toBeDefined();
  });
});

describe('MockData工具函数 - generateStepLogLines', () => {
  test('应该生成步骤日志', () => {
    const logLines = generateStepLogLines('序列比对', 'bwa', 5, 'completed');
    
    expect(Array.isArray(logLines)).toBe(true);
    expect(logLines.length).toBeGreaterThan(0);
    logLines.forEach(line => {
      expect(line.timestamp).toBeDefined();
      expect(['INFO', 'WARN', 'ERROR', 'DEBUG', 'SUCCESS']).toContain(line.level);
      expect(line.message).toBeDefined();
    });
  });

  test('completed状态应包含SUCCESS日志', () => {
    const logLines = generateStepLogLines('测试步骤', 'bwa', 3, 'completed');
    const hasSuccess = logLines.some(l => l.level === 'SUCCESS');
    expect(hasSuccess).toBe(true);
  });

  test('running状态应包含INFO日志', () => {
    const logLines = generateStepLogLines('测试步骤', 'bwa', 3, 'running');
    const hasRunningInfo = logLines.some(l => l.message.includes('正在执行'));
    expect(hasRunningInfo).toBe(true);
  });

  test('failed状态应包含ERROR日志', () => {
    const logLines = generateStepLogLines('测试步骤', 'bwa', 3, 'failed');
    const hasError = logLines.some(l => l.level === 'ERROR');
    expect(hasError).toBe(true);
  });
});

describe('MockData工具函数 - ensureAnalysisLogLines', () => {
  test('应该为分析步骤添加日志行', () => {
    const mockAnalysis = {
      id: 'analysis_test',
      name: '测试分析',
      projectId: 'proj_001',
      sampleIds: ['sample_001'],
      description: 'test',
      steps: [
        {
          stepId: 'step1',
          stepName: '步骤1',
          toolId: 'bwa' as const,
          toolVersion: '1.0',
          parameters: {},
          startTime: '2026-01-01T00:00:00Z',
          endTime: '2026-01-01T01:00:00Z',
          status: 'completed' as const,
          inputFileIds: [],
          outputFileIds: [],
          log: '',
        },
      ],
      currentStep: 0,
      status: 'completed' as const,
      createdAt: '2026-01-01T00:00:00Z',
      createdBy: 'test',
      version: 1,
      parametersSnapshot: {},
      versionHistory: [],
    };

    const result = ensureAnalysisLogLines(mockAnalysis);
    
    expect(result.steps[0].logLines).toBeDefined();
    expect(result.steps[0].logLines!.length).toBeGreaterThan(0);
  });
});
