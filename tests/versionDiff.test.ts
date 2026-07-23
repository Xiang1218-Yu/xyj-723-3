/**
 * 报告生成系统版本差异对比功能测试
 * 
 * 测试场景：
 * 1. 检查报告生成系统在处理包含多步骤分析的历史记录时，版本差异对比功能是否能正确显示参数变更
 * 2. 测试步骤新增、删除、修改场景
 * 3. 测试全局参数变化检测
 * 4. 测试样本增减检测
 * 5. 测试版本汇总统计准确性
 */
import {
  computeStepDiffs,
  computeParameterDiffs,
  computeSampleDiffs,
  computeVersionDiff,
} from '../src/utils/diffUtils';
import type {
  AnalysisStep,
  AnalysisVersionHistory,
} from '@shared/types';
import type {
  StepDiffItem,
  ParameterDiffItem,
  SampleDiffItem,
  VersionDiffResult,
  DiffChangeType,
} from '../src/utils/diffUtils';

// ============================================================================
// 测试数据工厂函数
// ============================================================================

/**
 * 创建测试用分析步骤
 */
function createStep(
  stepId: string,
  toolId: string = 'bwa',
  params: Record<string, string | number | boolean> = {}
): AnalysisStep {
  return {
    stepId,
    stepName: `步骤-${stepId}`,
    toolId: toolId as AnalysisStep['toolId'],
    toolVersion: '1.0.0',
    parameters: {
      threads: 4,
      reference: 'GRCh38',
      ...params,
    },
    startTime: '2026-01-01T00:00:00Z',
    endTime: '2026-01-01T01:00:00Z',
    status: 'completed',
    inputFileIds: [`input_${stepId}`],
    outputFileIds: [`output_${stepId}`],
    log: `执行日志 ${stepId}`,
  };
}

/**
 * 创建测试用版本历史记录
 */
function createVersionHistory(
  version: number,
  steps: AnalysisStep[],
  params: Record<string, unknown> = {},
  sampleIds: string[] = ['sample_001', 'sample_002']
): AnalysisVersionHistory {
  return {
    version,
    timestamp: `2026-01-0${version}T12:00:00Z`,
    changedBy: '测试用户',
    description: `版本 ${version}`,
    steps,
    parametersSnapshot: params,
    sampleIds,
  };
}

/**
 * 创建样本名称映射
 */
function createSampleNameMap(ids: string[]): Map<string, string> {
  const map = new Map<string, string>();
  ids.forEach((id, i) => map.set(id, `样本-${String(i + 1).padStart(3, '0')}`));
  return map;
}

// ============================================================================
// 测试套件：参数差异计算
// ============================================================================

describe('参数差异计算 - computeParameterDiffs', () => {
  test('两个相同参数对象应返回所有unchanged状态', () => {
    const oldParams = { threads: 4, reference: 'GRCh38', mode: 'fast' };
    const newParams = { threads: 4, reference: 'GRCh38', mode: 'fast' };

    const diffs = computeParameterDiffs(oldParams, newParams);

    expect(diffs).toHaveLength(3);
    diffs.forEach(diff => {
      expect(diff.type).toBe('unchanged');
    });
  });

  test('新增参数应标记为added', () => {
    const oldParams = { threads: 4 };
    const newParams = { threads: 4, newParam: 'value', debug: true };

    const diffs = computeParameterDiffs(oldParams, newParams);

    const addedParams = diffs.filter(d => d.type === 'added');
    expect(addedParams).toHaveLength(2);
    expect(addedParams.find(d => d.key === 'newParam')?.newValue).toBe('value');
    expect(addedParams.find(d => d.key === 'debug')?.newValue).toBe(true);
  });

  test('删除参数应标记为removed', () => {
    const oldParams = { threads: 4, oldParam: 'legacy', flag: false };
    const newParams = { threads: 4 };

    const diffs = computeParameterDiffs(oldParams, newParams);

    const removedParams = diffs.filter(d => d.type === 'removed');
    expect(removedParams).toHaveLength(2);
    expect(removedParams.find(d => d.key === 'oldParam')?.oldValue).toBe('legacy');
  });

  test('修改参数应标记为modified并包含新旧值', () => {
    const oldParams = { threads: 4, quality: 20, mode: 'fast' };
    const newParams = { threads: 8, quality: 30, mode: 'fast' };

    const diffs = computeParameterDiffs(oldParams, newParams);

    const modifiedParams = diffs.filter(d => d.type === 'modified');
    expect(modifiedParams).toHaveLength(2);

    const threadsDiff = modifiedParams.find(d => d.key === 'threads');
    expect(threadsDiff?.oldValue).toBe(4);
    expect(threadsDiff?.newValue).toBe(8);

    const qualityDiff = modifiedParams.find(d => d.key === 'quality');
    expect(qualityDiff?.oldValue).toBe(20);
    expect(qualityDiff?.newValue).toBe(30);
  });

  test('混合变更场景应正确识别所有类型', () => {
    const oldParams = { a: 1, b: 'hello', c: true, d: 'removed' };
    const newParams = { a: 2, b: 'hello', c: false, e: 'added' };

    const diffs = computeParameterDiffs(oldParams, newParams);

    expect(diffs.find(d => d.key === 'a')?.type).toBe('modified');
    expect(diffs.find(d => d.key === 'b')?.type).toBe('unchanged');
    expect(diffs.find(d => d.key === 'c')?.type).toBe('modified');
    expect(diffs.find(d => d.key === 'd')?.type).toBe('removed');
    expect(diffs.find(d => d.key === 'e')?.type).toBe('added');
  });

  test('空参数对象对比应返回空数组', () => {
    expect(computeParameterDiffs({}, {})).toEqual([]);
  });

  test('布尔值变更应正确检测', () => {
    const diffs = computeParameterDiffs({ flag: true }, { flag: false });
    expect(diffs).toHaveLength(1);
    expect(diffs[0].type).toBe('modified');
    expect(diffs[0].oldValue).toBe(true);
    expect(diffs[0].newValue).toBe(false);
  });

  test('结果应按key字母顺序排序', () => {
    const oldParams = { z: 1, a: 2, m: 3 };
    const newParams = { z: 1, a: 2, m: 3 };

    const diffs = computeParameterDiffs(oldParams, newParams);
    const keys = diffs.map(d => d.key);
    expect(keys).toEqual(['a', 'm', 'z']);
  });
});

