/**
 * @jest-environment node
 */
/**
 * 后端模拟数据生成工具函数测试（第一部分）
 *
 * 覆盖函数：
 * - generateStepLogLines / ensureAnalysisLogLines：分析步骤日志生成
 * - generateAlignmentResult：序列比对结果生成
 * - generateBlastDotPlotData：Blast点阵图数据生成
 * - generateClustalAlignmentData：多序列比对数据生成
 * - MOCK_* 静态数据完整性验证
 *
 * 这些测试验证模拟数据生成工具函数的输出结构、数值范围、
 * 数据一致性，确保 API 返回的 mock 数据在各种场景下都是合理的。
 */
import {
  generateStepLogLines,
  ensureAnalysisLogLines,
  generateAlignmentResult,
  generateBlastDotPlotData,
  generateClustalAlignmentData,
  MOCK_PROJECTS,
  MOCK_BATCHES,
  MOCK_SAMPLES,
  MOCK_VARIANTS,
  MOCK_ANALYSES,
  MOCK_REPORTS,
} from '../shared/mockData';
import type { AnalysisRecord, AnalysisStep } from '../shared/types';

describe('模拟数据工具函数：日志生成', () => {
  describe('generateStepLogLines', () => {
    test('应为completed状态生成SUCCESS日志', () => {
      const lines = generateStepLogLines('序列比对', 'bwa', 3, 'completed');
      expect(Array.isArray(lines)).toBe(true);
      expect(lines.length).toBeGreaterThan(0);

      // 第一条应为INFO启动消息
      expect(lines[0].level).toBe('INFO');
      expect(lines[0].message).toContain('序列比对');

      // 最后一条应为SUCCESS
      const lastLine = lines[lines.length - 1];
      expect(lastLine.level).toBe('SUCCESS');
      expect(lastLine.message).toContain('步骤完成');

      // 每条日志应有合法timestamp和level
      lines.forEach(line => {
        expect(line).toHaveProperty('timestamp');
        expect(line).toHaveProperty('level');
        expect(line).toHaveProperty('message');
        expect(['INFO', 'WARN', 'ERROR', 'DEBUG', 'SUCCESS']).toContain(line.level);
      });
    });

    test('应为running状态生成进度日志而非SUCCESS', () => {
      const lines = generateStepLogLines('变异检测', 'gatk', 5, 'running');
      const lastLine = lines[lines.length - 1];
      expect(lastLine.level).toBe('INFO');
      expect(lastLine.message).toContain('正在执行中');
      // 不应出现SUCCESS或ERROR
      expect(lines.some(l => l.level === 'SUCCESS')).toBe(false);
      expect(lines.some(l => l.level === 'ERROR')).toBe(false);
    });

    test('应为failed状态生成ERROR日志', () => {
      const lines = generateStepLogLines('质控', 'fastqc', 2, 'failed');
      const lastLine = lines[lines.length - 1];
      expect(lastLine.level).toBe('ERROR');
      expect(lastLine.message).toContain('执行失败');
    });

    test('应包含所有样本的处理日志', () => {
      const sampleCount = 4;
      const lines = generateStepLogLines('比对', 'bwa', sampleCount, 'completed');
      // 应包含对每个SAMPLE_001到SAMPLE_004的处理日志
      for (let i = 1; i <= sampleCount; i++) {
        const padNum = String(i).padStart(3, '0');
        const found = lines.some(l => l.message.includes(`SAMPLE_${padNum}`));
        expect(found).toBe(true);
      }
    });

    test('日志时间戳应为有效ISO格式', () => {
      const lines = generateStepLogLines('test', 'bwa', 1, 'completed');
      lines.forEach(line => {
        // 时间戳格式应为 "YYYY-MM-DD HH:MM:SS.mmm"
        expect(line.timestamp).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3}$/);
      });
    });
  });

  describe('ensureAnalysisLogLines', () => {
    test('应为没有logLines的步骤自动生成日志', () => {
      const analysis: AnalysisRecord = {
        id: 'test_001',
        name: '测试分析',
        projectId: 'proj_001',
        sampleIds: ['sample_001', 'sample_002'],
        description: 'test',
        status: 'completed',
        createdAt: '2026-01-01T00:00:00Z',
        createdBy: 'test_user',
        version: 1,
        currentStep: 1,
        steps: [{
          stepId: 's1',
          stepName: '比对',
          toolId: 'bwa',
          toolVersion: '0.7.17',
          parameters: {},
          startTime: '2026-01-01T00:00:00Z',
          endTime: '2026-01-01T01:00:00Z',
          status: 'completed',
          inputFileIds: [],
          outputFileIds: [],
          log: 'done',
        }],
        parametersSnapshot: {},
        versionHistory: [],
      };

      const result = ensureAnalysisLogLines(analysis);
      // 步骤应有logLines了
      expect(result.steps[0].logLines).toBeDefined();
      expect(result.steps[0].logLines!.length).toBeGreaterThan(0);
    });

    test('已有logLines的步骤不应被覆盖', () => {
      const existingLines = [{ timestamp: '2026-01-01 00:00:00.000', level: 'INFO' as const, message: 'existing' }];
      const analysis: AnalysisRecord = {
        id: 'test_002',
        name: '测试',
        projectId: 'proj_001',
        sampleIds: ['sample_001'],
        description: '',
        status: 'completed',
        createdAt: '',
        createdBy: '',
        version: 1,
        currentStep: 0,
        steps: [{
          stepId: 's1',
          stepName: 'QC',
          toolId: 'bwa',
          toolVersion: '1.0',
          parameters: {},
          startTime: '',
          endTime: '',
          status: 'completed',
          inputFileIds: [],
          outputFileIds: [],
          log: '',
          logLines: existingLines,
        }],
        parametersSnapshot: {},
        versionHistory: [],
      };

      const result = ensureAnalysisLogLines(analysis);
      expect(result.steps[0].logLines).toEqual(existingLines);
    });

    test('应处理versionHistory中的步骤日志', () => {
      const analysis: AnalysisRecord = {
        id: 'test_003',
        name: '测试',
        projectId: 'proj_001',
        sampleIds: ['sample_001'],
        description: '',
        status: 'completed',
        createdAt: '',
        createdBy: '',
        version: 2,
        currentStep: 0,
        steps: [],
        parametersSnapshot: {},
        versionHistory: [{
          version: 1,
          timestamp: '',
          changedBy: '',
          description: '',
          steps: [{
            stepId: 's1',
            stepName: 'QC',
            toolId: 'bwa',
            toolVersion: '1.0',
            parameters: {},
            startTime: '',
            endTime: '',
            status: 'completed',
            inputFileIds: [],
            outputFileIds: [],
            log: '',
          }],
          parametersSnapshot: {},
          sampleIds: ['sample_001'],
        }],
      };

      const result = ensureAnalysisLogLines(analysis);
      expect(result.versionHistory).toHaveLength(1);
      expect(result.versionHistory![0].steps[0].logLines).toBeDefined();
    });

    test('无versionHistory时应返回空数组', () => {
      const analysis: AnalysisRecord = {
        id: 'test_004',
        name: '测试',
        projectId: 'proj_001',
        sampleIds: ['sample_001'],
        description: '',
        status: 'pending',
        createdAt: '',
        createdBy: '',
        version: 1,
        currentStep: 0,
        steps: [],
        parametersSnapshot: {},
        versionHistory: undefined,
      };

      const result = ensureAnalysisLogLines(analysis);
      expect(result.versionHistory).toEqual([]);
    });

    test('无sampleIds时应使用默认5个样本数', () => {
      const analysis: AnalysisRecord = {
        id: 'test_005',
        name: '测试',
        projectId: 'proj_001',
        sampleIds: [],
        description: '',
        status: 'completed',
        createdAt: '',
        createdBy: '',
        version: 1,
        currentStep: 0,
        steps: [{
          stepId: 's1',
          stepName: 'QC',
          toolId: 'bwa',
          toolVersion: '1.0',
          parameters: {},
          startTime: '',
          endTime: '',
          status: 'completed',
          inputFileIds: [],
          outputFileIds: [],
          log: '',
        }],
        parametersSnapshot: {},
        versionHistory: [],
      };

      const result = ensureAnalysisLogLines(analysis);
      expect(result.steps[0].logLines!.length).toBeGreaterThan(0);
    });
  });
});

