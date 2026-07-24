import {
  computeVersionDiff,
  computeStepDiffs,
  computeParameterDiffs,
  computeSampleDiffs,
} from '@/utils/diffUtils';
import type { AnalysisStep, AnalysisVersionHistory } from '@shared/types';

/**
 * 场景 3：报告生成系统对含多步骤分析历史记录的版本差异对比
 *
 * 业务背景：一次分析可能有多个版本（多步骤工具链 + 参数快照）。用户在报告/历史
 * 记录页面选择两个版本进行对比时，系统需要正确显示：
 *   - 步骤的新增 / 删除 / 修改；
 *   - 每个步骤内部参数的变更（改值 / 新增 / 删除）；
 *   - 全局参数与样本集合的差异；
 *   - 汇总统计数字。
 */

/** 快速构造一个分析步骤 */
function makeStep(
  stepId: string,
  parameters: Record<string, string | number | boolean>,
  stepName = stepId
): AnalysisStep {
  return {
    stepId,
    stepName,
    toolId: 'bwa' as AnalysisStep['toolId'],
    toolVersion: '1.0.0',
    parameters,
    startTime: '2026-07-01T00:00:00Z',
    endTime: '2026-07-01T01:00:00Z',
    status: 'completed',
    inputFileIds: [],
    outputFileIds: [],
    log: '',
  };
}

/** 构造版本历史对象 */
function makeVersion(
  version: number,
  steps: AnalysisStep[],
  parametersSnapshot: Record<string, unknown>,
  sampleIds: string[]
): AnalysisVersionHistory {
  return {
    version,
    timestamp: `2026-07-0${version}T00:00:00Z`,
    changedBy: 'tester',
    description: `版本 ${version}`,
    steps,
    parametersSnapshot,
    sampleIds,
  };
}