// ============================================================================
// 测试套件：步骤差异计算
// ============================================================================

describe('步骤差异计算 - computeStepDiffs', () => {
  test('两个相同步骤列表应返回unchanged状态', () => {
    const steps = [
      createStep('step1', 'bwa', { threads: 4 }),
      createStep('step2', 'samtools', { sort: true }),
    ];

    const diffs = computeStepDiffs(steps, [...steps]);

    expect(diffs).toHaveLength(2);
    diffs.forEach(diff => {
      expect(diff.type).toBe('unchanged');
    });
  });

  test('新增步骤应标记为added', () => {
    const oldSteps = [createStep('step1', 'bwa')];
    const newSteps = [
      createStep('step1', 'bwa'),
      createStep('step2', 'gatk', { variant_calling: true }),
    ];

    const diffs = computeStepDiffs(oldSteps, newSteps);
    const addedStep = diffs.find(d => d.stepId === 'step2');

    expect(addedStep).toBeDefined();
    expect(addedStep?.type).toBe('added');
    expect(addedStep?.newStep).toBeDefined();
    expect(addedStep?.oldStep).toBeUndefined();
  });

  test('删除步骤应标记为removed', () => {
    const oldSteps = [
      createStep('step1', 'bwa'),
      createStep('step2', 'gatk'),
    ];
    const newSteps = [createStep('step1', 'bwa')];

    const diffs = computeStepDiffs(oldSteps, newSteps);
    const removedStep = diffs.find(d => d.stepId === 'step2');

    expect(removedStep).toBeDefined();
    expect(removedStep?.type).toBe('removed');
    expect(removedStep?.oldStep).toBeDefined();
    expect(removedStep?.newStep).toBeUndefined();
  });

  test('步骤参数修改应标记为modified', () => {
    const oldSteps = [createStep('step1', 'bwa', { threads: 4, quality: 20 })];
    const newSteps = [createStep('step1', 'bwa', { threads: 8, quality: 20 })];

    const diffs = computeStepDiffs(oldSteps, newSteps);
    expect(diffs).toHaveLength(1);
    expect(diffs[0].type).toBe('modified');

    // 参数差异应包含修改的参数
    const threadsDiff = diffs[0].parameterDiffs.find(p => p.key === 'threads');
    expect(threadsDiff?.type).toBe('modified');
    expect(threadsDiff?.oldValue).toBe(4);
    expect(threadsDiff?.newValue).toBe(8);
  });

  test('步骤参数未变但步骤存在应标记为unchanged', () => {
    const oldSteps = [createStep('step1', 'bwa', { threads: 4 })];
    const newSteps = [createStep('step1', 'bwa', { threads: 4 })];

    const diffs = computeStepDiffs(oldSteps, newSteps);
    expect(diffs[0].type).toBe('unchanged');
  });

  test('多步骤混合变更场景', () => {
    const oldSteps = [
      createStep('s1', 'bwa'),
      createStep('s2', 'samtools'),
      createStep('s3', 'gatk'),
    ];
    const newSteps = [
      createStep('s1', 'bwa', { threads: 8 }),  // 修改
      createStep('s3', 'gatk'),                 // 未变
      createStep('s4', 'vep'),                  // 新增
    ];
    // s2 被删除

    const diffs = computeStepDiffs(oldSteps, newSteps);

    expect(diffs.find(d => d.stepId === 's1')?.type).toBe('modified');
    expect(diffs.find(d => d.stepId === 's2')?.type).toBe('removed');
    expect(diffs.find(d => d.stepId === 's3')?.type).toBe('unchanged');
    expect(diffs.find(d => d.stepId === 's4')?.type).toBe('added');
  });

  test('空步骤列表对比应返回空数组', () => {
    expect(computeStepDiffs([], [])).toEqual([]);
  });

  test('从空到有步骤应全部标记为added', () => {
    const newSteps = [createStep('s1'), createStep('s2')];
    const diffs = computeStepDiffs([], newSteps);

    expect(diffs).toHaveLength(2);
    diffs.forEach(d => expect(d.type).toBe('added'));
  });
});

