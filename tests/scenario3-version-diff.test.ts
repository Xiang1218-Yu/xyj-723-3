/**
 * 测试场景3：报告生成系统版本差异对比功能
 *
 * 业务场景：检查报告生成系统在处理包含多步骤分析的历史记录时，
 * 版本差异对比功能是否能正确显示参数变更。
 *
 * 测试覆盖：
 * - computeStepDiffs 步骤差异检测
 * - computeParameterDiffs 参数差异检测
 * - computeSampleDiffs 样本差异检测
 * - computeVersionDiff 完整版本对比
 * - 多步骤分析流程的参数变更追踪
 */
import {
  computeStepDiffs,
  computeParameterDiffs,
  computeSampleDiffs,
  computeVersionDiff,
  type StepDiffItem,
  type ParameterDiffItem,
  type VersionDiffResult,
} from '../src/utils/diffUtils';
import type { AnalysisStep, AnalysisVersionHistory } from '../shared/types';

/**
 * 辅助函数：创建测试用分析步骤
 */
function createStep(
  stepId: string,
  stepName: string,
  toolId: string,
  parameters: Record<string, string | number | boolean> = {}
): AnalysisStep {
  return {
    stepId,
    stepName,
    toolId: toolId as AnalysisStep['toolId'],
    toolVersion: '1.0.0',
    parameters,
    startTime: '2024-01-01T00:00:00Z',
    endTime: '2024-01-01T01:00:00Z',
    status: 'completed',
    inputFileIds: [],
    outputFileIds: [],
    log: '',
  };
}

/**
 * 辅助函数：创建版本历史记录
 */
function createVersion(
  version: number,
  steps: AnalysisStep[],
  sampleIds: string[],
  parameters: Record<string, unknown> = {}
): AnalysisVersionHistory {
  return {
    version,
    timestamp: new Date(2024, 0, version).toISOString(),
    changedBy: 'user_001',
    description: `版本 ${version}`,
    steps,
    parametersSnapshot: parameters,
    sampleIds,
  };
}