describe('模拟数据工具函数：比对结果生成', () => {
  describe('generateAlignmentResult', () => {
    test('应返回结构完整的AlignmentResult', () => {
      const result = generateAlignmentResult('query_001', 'subject_001');

      expect(result).toHaveProperty('queryId', 'query_001');
      expect(result).toHaveProperty('subjectId', 'subject_001');
      expect(result).toHaveProperty('percentIdentity');
      expect(result).toHaveProperty('alignmentLength');
      expect(result).toHaveProperty('mismatches');
      expect(result).toHaveProperty('gapOpens');
      expect(result).toHaveProperty('queryStart');
      expect(result).toHaveProperty('queryEnd');
      expect(result).toHaveProperty('subjectStart');
      expect(result).toHaveProperty('subjectEnd');
      expect(result).toHaveProperty('eValue');
      expect(result).toHaveProperty('bitScore');
      expect(result).toHaveProperty('querySequence');
      expect(result).toHaveProperty('subjectSequence');
      expect(result).toHaveProperty('midline');
    });

    test('percentIdentity应在85-100之间', () => {
      for (let i = 0; i < 20; i++) {
        const result = generateAlignmentResult('q', 's');
        expect(result.percentIdentity).toBeGreaterThanOrEqual(85);
        expect(result.percentIdentity).toBeLessThanOrEqual(100);
      }
    });

    test('alignmentLength应在200-999之间', () => {
      for (let i = 0; i < 20; i++) {
        const result = generateAlignmentResult('q', 's');
        expect(result.alignmentLength).toBeGreaterThanOrEqual(200);
        expect(result.alignmentLength).toBeLessThan(1000);
      }
    });

    test('querySequence和subjectSequence长度应等于alignmentLength', () => {
      const result = generateAlignmentResult('q', 's');
      expect(result.querySequence.length).toBe(result.alignmentLength);
      expect(result.subjectSequence.length).toBe(result.alignmentLength);
    });

    test('序列应只包含ATCG碱基', () => {
      const result = generateAlignmentResult('q', 's');
      expect(result.querySequence).toMatch(/^[ATGC]+$/);
      expect(result.subjectSequence).toMatch(/^[ATGC]+$/);
    });

    test('midline长度应与alignmentLength一致', () => {
      const result = generateAlignmentResult('q', 's');
      expect(result.midline.length).toBe(result.alignmentLength);
    });

    test('eValue应为极小的正数(科学计数法)', () => {
      const result = generateAlignmentResult('q', 's');
      expect(result.eValue).toBeGreaterThan(0);
      expect(result.eValue).toBeLessThan(1);
    });

    test('bitScore应在100-500之间', () => {
      for (let i = 0; i < 10; i++) {
        const result = generateAlignmentResult('q', 's');
        expect(result.bitScore).toBeGreaterThanOrEqual(100);
        expect(result.bitScore).toBeLessThan(500);
      }
    });
  });

  describe('generateBlastDotPlotData', () => {
    test('应返回结构完整的点阵图数据', () => {
      const data = generateBlastDotPlotData('query_1', 'subject_1');
      expect(data).toHaveProperty('queryId', 'query_1');
      expect(data).toHaveProperty('subjectId', 'subject_1');
      expect(data).toHaveProperty('queryLength');
      expect(data).toHaveProperty('subjectLength');
      expect(data).toHaveProperty('hsps');
      expect(Array.isArray(data.hsps)).toBe(true);
    });

    test('HSP数量应在8-22之间', () => {
      for (let i = 0; i < 10; i++) {
        const data = generateBlastDotPlotData('q', 's');
        expect(data.hsps.length).toBeGreaterThanOrEqual(8);
        expect(data.hsps.length).toBeLessThanOrEqual(22);
      }
    });

    test('每个HSP应包含必要字段', () => {
      const data = generateBlastDotPlotData('q', 's');
      data.hsps.forEach(hsp => {
        expect(hsp).toHaveProperty('queryStart');
        expect(hsp).toHaveProperty('queryEnd');
        expect(hsp).toHaveProperty('subjectStart');
        expect(hsp).toHaveProperty('subjectEnd');
        expect(hsp).toHaveProperty('percentIdentity');
        expect(hsp).toHaveProperty('alignmentLength');
        expect(hsp).toHaveProperty('bitScore');
        expect(hsp).toHaveProperty('eValue');
        expect(hsp).toHaveProperty('strand');
        expect(['plus', 'minus']).toContain(hsp.strand);
      });
    });

    test('queryEnd应大于queryStart', () => {
      const data = generateBlastDotPlotData('q', 's');
      data.hsps.forEach(hsp => {
        expect(hsp.queryEnd).toBeGreaterThan(hsp.queryStart);
      });
    });
  });

  describe('generateClustalAlignmentData', () => {
    test('应返回正确的序列数和比对长度', () => {
      const data = generateClustalAlignmentData(4, 200, 'dna');
      expect(data.sequences).toHaveLength(4);
      expect(data.alignmentLength).toBe(200);
      expect(data.consensusSequence.length).toBe(200);
      expect(data.columns).toHaveLength(200);
      expect(data.conservationScores).toHaveLength(200);
    });

    test('DNA序列应只包含ATGC和-', () => {
      const data = generateClustalAlignmentData(3, 100, 'dna');
      data.sequences.forEach(seq => {
        expect(seq.sequence).toMatch(/^[ATGC-]+$/);
      });
    });

    test('蛋白质序列应只包含氨基酸和-', () => {
      const data = generateClustalAlignmentData(3, 100, 'protein');
      data.sequences.forEach(seq => {
        // 蛋白质序列应包含字母和gap
        expect(seq.sequence).toMatch(/^[A-Z-]+$/);
      });
      expect(data.consensusSequence).toMatch(/^[A-Z]+$/);
    });

    test('默认参数应返回6条序列、300长度', () => {
      const data = generateClustalAlignmentData();
      expect(data.sequences).toHaveLength(6);
      expect(data.alignmentLength).toBe(300);
    });

    test('每个column应包含保守度和一致序列', () => {
      const data = generateClustalAlignmentData(3, 50, 'dna');
      data.columns.forEach(col => {
        expect(col).toHaveProperty('position');
        expect(col).toHaveProperty('conservation');
        expect(col).toHaveProperty('consensus');
        expect(col).toHaveProperty('aminoAcids');
        expect(col).toHaveProperty('isGapColumn');
        expect(col.conservation).toBeGreaterThanOrEqual(0);
        expect(col.conservation).toBeLessThanOrEqual(1);
      });
    });

    test('序列ID和名称应正确分配', () => {
      const data = generateClustalAlignmentData(3, 100, 'dna');
      expect(data.sequences[0].id).toBe('seq_1');
      expect(data.sequences[0].name).toBe('Human');
      expect(data.sequences[1].name).toBe('Mouse');
      expect(data.sequences[2].name).toBe('Rat');
    });

    test('超过8条序列时应使用泛化名称', () => {
      const data = generateClustalAlignmentData(10, 50, 'dna');
      expect(data.sequences[8].name).toBe('Sequence_9');
      expect(data.sequences[9].name).toBe('Sequence_10');
    });
  });
});