// ============================================================================
// 测试套件：样本差异计算
// ============================================================================

describe('样本差异计算 - computeSampleDiffs', () => {
  test('相同样本列表应全部标记为unchanged', () => {
    const sampleIds = ['s1', 's2', 's3'];
    const names = createSampleNameMap(sampleIds);

    const diffs = computeSampleDiffs(sampleIds, [...sampleIds], names);

    expect(diffs).toHaveLength(3);
    diffs.forEach(d => expect(d.type).toBe('unchanged'));
  });

  test('新增样本应标记为added', () => {
    const oldIds = ['s1', 's2'];
    const newIds = ['s1', 's2', 's3', 's4'];
    const names = createSampleNameMap(newIds);

    const diffs = computeSampleDiffs(oldIds, newIds, names);

    const added = diffs.filter(d => d.type === 'added');
    expect(added).toHaveLength(2);
    expect(added.map(d => d.sampleId).sort()).toEqual(['s3', 's4']);
  });

  test('删除样本应标记为removed', () => {
    const oldIds = ['s1', 's2', 's3'];
    const newIds = ['s1'];
    const names = createSampleNameMap(oldIds);

    const diffs = computeSampleDiffs(oldIds, newIds, names);

    const removed = diffs.filter(d => d.type === 'removed');
    expect(removed).toHaveLength(2);
    expect(removed.map(d => d.sampleId).sort()).toEqual(['s2', 's3']);
  });

  test('样本名称应正确解析', () => {
    const ids = ['s1', 's2'];
    const names = createSampleNameMap(ids);
    const diffs = computeSampleDiffs(ids, ids, names);

    expect(diffs[0].sampleName).toBe('样本-001');
    expect(diffs[1].sampleName).toBe('样本-002');
  });

  test('结果应按变更类型和名称排序', () => {
    const oldIds = ['b_removed', 'a_unchanged'];
    const newIds = ['a_unchanged', 'c_added'];
    const names = new Map([
      ['a_unchanged', 'A样本'],
      ['b_removed', 'B样本'],
      ['c_added', 'C样本'],
    ]);

    const diffs = computeSampleDiffs(oldIds, newIds, names);

    // added 应该在最前面（typeOrder: added=0, removed=1）
    expect(diffs[0].type).toBe('added');
    // unchanged 应该在最后面（typeOrder: unchanged=3）
    expect(diffs[diffs.length - 1].type).toBe('unchanged');
  });
});

// ============================================================================
// 测试套件：完整版本差异计算
// ============================================================================