describe('场景3：版本差异对比功能', () => {
  describe('参数差异检测：computeParameterDiffs', () => {
    test('应检测到新增参数', () => {
      const oldParams = { threads: 4 };
      const newParams = { threads: 4, memory: '8GB' };

      const diffs = computeParameterDiffs(oldParams, newParams);
      const added = diffs.find(d => d.key === 'memory');

      expect(added?.type).toBe('added');
      expect(added?.newValue).toBe('8GB');
      expect(added?.oldValue).toBeUndefined();
    });

    test('应检测到删除的参数', () => {
      const oldParams = { threads: 4, tempDir: '/tmp' };
      const newParams = { threads: 4 };

      const diffs = computeParameterDiffs(oldParams, newParams);
      const removed = diffs.find(d => d.key === 'tempDir');

      expect(removed?.type).toBe('removed');
      expect(removed?.oldValue).toBe('/tmp');
    });

    test('应检测到修改的参数', () => {
      const oldParams = { threads: 4, quality: 20 };
      const newParams = { threads: 8, quality: 30 };

      const diffs = computeParameterDiffs(oldParams, newParams);
      const threadsDiff = diffs.find(d => d.key === 'threads');
      const qualityDiff = diffs.find(d => d.key === 'quality');

      expect(threadsDiff?.type).toBe('modified');
      expect(threadsDiff?.oldValue).toBe(4);
      expect(threadsDiff?.newValue).toBe(8);

      expect(qualityDiff?.type).toBe('modified');
      expect(qualityDiff?.oldValue).toBe(20);
      expect(qualityDiff?.newValue).toBe(30);
    });

    test('未改变的参数应标记为unchanged', () => {
      const oldParams = { threads: 4, reference: 'hg38' };
      const newParams = { threads: 4, reference: 'hg38' };

      const diffs = computeParameterDiffs(oldParams, newParams);
      expect(diffs.every(d => d.type === 'unchanged')).toBe(true);
    });

    test('应正确处理布尔值参数变化', () => {
      const oldParams = { deduplicate: false, markDuplicates: true };
      const newParams = { deduplicate: true, markDuplicates: true };

      const diffs = computeParameterDiffs(oldParams, newParams);
      const dedupDiff = diffs.find(d => d.key === 'deduplicate');
      expect(dedupDiff?.type).toBe('modified');
      expect(dedupDiff?.oldValue).toBe(false);
      expect(dedupDiff?.newValue).toBe(true);
    });

    test('结果应按key字母顺序排序', () => {
      const oldParams = { zebra: 1, apple: 2, mango: 3 };
      const newParams = { zebra: 1, apple: 2, mango: 3 };

      const diffs = computeParameterDiffs(oldParams, newParams);
      for (let i = 1; i < diffs.length; i++) {
        expect(diffs[i].key >= diffs[i - 1].key).toBe(true);
      }
    });
  });

  describe('步骤差异检测：computeStepDiffs', () => {
    test('应检测到新增步骤', () => {
      const oldSteps = [createStep('s1', '质量控制', 'fastqc')];
      const newSteps = [
        createStep('s1', '质量控制', 'fastqc'),
        createStep('s2', '序列比对', 'bwa'),
      ];

      const diffs = computeStepDiffs(oldSteps, newSteps);
      const added = diffs.find(d => d.stepId === 's2');

      expect(added?.type).toBe('added');
      expect(added?.newStep).toBeDefined();
      expect(added?.oldStep).toBeUndefined();
    });

    test('应检测到删除的步骤', () => {
      const oldSteps = [
        createStep('s1', '质量控制', 'fastqc'),
        createStep('s2', '序列比对', 'bwa'),
      ];
      const newSteps = [createStep('s1', '质量控制', 'fastqc')];

      const diffs = computeStepDiffs(oldSteps, newSteps);
      const removed = diffs.find(d => d.stepId === 's2');

      expect(removed?.type).toBe('removed');
      expect(removed?.oldStep).toBeDefined();
    });

    test('应检测到步骤参数修改', () => {
      const oldSteps = [
        createStep('s1', '比对', 'bwa', { threads: 4, minSeedLength: 19 }),
      ];
      const newSteps = [
        createStep('s1', '比对', 'bwa', { threads: 8, minSeedLength: 23 }),
      ];

      const diffs = computeStepDiffs(oldSteps, newSteps);
      const modified = diffs.find(d => d.stepId === 's1');

      expect(modified?.type).toBe('modified');
      expect(modified?.parameterDiffs.some(p => p.key === 'threads' && p.type === 'modified')).toBe(true);
      expect(modified?.parameterDiffs.some(p => p.key === 'minSeedLength' && p.type === 'modified')).toBe(true);
    });

    test('未改变的步骤应标记为unchanged', () => {
      const steps = [createStep('s1', 'QC', 'fastqc', { threads: 4 })];
      const diffs = computeStepDiffs(steps, [...steps]);

      expect(diffs[0].type).toBe('unchanged');
      expect(diffs[0].parameterDiffs.every(p => p.type === 'unchanged')).toBe(true);
    });

    test('多步骤分析流程的所有变更都应被检测到', () => {
      // 旧版本：QC -> BWA比对
      const oldSteps = [
        createStep('qc', '质量控制', 'fastqc', { threads: 2 }),
        createStep('align', '序列比对', 'bwa', { threads: 4, mismatchPenalty: 6 }),
      ];

      // 新版本：QC -> BWA比对(参数变) -> GATK变异检测(新增)
      const newSteps = [
        createStep('qc', '质量控制', 'fastqc', { threads: 4 }),
        createStep('align', '序列比对', 'bwa', { threads: 8, mismatchPenalty: 4 }),
        createStep('variant', '变异检测', 'gatk', { minBaseQuality: 20 }),
      ];

      const diffs = computeStepDiffs(oldSteps, newSteps);

      // QC步骤参数改变
      const qcDiff = diffs.find(d => d.stepId === 'qc');
      expect(qcDiff?.type).toBe('modified');

      // BWA步骤参数改变
      const alignDiff = diffs.find(d => d.stepId === 'align');
      expect(alignDiff?.type).toBe('modified');
      const threadParam = alignDiff?.parameterDiffs.find(p => p.key === 'threads');
      expect(threadParam?.oldValue).toBe(4);
      expect(threadParam?.newValue).toBe(8);

      // 新增GATK步骤
      const variantDiff = diffs.find(d => d.stepId === 'variant');
      expect(variantDiff?.type).toBe('added');
    });
  });

  describe('样本差异检测：computeSampleDiffs', () => {
    test('应检测到新增样本', () => {
      const sampleNames = new Map([
        ['s1', '患者A'],
        ['s2', '患者B'],
      ]);
      const diffs = computeSampleDiffs(['s1'], ['s1', 's2'], sampleNames);
      const added = diffs.find(d => d.sampleId === 's2');
      expect(added?.type).toBe('added');
      expect(added?.sampleName).toBe('患者B');
    });

    test('应检测到移除的样本', () => {
      const sampleNames = new Map([['s1', 'A'], ['s2', 'B']]);
      const diffs = computeSampleDiffs(['s1', 's2'], ['s1'], sampleNames);
      const removed = diffs.find(d => d.sampleId === 's2');
      expect(removed?.type).toBe('removed');
    });

    test('相同的样本应标记为unchanged', () => {
      const sampleNames = new Map([['s1', 'A']]);
      const diffs = computeSampleDiffs(['s1'], ['s1'], sampleNames);
      expect(diffs[0].type).toBe('unchanged');
    });

    test('样本差异应按类型排序（added优先）', () => {
      const sampleNames = new Map([
        ['s1', 'A'], ['s2', 'B'], ['s3', 'C'],
      ]);
      const diffs = computeSampleDiffs(['s2'], ['s1', 's2', 's3'], sampleNames);

      const addedDiffs = diffs.filter(d => d.type === 'added');
      const unchangedDiffs = diffs.filter(d => d.type === 'unchanged');

      // added应在unchanged前面
      if (addedDiffs.length > 0 && unchangedDiffs.length > 0) {
        const firstAddedIdx = diffs.indexOf(addedDiffs[0]);
        const firstUnchangedIdx = diffs.indexOf(unchangedDiffs[0]);
        expect(firstAddedIdx).toBeLessThan(firstUnchangedIdx);
      }
    });
  });

  describe('完整版本对比：computeVersionDiff', () => {
    test('应生成完整的版本差异摘要', () => {
      const oldVersion = createVersion(
        1,
        [createStep('s1', 'QC', 'fastqc', { threads: 4 })],
        ['sample_001'],
        { project: 'test', priority: 'normal' }
      );

      const newVersion = createVersion(
        2,
        [
          createStep('s1', 'QC', 'fastqc', { threads: 8 }),
          createStep('s2', 'Variant Calling', 'gatk', { minQual: 30 }),
        ],
        ['sample_001', 'sample_002'],
        { project: 'test', priority: 'high', notify: true }
      );

      const sampleNames = new Map([
        ['sample_001', '患者A'],
        ['sample_002', '患者B'],
      ]);

      const result = computeVersionDiff(oldVersion, newVersion, sampleNames);

      // 验证summary统计
      expect(result.summary.stepsAdded).toBe(1);
      expect(result.summary.stepsRemoved).toBe(0);
      expect(result.summary.stepsModified).toBe(1);
      expect(result.summary.paramsChanged).toBeGreaterThanOrEqual(2);
      expect(result.summary.samplesAdded).toBe(1);
      expect(result.summary.samplesRemoved).toBe(0);

      // 验证步骤差异
      expect(result.steps).toHaveLength(2);

      // 验证全局参数差异
      expect(result.globalParameters.some(p => p.key === 'priority' && p.type === 'modified')).toBe(true);
      expect(result.globalParameters.some(p => p.key === 'notify' && p.type === 'added')).toBe(true);

      // 验证样本差异
      expect(result.samples.some(s => s.sampleId === 'sample_002' && s.type === 'added')).toBe(true);
    });

    test('两个完全相同的版本应显示无差异', () => {
      const steps = [createStep('s1', 'QC', 'fastqc')];
      const params = { threads: 4 };
      const samples = ['s1'];
      const sampleNames = new Map([['s1', 'A']]);

      const v1 = createVersion(1, steps, samples, params);
      const v2 = createVersion(2, steps, samples, params);

      const result = computeVersionDiff(v1, v2, sampleNames);

      expect(result.summary.stepsAdded).toBe(0);
      expect(result.summary.stepsRemoved).toBe(0);
      expect(result.summary.stepsModified).toBe(0);
      expect(result.summary.paramsChanged).toBe(0);
      expect(result.summary.samplesAdded).toBe(0);
      expect(result.summary.samplesRemoved).toBe(0);

      // 所有步骤应为unchanged
      expect(result.steps.every(s => s.type === 'unchanged')).toBe(true);
    });

    test('复杂多步骤分析历史的版本对比', () => {
      // 模拟一个完整的肿瘤基因组分析流程版本演进
      const v1 = createVersion(
        1,
        [
          createStep('qc', 'FastQC质量控制', 'fastqc', { threads: 4 }),
          createStep('trim', 'Trimmomatic修剪', 'bowtie2', { minLen: 36 }),
          createStep('align', 'BWA-MEM比对', 'bwa', { threads: 8, mismatchPenalty: 6 }),
          createStep('dedup', 'Picard去重', 'bowtie2', { removeDuplicates: true }),
        ],
        ['tumor_001'],
        { reference: 'hg38', platform: 'illumina' }
      );

      const v2 = createVersion(
        2,
        [
          createStep('qc', 'FastQC质量控制', 'fastqc', { threads: 8 }),
          createStep('trim', 'Trimmomatic修剪', 'bowtie2', { minLen: 50 }),
          createStep('align', 'BWA-MEM比对', 'bwa', { threads: 16, mismatchPenalty: 4 }),
          createStep('dedup', 'Picard去重', 'bowtie2', { removeDuplicates: true }),
          createStep('mutect', 'Mutect2变异检测', 'bwa', { minBaseQuality: 25 }),
          createStep('annotate', 'VEP注释', 'bowtie2', { cacheVersion: '109' }),
        ],
        ['tumor_001', 'normal_001'],
        { reference: 'hg38', platform: 'illumina', mode: 'tumor_normal' }
      );

      const sampleNames = new Map([
        ['tumor_001', '肿瘤样本'],
        ['normal_001', '正常对照'],
      ]);

      const diff = computeVersionDiff(v1, v2, sampleNames);

      // 验证摘要统计
      expect(diff.summary.stepsAdded).toBe(2);
      expect(diff.summary.stepsRemoved).toBe(0);
      expect(diff.summary.stepsModified).toBe(3); // QC, trim, align
      expect(diff.summary.samplesAdded).toBe(1);

      // 验证具体参数变更能正确显示
      const alignStep = diff.steps.find(s => s.stepId === 'align');
      expect(alignStep?.type).toBe('modified');
      const threadsParam = alignStep?.parameterDiffs.find(p => p.key === 'threads');
      expect(threadsParam?.oldValue).toBe(8);
      expect(threadsParam?.newValue).toBe(16);

      const mismatchParam = alignStep?.parameterDiffs.find(p => p.key === 'mismatchPenalty');
      expect(mismatchParam?.oldValue).toBe(6);
      expect(mismatchParam?.newValue).toBe(4);

      // 验证新增步骤
      const mutectStep = diff.steps.find(s => s.stepId === 'mutect');
      expect(mutectStep?.type).toBe('added');
      expect(mutectStep?.newStep?.stepName).toBe('Mutect2变异检测');

      // 验证全局参数变化
      expect(diff.globalParameters.some(p => p.key === 'mode' && p.type === 'added')).toBe(true);
    });

    test('步骤参数中数值0和空字符串应正确处理', () => {
      const oldSteps = [
        createStep('s1', 'test', 'bwa', { threshold: 0, filter: '' }),
      ];
      const newSteps = [
        createStep('s1', 'test', 'bwa', { threshold: 0, filter: 'PASS' }),
      ];

      const diffs = computeStepDiffs(oldSteps, newSteps);
      const filterParam = diffs[0].parameterDiffs.find(p => p.key === 'filter');
      expect(filterParam?.type).toBe('modified');
      expect(filterParam?.oldValue).toBe('');
      expect(filterParam?.newValue).toBe('PASS');

      const thresholdParam = diffs[0].parameterDiffs.find(p => p.key === 'threshold');
      expect(thresholdParam?.type).toBe('unchanged');
    });
  });
});