describe('场景3: 版本差异对比 - 参数变更', () => {
  describe('参数级差异 (computeParameterDiffs)', () => {
    it('应识别修改、新增、删除与未变更四种参数状态', () => {
      const oldParams = { threads: 4, minQuality: 20, legacyFlag: true };
      const newParams = { threads: 8, minQuality: 20, newFlag: 'on' };

      const diffs = computeParameterDiffs(oldParams, newParams);
      const byKey = Object.fromEntries(diffs.map((d) => [d.key, d]));

      // threads: 4 -> 8 修改
      expect(byKey.threads.type).toBe('modified');
      expect(byKey.threads.oldValue).toBe(4);
      expect(byKey.threads.newValue).toBe(8);

      // minQuality 未变
      expect(byKey.minQuality.type).toBe('unchanged');

      // legacyFlag 被删除
      expect(byKey.legacyFlag.type).toBe('removed');
      expect(byKey.legacyFlag.oldValue).toBe(true);

      // newFlag 新增
      expect(byKey.newFlag.type).toBe('added');
      expect(byKey.newFlag.newValue).toBe('on');
    });

    it('结果应按 key 字母序排序，保证 UI 展示稳定', () => {
      const diffs = computeParameterDiffs({ zeta: 1, alpha: 2 }, { zeta: 1, alpha: 3 });
      expect(diffs.map((d) => d.key)).toEqual(['alpha', 'zeta']);
    });
  });

  describe('步骤级差异 (computeStepDiffs)', () => {
    it('多步骤链中应正确标记修改/新增/删除，并保留参数变更明细', () => {
      const oldSteps = [
        makeStep('s1', { threads: 4 }),
        makeStep('s2', { minLen: 50 }),      // 将被删除
        makeStep('s3', { window: 10 }),
      ];
      const newSteps = [
        makeStep('s1', { threads: 8 }),       // 修改
        makeStep('s3', { window: 10 }),       // 不变
        makeStep('s4', { model: 'gatk' }),    // 新增
      ];

      const diffs = computeStepDiffs(oldSteps, newSteps);
      const byId = Object.fromEntries(diffs.map((d) => [d.stepId, d]));

      expect(byId.s1.type).toBe('modified');
      const threadsDiff = byId.s1.parameterDiffs.find((p) => p.key === 'threads')!;
      expect(threadsDiff.oldValue).toBe(4);
      expect(threadsDiff.newValue).toBe(8);

      expect(byId.s2.type).toBe('removed');
      expect(byId.s3.type).toBe('unchanged');
      expect(byId.s4.type).toBe('added');
    });

    it('参数完全相同的步骤应标记为 unchanged', () => {
      const steps = [makeStep('s1', { a: 1, b: 'x' })];
      const diffs = computeStepDiffs(steps, [makeStep('s1', { a: 1, b: 'x' })]);
      expect(diffs[0].type).toBe('unchanged');
    });
  });

  describe('样本集合差异 (computeSampleDiffs)', () => {
    it('应识别新增与移除的样本并附带名称', () => {
      const names = new Map([
        ['sample_001', '样本A'],
        ['sample_002', '样本B'],
        ['sample_003', '样本C'],
      ]);
      const diffs = computeSampleDiffs(['sample_001', 'sample_002'], ['sample_002', 'sample_003'], names);
      const byId = Object.fromEntries(diffs.map((d) => [d.sampleId, d]));

      expect(byId.sample_001.type).toBe('removed');
      expect(byId.sample_003.type).toBe('added');
      expect(byId.sample_003.sampleName).toBe('样本C');
      expect(byId.sample_002.type).toBe('unchanged');
    });
  });

  describe('完整版本对比 (computeVersionDiff)', () => {
    it('应聚合步骤、全局参数、样本差异并给出正确汇总', () => {
      const oldVersion = makeVersion(
        1,
        [makeStep('s1', { threads: 4 }), makeStep('s2', { minLen: 50 })],
        { referenceGenome: 'GRCh37', aligner: 'bwa' },
        ['sample_001', 'sample_002']
      );
      const newVersion = makeVersion(
        2,
        [makeStep('s1', { threads: 16 }), makeStep('s3', { model: 'deepvariant' })],
        { referenceGenome: 'GRCh38', aligner: 'bwa' },
        ['sample_002', 'sample_003']
      );
      const names = new Map([
        ['sample_001', '样本A'],
        ['sample_002', '样本B'],
        ['sample_003', '样本C'],
      ]);

      const diff = computeVersionDiff(oldVersion, newVersion, names);

      // 步骤：s1 修改、s2 删除、s3 新增
      expect(diff.summary.stepsModified).toBe(1);
      expect(diff.summary.stepsRemoved).toBe(1);
      expect(diff.summary.stepsAdded).toBe(1);

      // 全局参数：referenceGenome 从 GRCh37 -> GRCh38 变更
      expect(diff.summary.paramsChanged).toBe(1);
      const refDiff = diff.globalParameters.find((p) => p.key === 'referenceGenome')!;
      expect(refDiff.type).toBe('modified');
      expect(refDiff.oldValue).toBe('GRCh37');
      expect(refDiff.newValue).toBe('GRCh38');

      // 样本：新增 sample_003、移除 sample_001
      expect(diff.summary.samplesAdded).toBe(1);
      expect(diff.summary.samplesRemoved).toBe(1);
    });

    it('两个完全相同的版本对比应显示无任何变更', () => {
      const v = makeVersion(1, [makeStep('s1', { threads: 4 })], { ref: 'GRCh38' }, ['sample_001']);
      const same = makeVersion(2, [makeStep('s1', { threads: 4 })], { ref: 'GRCh38' }, ['sample_001']);
      const diff = computeVersionDiff(v, same, new Map());

      expect(diff.summary.stepsAdded).toBe(0);
      expect(diff.summary.stepsRemoved).toBe(0);
      expect(diff.summary.stepsModified).toBe(0);
      expect(diff.summary.paramsChanged).toBe(0);
      expect(diff.summary.samplesAdded).toBe(0);
      expect(diff.summary.samplesRemoved).toBe(0);
    });
  });
});