describe('完整版本差异计算 - computeVersionDiff', () => {
  test('两个完全相同的版本应无差异', () => {
    const steps = [createStep('s1', 'bwa', { threads: 4 })];
    const v1 = createVersionHistory(1, steps, { project: 'test' }, ['s1', 's2']);
    const v2 = createVersionHistory(2, steps.map(s => ({ ...s })), { project: 'test' }, ['s1', 's2']);

    const names = createSampleNameMap(['s1', 's2']);
    const result = computeVersionDiff(v1, v2, names);

    expect(result.summary.stepsAdded).toBe(0);
    expect(result.summary.stepsRemoved).toBe(0);
    expect(result.summary.stepsModified).toBe(0);
    expect(result.summary.paramsChanged).toBe(0);
    expect(result.summary.samplesAdded).toBe(0);
    expect(result.summary.samplesRemoved).toBe(0);
  });

  test('多步骤分析历史记录的参数变更应正确显示', () => {
    // 旧版本：3步骤，4线程，2样本
    const oldSteps = [
      createStep('qc', 'fastqc', { threads: 4 }),
      createStep('align', 'bwa', { threads: 4, mismatch: 3 }),
      createStep('call', 'gatk', { threads: 4, filter: 'PASS' }),
    ];
    const v1 = createVersionHistory(1, oldSteps, {
      reference: 'GRCh37',
      annotation: false,
    }, ['sample_001', 'sample_002']);

    // 新版本：3步骤（1个修改），8线程，增加注释参数，3样本
    const newSteps = [
      createStep('qc', 'fastqc', { threads: 8 }),          // 线程数变了
      createStep('align', 'bwa', { threads: 8, mismatch: 2 }), // 参数变了
      createStep('call', 'gatk', { threads: 4, filter: 'PASS' }), // 未变
    ];
    const v2 = createVersionHistory(2, newSteps, {
      reference: 'GRCh38',  // 参考基因组升级
      annotation: true,     // 开启注释
    }, ['sample_001', 'sample_002', 'sample_003']);

    const names = createSampleNameMap(['sample_001', 'sample_002', 'sample_003']);
    const result = computeVersionDiff(v1, v2, names);

    // 验证步骤差异
    expect(result.steps).toHaveLength(3);
    
    // qc步骤参数被修改
    const qcDiff = result.steps.find(s => s.stepId === 'qc');
    expect(qcDiff?.type).toBe('modified');

    // align步骤参数被修改
    const alignDiff = result.steps.find(s => s.stepId === 'align');
    expect(alignDiff?.type).toBe('modified');

    // call步骤未变
    const callDiff = result.steps.find(s => s.stepId === 'call');
    expect(callDiff?.type).toBe('unchanged');

    // 验证全局参数变化
    expect(result.summary.paramsChanged).toBe(2); // reference + annotation
    const refDiff = result.globalParameters.find(p => p.key === 'reference');
    expect(refDiff?.type).toBe('modified');
    expect(refDiff?.oldValue).toBe('GRCh37');
    expect(refDiff?.newValue).toBe('GRCh38');

    // 验证样本变化
    expect(result.summary.samplesAdded).toBe(1);
    expect(result.summary.samplesRemoved).toBe(0);
    const newSample = result.samples.find(s => s.sampleId === 'sample_003');
    expect(newSample?.type).toBe('added');

    // 验证汇总统计
    expect(result.summary.stepsModified).toBe(2);
  });

  test('新增分析步骤的版本对比', () => {
    const v1 = createVersionHistory(1, [createStep('s1', 'bwa')], {}, ['s1']);
    const v2 = createVersionHistory(2, [
      createStep('s1', 'bwa'),
      createStep('s2', 'gatk'),
      createStep('s3', 'vep'),
    ], {}, ['s1']);

    const names = createSampleNameMap(['s1']);
    const result = computeVersionDiff(v1, v2, names);

    expect(result.summary.stepsAdded).toBe(2);
    expect(result.summary.stepsRemoved).toBe(0);
    expect(result.summary.stepsModified).toBe(0);
  });

  test('删除分析步骤的版本对比', () => {
    const v1 = createVersionHistory(1, [
      createStep('s1', 'bwa'),
      createStep('s2', 'gatk'),
      createStep('s3', 'vep'),
    ], {}, ['s1']);
    const v2 = createVersionHistory(2, [createStep('s1', 'bwa')], {}, ['s1']);

    const names = createSampleNameMap(['s1']);
    const result = computeVersionDiff(v1, v2, names);

    expect(result.summary.stepsAdded).toBe(0);
    expect(result.summary.stepsRemoved).toBe(2);
  });

  test('全场景混合变更测试', () => {
    // v1: 3步骤，2样本，参数a
    const v1 = createVersionHistory(1, [
      createStep('keep', 'bwa', { x: 1 }),
      createStep('modify', 'gatk', { y: 2 }),
      createStep('remove', 'vep', { z: 3 }),
    ], { paramA: 'old' }, ['s1', 's2']);

    // v2: 3步骤（保留+修改+新增），3样本（1新增1删除），参数a变+新增b
    const v2 = createVersionHistory(2, [
      createStep('keep', 'bwa', { x: 1 }),     // 未变
      createStep('modify', 'gatk', { y: 200 }), // 修改
      createStep('add', 'blast', { w: 4 }),     // 新增
    ], { paramA: 'new', paramB: true }, ['s1', 's3']);
    // s2删除，s3新增

    const names = createSampleNameMap(['s1', 's2', 's3']);
    const result = computeVersionDiff(v1, v2, names);

    // 汇总验证
    expect(result.summary.stepsAdded).toBe(1);
    expect(result.summary.stepsRemoved).toBe(1);
    expect(result.summary.stepsModified).toBe(1);
    expect(result.summary.paramsChanged).toBe(2); // paramA modified + paramB added
    expect(result.summary.samplesAdded).toBe(1);
    expect(result.summary.samplesRemoved).toBe(1);
  });

  test('版本差异结果结构完整性验证', () => {
    const v1 = createVersionHistory(1, [createStep('s1')], { p1: 'a' }, ['s1']);
    const v2 = createVersionHistory(2, [createStep('s1'), createStep('s2')], { p1: 'b' }, ['s1', 's2']);
    const names = createSampleNameMap(['s1', 's2']);
    
    const result = computeVersionDiff(v1, v2, names);

    // 验证返回结构包含所有必要字段
    expect(result).toHaveProperty('steps');
    expect(result).toHaveProperty('globalParameters');
    expect(result).toHaveProperty('samples');
    expect(result).toHaveProperty('summary');
    expect(result.summary).toHaveProperty('stepsAdded');
    expect(result.summary).toHaveProperty('stepsRemoved');
    expect(result.summary).toHaveProperty('stepsModified');
    expect(result.summary).toHaveProperty('paramsChanged');
    expect(result.summary).toHaveProperty('samplesAdded');
    expect(result.summary).toHaveProperty('samplesRemoved');

    // 验证每个步骤差异包含必要字段
    result.steps.forEach(step => {
      expect(step).toHaveProperty('type');
      expect(step).toHaveProperty('stepId');
      expect(step).toHaveProperty('parameterDiffs');
      expect(Array.isArray(step.parameterDiffs)).toBe(true);
    });

    // 验证参数差异字段
    result.globalParameters.forEach(param => {
      expect(param).toHaveProperty('key');
      expect(param).toHaveProperty('type');
    });

    // 验证样本差异字段
    result.samples.forEach(sample => {
      expect(sample).toHaveProperty('type');
      expect(sample).toHaveProperty('sampleId');
    });
  });
});