describe('模拟数据工具函数：静态数据完整性', () => {
  test('MOCK_PROJECTS应包含有效项目数据', () => {
    expect(MOCK_PROJECTS.length).toBeGreaterThan(0);
    MOCK_PROJECTS.forEach(p => {
      expect(p.id).toMatch(/^proj_/);
      expect(p.name).toBeTruthy();
      expect(p.status).toMatch(/^(active|completed|archived)$/);
      expect(p.createdAt).toBeTruthy();
    });
  });

  test('MOCK_BATCHES应关联到有效项目', () => {
    const projectIds = new Set(MOCK_PROJECTS.map(p => p.id));
    MOCK_BATCHES.forEach(b => {
      expect(b.id).toMatch(/^batch_/);
      expect(projectIds.has(b.projectId)).toBe(true);
      expect(['processing', 'completed', 'archived']).toContain(b.status);
    });
  });

  test('MOCK_SAMPLES应包含有效DNA/RNA/蛋白质序列', () => {
    expect(MOCK_SAMPLES.length).toBeGreaterThan(0);
    MOCK_SAMPLES.forEach(s => {
      expect(s.id).toMatch(/^sample_/);
      expect(s.sequence.length).toBeGreaterThan(0);
      expect(['dna', 'rna', 'protein']).toContain(s.sequenceType);
      // DNA/RNA序列应包含碱基
      if (s.sequenceType === 'dna') {
        expect(s.sequence.toUpperCase()).toMatch(/^[ATGCN]+$/);
      }
    });
  });

  test('MOCK_VARIANTS应包含80个变异位点', () => {
    expect(MOCK_VARIANTS.length).toBe(80);
    MOCK_VARIANTS.forEach(v => {
      expect(v.id).toMatch(/^var_/);
      expect(v.chromosome).toMatch(/^chr/);
      expect(v.position).toBeGreaterThan(0);
      expect(['SNP', 'INDEL', 'INSERTION', 'DELETION', 'CNV', 'TRANSLOCATION']).toContain(v.type);
    });
  });

  test('MOCK_ANALYSES应包含有效分析记录', () => {
    expect(MOCK_ANALYSES.length).toBeGreaterThan(0);
    MOCK_ANALYSES.forEach(a => {
      expect(a.id).toMatch(/^analysis_/);
      expect(a.sampleIds.length).toBeGreaterThan(0);
      expect(['pending', 'running', 'completed', 'failed']).toContain(a.status);
    });
  });

  test('MOCK_REPORTS应包含有效报告', () => {
    expect(MOCK_REPORTS.length).toBeGreaterThan(0);
    MOCK_REPORTS.forEach(r => {
      expect(r.id).toMatch(/^report_/);
      expect(r.sections.length).toBeGreaterThan(0);
      expect(r).toHaveProperty('reproducibilityInfo');
      expect(r.reproducibilityInfo).toHaveProperty('softwareVersions');
      expect(r.reproducibilityInfo).toHaveProperty('commandLines');
    });
  });
});