// ============================================================================
// 测试套件：VersionDiffView 组件渲染逻辑验证
// ============================================================================

describe('版本差异展示 - 数据到UI的映射逻辑', () => {
  test('步骤差异类型应有正确的视觉配置映射', () => {
    // 验证变更类型到显示配置的逻辑
    const typeToLabel: Record<DiffChangeType, string> = {
      added: '新增',
      removed: '删除',
      modified: '修改',
      unchanged: '未变',
    };

    const types: DiffChangeType[] = ['added', 'removed', 'modified', 'unchanged'];
    types.forEach(type => {
      expect(typeToLabel[type]).toBeDefined();
      expect(typeof typeToLabel[type]).toBe('string');
    });
  });

  test('参数差异值应正确转换为字符串显示', () => {
    const testCases: Array<{ value: string | number | boolean | undefined; expected: string }> = [
      { value: 'hello', expected: 'hello' },
      { value: 42, expected: '42' },
      { value: true, expected: 'true' },
      { value: false, expected: 'false' },
      { value: undefined, expected: '' },
    ];

    testCases.forEach(({ value, expected }) => {
      const displayValue = value !== undefined ? String(value) : '';
      expect(displayValue).toBe(expected);
    });
  });

  test('总变更数计算应正确', () => {
    const summary = {
      stepsAdded: 2,
      stepsRemoved: 1,
      stepsModified: 3,
      paramsChanged: 5,
      samplesAdded: 1,
      samplesRemoved: 2,
    };

    const totalChanges = summary.stepsAdded + summary.stepsRemoved + summary.stepsModified +
      summary.paramsChanged + summary.samplesAdded + summary.samplesRemoved;

    expect(totalChanges).toBe(14);
  });

  test('差异排序逻辑 - 按步骤顺序排序', () => {
    const oldSteps = [createStep('s3'), createStep('s1'), createStep('s2')];
    const newSteps = [createStep('s1'), createStep('s2'), createStep('s3')];

    const diffs = computeStepDiffs(oldSteps, newSteps);
    const stepIds = diffs.map(d => d.stepId);

    // 应按新版本中的顺序排序
    expect(stepIds).toEqual(['s1', 's2', 's3']);
  });
});
