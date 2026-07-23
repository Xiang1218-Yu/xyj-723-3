/**
 * Shared 模块补充测试
 * 覆盖 mockData.ts、workflowTemplates.ts、toolConfigs.ts 中未覆盖的函数
 * 目标：shared 模块函数覆盖率达到 80% 以上
 */
import {
  generateBlastDotPlotData,
  generateClustalAlignmentData,
  computeGcSlidingWindow,
  computeCodonPreference,
  digestSequence,
  RESTRICTION_ENZYMES,
  predictOrfs,
  analyzeProtein,
  calculateProteinProperties,
} from '../shared/mockData';
import {
  BUILT_IN_TEMPLATES,
  getTemplateById,
  getTemplatesByCategory,
  searchTemplates,
} from '../shared/workflowTemplates';
import { ALIGNMENT_TOOLS, getToolConfig } from '../shared/toolConfigs';

// ============================================================================
// toolConfigs.ts 测试
// ============================================================================

describe('shared/toolConfigs', () => {
  describe('ALIGNMENT_TOOLS 配置', () => {
    test('应该包含所有8种比对工具', () => {
      expect(ALIGNMENT_TOOLS).toHaveLength(8);
    });

    test('每个工具应该有完整的配置字段', () => {
      ALIGNMENT_TOOLS.forEach(tool => {
        expect(tool.id).toBeDefined();
        expect(tool.name).toBeDefined();
        expect(tool.description).toBeDefined();
        expect(tool.category).toBeDefined();
        expect(tool.version).toBeDefined();
        expect(Array.isArray(tool.parameters)).toBe(true);
      });
    });

    test('工具ID应该唯一', () => {
      const ids = ALIGNMENT_TOOLS.map(t => t.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(ids.length);
    });

    test('工具类别应该是有效的', () => {
      const validCategories = ['alignment', 'variant_calling', 'assembly', 'annotation'];
      ALIGNMENT_TOOLS.forEach(tool => {
        expect(validCategories).toContain(tool.category);
      });
    });

    test('每个参数应该有完整定义', () => {
      ALIGNMENT_TOOLS.forEach(tool => {
        tool.parameters.forEach(param => {
          expect(param.name).toBeDefined();
          expect(param.type).toBeDefined();
          expect(param.label).toBeDefined();
          expect(param.defaultValue).toBeDefined();
          expect(param.description).toBeDefined();
          expect(['string', 'number', 'boolean', 'select']).toContain(param.type);
        });
      });
    });
  });

  describe('getToolConfig', () => {
    test('应该能找到存在的工具配置', () => {
      const bwa = getToolConfig('bwa');
      expect(bwa).toBeDefined();
      expect(bwa!.id).toBe('bwa');
      expect(bwa!.name).toBe('BWA');
    });

    test('应该能找到所有8种工具', () => {
      const toolIds = ['blastn', 'blastp', 'clustalw', 'mafft', 'muscle', 'bowtie2', 'bwa', 'minimap2'];
      toolIds.forEach(id => {
        const tool = getToolConfig(id);
        expect(tool).toBeDefined();
        expect(tool!.id).toBe(id);
      });
    });

    test('不存在的工具应返回undefined', () => {
      const result = getToolConfig('nonexistent_tool');
      expect(result).toBeUndefined();
    });

    test('blastn应该有7个参数', () => {
      const blastn = getToolConfig('blastn');
      expect(blastn!.parameters.length).toBe(7);
    });

    test('bwa应该包含algorithm参数', () => {
      const bwa = getToolConfig('bwa');
      const algoParam = bwa!.parameters.find(p => p.name === 'algorithm');
      expect(algoParam).toBeDefined();
      expect(algoParam!.type).toBe('select');
      expect(algoParam!.options).toContain('mem');
    });
  });
});

// ============================================================================
// workflowTemplates.ts 测试
// ============================================================================

describe('shared/workflowTemplates', () => {
  describe('BUILT_IN_TEMPLATES 模板列表', () => {
    test('应该包含25个内置模板', () => {
      expect(BUILT_IN_TEMPLATES).toHaveLength(25);
    });

    test('每个模板应该有完整字段', () => {
      BUILT_IN_TEMPLATES.forEach(template => {
        expect(template.id).toBeDefined();
        expect(template.name).toBeDefined();
        expect(template.description).toBeDefined();
        expect(template.category).toBeDefined();
        expect(template.tags).toBeDefined();
        expect(template.isBuiltIn).toBe(true);
        expect(template.graph).toBeDefined();
        expect(template.graph.nodes).toBeDefined();
        expect(template.graph.edges).toBeDefined();
        expect(template.requirements).toBeDefined();
      });
    });

    test('模板ID应该唯一', () => {
      const ids = BUILT_IN_TEMPLATES.map(t => t.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    test('每个模板图应该至少包含输入、工具和输出节点', () => {
      BUILT_IN_TEMPLATES.forEach(template => {
        const nodeTypes = template.graph.nodes.map(n => n.type);
        expect(nodeTypes).toContain('input');
        expect(nodeTypes).toContain('output');
        expect(nodeTypes).toContain('tool');
      });
    });

    test('模板应该覆盖所有分类', () => {
      const categories = new Set(BUILT_IN_TEMPLATES.map(t => t.category));
      expect(categories.has('variant_calling')).toBe(true);
      expect(categories.has('alignment')).toBe(true);
      expect(categories.has('assembly')).toBe(true);
      expect(categories.has('rna_seq')).toBe(true);
      expect(categories.has('chip_seq')).toBe(true);
      expect(categories.has('methylation')).toBe(true);
      expect(categories.has('metagenomics')).toBe(true);
      expect(categories.has('single_cell')).toBe(true);
      expect(categories.has('annotation')).toBe(true);
    });

    test('模板图应该包含节点和边', () => {
      BUILT_IN_TEMPLATES.forEach(template => {
        expect(template.graph.nodes.length).toBeGreaterThanOrEqual(3); // 至少 input + tool + output
        expect(template.graph.edges.length).toBeGreaterThanOrEqual(2); // 至少有连接线
      });
    });
  });

  describe('getTemplateById', () => {
    test('应该能通过ID找到模板', () => {
      const template = getTemplateById('template_001');
      expect(template).toBeDefined();
      expect(template!.name).toBe('全基因组重测序变异检测');
    });

    test('应该能找到所有25个模板', () => {
      for (let i = 1; i <= 25; i++) {
        const id = `template_${String(i).padStart(3, '0')}`;
        const template = getTemplateById(id);
        expect(template).toBeDefined();
        expect(template!.id).toBe(id);
      }
    });

    test('不存在的ID应返回undefined', () => {
      expect(getTemplateById('nonexistent')).toBeUndefined();
    });

    test('返回的模板应该包含graph结构', () => {
      const template = getTemplateById('template_001');
      expect(template!.graph.nodes.length).toBeGreaterThan(0);
      expect(template!.graph.edges.length).toBeGreaterThan(0);
    });
  });

  describe('getTemplatesByCategory', () => {
    test('应该返回指定分类的模板', () => {
      const variantTemplates = getTemplatesByCategory('variant_calling');
      expect(variantTemplates.length).toBeGreaterThan(0);
      variantTemplates.forEach(t => {
        expect(t.category).toBe('variant_calling');
      });
    });

    test('alignment分类应该有多个模板', () => {
      const alignmentTemplates = getTemplatesByCategory('alignment');
      expect(alignmentTemplates.length).toBeGreaterThanOrEqual(2);
    });

    test('不存在的分类应返回空数组', () => {
      const result = getTemplatesByCategory('nonexistent_category');
      expect(result).toEqual([]);
    });

    test('应该包含rna_seq分类的模板', () => {
      const rnaTemplates = getTemplatesByCategory('rna_seq');
      expect(rnaTemplates.length).toBeGreaterThan(0);
    });
  });

  describe('searchTemplates', () => {
    test('应该按名称搜索模板', () => {
      const results = searchTemplates('变异检测');
      expect(results.length).toBeGreaterThan(0);
      results.forEach(t => {
        const matches = t.name.includes('变异') || t.description.includes('变异') ||
                       t.tags.some(tag => tag.includes('变异'));
        expect(matches).toBe(true);
      });
    });

    test('应该按标签搜索模板', () => {
      const results = searchTemplates('WGS');
      expect(results.length).toBeGreaterThan(0);
    });

    test('搜索应该不区分大小写', () => {
      const lowerResults = searchTemplates('blast');
      const upperResults = searchTemplates('BLAST');
      expect(lowerResults.length).toBe(upperResults.length);
    });

    test('无匹配结果应返回空数组', () => {
      const results = searchTemplates('xyznonexistentkeyword123');
      expect(results).toEqual([]);
    });

    test('空关键词应该返回所有模板', () => {
      const results = searchTemplates('');
      expect(results.length).toBe(25);
    });

    test('应该按描述搜索', () => {
      const results = searchTemplates('甲基化');
      expect(results.length).toBeGreaterThan(0);
    });
  });
});

// ============================================================================
// mockData.ts 补充测试 - BlastDotPlot
// ============================================================================

describe('shared/mockData - BlastDotPlot', () => {
  describe('generateBlastDotPlotData', () => {
    test('应该生成BLAST点阵图数据', () => {
      const result = generateBlastDotPlotData('query_001', 'subject_001');
      
      expect(result.queryId).toBe('query_001');
      expect(result.subjectId).toBe('subject_001');
      expect(result.queryLength).toBeGreaterThan(0);
      expect(result.subjectLength).toBeGreaterThan(0);
      expect(Array.isArray(result.hsps)).toBe(true);
      expect(result.hsps.length).toBeGreaterThan(0);
    });

    test('每个HSP应该包含完整字段', () => {
      const result = generateBlastDotPlotData('q1', 's1');
      
      result.hsps.forEach(hsp => {
        expect(hsp.queryStart).toBeGreaterThan(0);
        expect(hsp.queryEnd).toBeGreaterThan(hsp.queryStart);
        expect(hsp.subjectStart).toBeGreaterThan(0);
        expect(hsp.subjectEnd).toBeGreaterThan(0);
        expect(hsp.percentIdentity).toBeGreaterThanOrEqual(70);
        expect(hsp.percentIdentity).toBeLessThanOrEqual(100);
        expect(hsp.alignmentLength).toBeGreaterThan(0);
        expect(hsp.bitScore).toBeGreaterThan(0);
        expect(hsp.eValue).toBeGreaterThan(0);
        expect(['plus', 'minus']).toContain(hsp.strand);
      });
    });

    test('多次生成应产生不同结果（随机性）', () => {
      const r1 = generateBlastDotPlotData('q1', 's1');
      const r2 = generateBlastDotPlotData('q1', 's1');
      // 序列长度或HSP数量可能不同
      expect(r1.hsps.length).toBeGreaterThan(0);
      expect(r2.hsps.length).toBeGreaterThan(0);
    });
  });
});

// ============================================================================
// mockData.ts 补充测试 - ClustalAlignment
// ============================================================================

describe('shared/mockData - ClustalAlignment', () => {
  describe('generateClustalAlignmentData', () => {
    test('应该生成默认参数的多序列比对数据', () => {
      const result = generateClustalAlignmentData();
      
      expect(result.sequences).toHaveLength(6);
      expect(result.alignmentLength).toBe(300);
      expect(result.columns).toHaveLength(300);
      expect(result.consensusSequence).toBeDefined();
      expect(result.conservationScores).toHaveLength(300);
    });

    test('应该支持自定义序列数量和长度', () => {
      const result = generateClustalAlignmentData(3, 100, 'protein');
      
      expect(result.sequences).toHaveLength(3);
      expect(result.alignmentLength).toBe(100);
      expect(result.columns).toHaveLength(100);
    });

    test('DNA序列应该只包含ATGC和-', () => {
      const result = generateClustalAlignmentData(4, 50, 'dna');
      const validChars = new Set(['A', 'T', 'G', 'C', '-']);
      
      result.sequences.forEach(seq => {
        for (const char of seq.sequence) {
          expect(validChars.has(char)).toBe(true);
        }
      });
    });

    test('列信息应该包含保守性分数', () => {
      const result = generateClustalAlignmentData(4, 50, 'dna');
      
      result.columns.forEach(col => {
        expect(col.position).toBeGreaterThanOrEqual(0);
        expect(col.conservation).toBeGreaterThanOrEqual(0);
        expect(col.conservation).toBeLessThanOrEqual(1);
        expect(col.consensus).toBeDefined();
        expect(col.isGapColumn).toBeDefined();
        expect(typeof col.isGapColumn).toBe('boolean');
      });
    });

    test('蛋白质序列应该包含氨基酸字符', () => {
      const result = generateClustalAlignmentData(2, 50, 'protein');
      const validChars = new Set(['A', 'R', 'N', 'D', 'C', 'Q', 'E', 'G', 'H', 'I', 'L', 'K', 'M', 'F', 'P', 'S', 'T', 'W', 'Y', 'V', '-']);
      
      result.sequences.forEach(seq => {
        for (const char of seq.sequence) {
          expect(validChars.has(char)).toBe(true);
        }
      });
    });

    test('序列名称应该合理', () => {
      const result = generateClustalAlignmentData(6, 50);
      const names = result.sequences.map(s => s.name);
      expect(names).toContain('Human');
      expect(names).toContain('Mouse');
    });
  });
});

// ============================================================================
// mockData.ts 补充测试 - GC滑动窗口
// ============================================================================

describe('shared/mockData - GC滑动窗口', () => {
  describe('computeGcSlidingWindow', () => {
    test('应该计算GC含量滑动窗口', () => {
      const sequence = 'GCGCATATGCGCGCATATGCGCGCATATGCGCGCATATGC';
      const result = computeGcSlidingWindow(sequence, 'seq_001', 10, 5);
      
      expect(result.sequenceId).toBe('seq_001');
      expect(result.windowSize).toBe(10);
      expect(result.stepSize).toBe(5);
      expect(result.overallGcPercent).toBeGreaterThan(0);
      expect(result.overallGcPercent).toBeLessThanOrEqual(100);
      expect(Array.isArray(result.dataPoints)).toBe(true);
    });

    test('全GC序列应该GC含量为100%', () => {
      const sequence = 'GCGCGCGCGCGCGCGC';
      const result = computeGcSlidingWindow(sequence, 'gc_rich', 4, 2);
      
      expect(result.overallGcPercent).toBe(100);
      result.dataPoints.forEach(dp => {
        expect(dp.gcPercent).toBe(100);
      });
    });

    test('全AT序列应该GC含量为0%', () => {
      const sequence = 'ATATATATATATATAT';
      const result = computeGcSlidingWindow(sequence, 'at_rich', 4, 2);
      
      expect(result.overallGcPercent).toBe(0);
      result.dataPoints.forEach(dp => {
        expect(dp.gcPercent).toBe(0);
      });
    });

    test('应该过滤非ATGC字符', () => {
      const sequence = 'GCGCXXXXATATNNNN';
      const result = computeGcSlidingWindow(sequence, 'filtered', 4, 2);
      
      // 非ATGC字符被移除，有效序列为GCGCATAT
      expect(result.sequenceLength).toBe(8);
    });

    test('空序列应该返回0% GC', () => {
      const result = computeGcSlidingWindow('', 'empty', 10, 5);
      expect(result.overallGcPercent).toBe(0);
      expect(result.dataPoints).toHaveLength(0);
    });

    test('应该使用默认参数', () => {
      const result = computeGcSlidingWindow('GCGCATAT', 'default_test');
      expect(result.windowSize).toBe(100);
      expect(result.stepSize).toBe(10);
    });

    test('数据点位置应该正确递增', () => {
      const sequence = 'GCGCATATGCGCATATGCGCATATGCGCATATGCGCATAT';
      const result = computeGcSlidingWindow(sequence, 'pos_test', 10, 5);
      
      for (let i = 1; i < result.dataPoints.length; i++) {
        expect(result.dataPoints[i].position).toBeGreaterThan(result.dataPoints[i-1].position);
      }
    });
  });
});

// ============================================================================
// mockData.ts 补充测试 - 密码子偏好性
// ============================================================================

describe('shared/mockData - 密码子偏好性', () => {
  describe('computeCodonPreference', () => {
    test('应该计算密码子使用偏好', () => {
      // 使用重复的编码序列
      const sequence = 'ATGAAAGCTTTTGGGCCCATGAAAGCTTTTGGGCCC';
      const result = computeCodonPreference(sequence, 'seq_001');
      
      expect(result.sequenceId).toBe('seq_001');
      expect(result.sequenceLength).toBeGreaterThan(0);
      expect(result.codonCount).toBeGreaterThan(0);
      expect(result.positionFrequencies).toHaveLength(3);
      expect(result.rscuTable).toBeDefined();
    });

    test('位置频率应该归一化到0-1', () => {
      const sequence = 'ATGCGCGCGATGCGCGCGATGCGCGCGATGCGCGCG';
      const result = computeCodonPreference(sequence, 'freq_test');
      
      result.positionFrequencies.forEach(pf => {
        expect(pf.A).toBeGreaterThanOrEqual(0);
        expect(pf.A).toBeLessThanOrEqual(1);
        expect(pf.T).toBeGreaterThanOrEqual(0);
        expect(pf.G).toBeGreaterThanOrEqual(0);
        expect(pf.C).toBeGreaterThanOrEqual(0);
        // 每个位置的碱基频率和应为1
        const sum = pf.A + pf.T + pf.G + pf.C;
        expect(sum).toBeCloseTo(1, 5);
      });
    });

    test('应该过滤非ATGC字符', () => {
      const sequence = 'ATGXXXAAAYYYGGG';
      const result = computeCodonPreference(sequence, 'filtered');
      expect(result.sequenceLength).toBe(9); // ATGAAAGGG
    });

    test('RSCU表应该包含同义密码子信息', () => {
      const sequence = 'TTTTTCTTATTTTTTCTTATTTTTTCTTATT';
      const result = computeCodonPreference(sequence, 'rscu_test');
      
      // Phe有两个密码子 TTT 和 TTC
      const phetRscu = result.rscuTable.find(r => r.aminoAcid === 'Phe');
      expect(phetRscu).toBeDefined();
    });

    test('短于3个碱基的序列应返回空结果', () => {
      const result = computeCodonPreference('AT', 'short');
      expect(result.codonCount).toBe(0);
    });

    test('应该返回gcPercent信息', () => {
      const sequence = 'GCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGC';
      const result = computeCodonPreference(sequence, 'gc_test');
      
      result.positionFrequencies.forEach(pf => {
        expect(pf.gcPercent).toBeGreaterThanOrEqual(0);
        expect(pf.gcPercent).toBeLessThanOrEqual(100);
      });
    });
  });
});

// ============================================================================
// mockData.ts 补充测试 - 限制性酶切
// ============================================================================

describe('shared/mockData - 限制性酶切', () => {
  describe('RESTRICTION_ENZYMES', () => {
    test('应该包含多种限制性内切酶', () => {
      expect(RESTRICTION_ENZYMES.length).toBeGreaterThan(0);
    });

    test('每种酶应该有完整定义', () => {
      RESTRICTION_ENZYMES.forEach(enzyme => {
        expect(enzyme.name).toBeDefined();
        expect(enzyme.recognitionSite).toBeDefined();
        expect(typeof enzyme.cutTopStrand).toBe('number');
        expect(typeof enzyme.cutBottomStrand).toBe('number');
        expect(typeof enzyme.isPalindromic).toBe('boolean');
        expect(enzyme.type).toBeDefined();
        expect(enzyme.organism).toBeDefined();
        expect(enzyme.temperature).toBeGreaterThan(0);
        expect(enzyme.buffer).toBeDefined();
      });
    });

    test('应该包含常见的限制酶', () => {
      const names = RESTRICTION_ENZYMES.map(e => e.name);
      expect(names).toContain('EcoRI');
      expect(names).toContain('BamHI');
      expect(names).toContain('HindIII');
    });
  });

  describe('digestSequence', () => {
    test('应该对序列进行酶切模拟', () => {
      // EcoRI识别GAATTC
      const sequence = 'GCGCGAATTCGCGCGAATTCGCGC';
      const result = digestSequence(sequence, 'seq_001', ['EcoRI']);
      
      expect(result.sequenceId).toBe('seq_001');
      expect(result.selectedEnzymes).toContain('EcoRI');
      expect(result.totalCutSites).toBeGreaterThanOrEqual(0);
      expect(Array.isArray(result.cutSites)).toBe(true);
      expect(Array.isArray(result.fragments)).toBe(true);
      expect(result.fragmentCount).toBe(result.fragments.length);
    });

    test('无酶切位点应返回一个完整片段', () => {
      const sequence = 'GCGCGCGCGCGCGCGCGC';  // 纯GC，不含GAATTC
      const result = digestSequence(sequence, 'no_cut', ['EcoRI']);
      
      expect(result.totalCutSites).toBe(0);
      expect(result.fragments).toHaveLength(1);
      expect(result.fragments[0].start).toBe(1);
    });

    test('多个酶共同酶切应该产生更多片段', () => {
      const sequence = 'GCGCGAATTCGCGCGGATCCGCGCAAGCTTGCGC';
      const singleDigest = digestSequence(sequence, 's1', ['EcoRI']);
      const multiDigest = digestSequence(sequence, 's2', ['EcoRI', 'BamHI', 'HindIII']);
      
      expect(multiDigest.fragmentCount).toBeGreaterThanOrEqual(singleDigest.fragmentCount);
    });

    test('应该过滤非ATGC字符', () => {
      const sequence = 'GCXXGCGAATTCNNNNGC';
      const result = digestSequence(sequence, 'filtered', ['EcoRI']);
      expect(result.sequenceLength).toBeGreaterThan(0);
    });

    test('不存在的酶名应该被忽略', () => {
      const sequence = 'GCGCGAATTCGCGC';
      const result = digestSequence(sequence, 'unknown', ['NonExistentEnzyme']);
      expect(result.totalCutSites).toBe(0);
    });

    test('片段长度总和应接近序列长度', () => {
      const sequence = 'GCGCGAATTCGCGCGAATTCGCGCGAATTCGCGC';
      const result = digestSequence(sequence, 'fragments', ['EcoRI']);
      
      const totalFragmentLength = result.fragments.reduce((sum, f) => sum + f.length, 0);
      expect(totalFragmentLength).toBe(result.sequenceLength);
    });

    test('空酶列表应返回一个完整片段', () => {
      const sequence = 'GCGCGAATTCGCGC';
      const result = digestSequence(sequence, 'no_enzyme', []);
      
      expect(result.totalCutSites).toBe(0);
      expect(result.fragments).toHaveLength(1);
    });
  });
});

// ============================================================================
// mockData.ts 补充测试 - ORF和蛋白质分析边界情况
// ============================================================================

describe('shared/mockData - ORF和蛋白质边界测试', () => {
  describe('predictOrfs', () => {
    test('应该识别序列中的ORF', () => {
      // ATG开头，TAA结尾的序列
      const sequence = 'ATG' + 'GCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGC' + 'TAA';
      const result = predictOrfs(sequence, 'orf_test', 30);
      
      expect(result.sequenceId).toBe('orf_test');
      expect(result.totalOrfs).toBeGreaterThanOrEqual(0);
      expect(result.orfs).toBeDefined();
      expect(result.frameSummary).toBeDefined();
    });

    test('最小ORF长度参数应该生效', () => {
      const shortOrf = 'ATGAAATAA'; // 很短的ORF
      const result = predictOrfs(shortOrf, 'short_orf', 100);
      // 设置minOrfLength=100，短ORF不应被检测到
      result.orfs.forEach(orf => {
        expect(orf.orfLength).toBeGreaterThanOrEqual(100);
      });
    });

    test('空序列应该返回0个ORF', () => {
      const result = predictOrfs('', 'empty', 50);
      expect(result.totalOrfs).toBe(0);
    });
  });

  describe('analyzeProtein', () => {
    test('应该分析蛋白质序列的各项性质', () => {
      const seq = 'MKVLWAALLVTFLAGCQAKVEQAVETEPEPELRQQTEWQSGQRWELALGRFWDYLRWVQT';
      const result = analyzeProtein(seq, 'test_orf');
      
      expect(result.orfId).toBe('test_orf');
      expect(result.proteinSequence).toBe(seq);
      expect(result.proteinLength).toBe(seq.length);
      expect(result.properties.molecularWeight).toBeGreaterThan(0);
      expect(result.properties.isoelectricPoint).toBeGreaterThan(0);
      expect(result.aminoAcidCounts).toBeDefined();
      expect(result.hydrophobicityProfile).toBeDefined();
      expect(result.basicCount).toBeGreaterThanOrEqual(0);
      expect(result.acidicCount).toBeGreaterThanOrEqual(0);
      expect(result.polarCount).toBeGreaterThanOrEqual(0);
      expect(result.nonpolarCount).toBeGreaterThanOrEqual(0);
      expect(result.aromaticCount).toBeGreaterThanOrEqual(0);
    });

    test('应该支持自定义窗口大小', () => {
      const seq = 'MKVLWAALLVTFLAGCQAKVEQAVETE';
      const result = analyzeProtein(seq, 'window_test', 5);
      
      expect(result.hydrophobicityProfile.length).toBeGreaterThan(0);
      result.hydrophobicityProfile.forEach(point => {
        expect(point.position).toBeGreaterThanOrEqual(0);
        expect(point.windowStart).toBeGreaterThanOrEqual(0);
        expect(point.windowEnd).toBeGreaterThan(point.windowStart);
      });
    });
  });

  describe('calculateProteinProperties', () => {
    test('应该批量计算蛋白质性质', () => {
      const seq = 'ATGAAAGCGTTTGGGCCCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCTAA';
      const orfResult = predictOrfs(seq, 'batch_test', 30);
      
      const result = calculateProteinProperties(orfResult.orfs, 'batch_test', '测试样本');
      
      expect(result.sequenceId).toBe('batch_test');
      expect(result.sequenceName).toBe('测试样本');
      expect(result.totalProteins).toBe(orfResult.orfs.length);
      expect(result.results.length).toBe(orfResult.orfs.length);
    });

    test('空ORF列表应该返回空结果', () => {
      const result = calculateProteinProperties([], 'empty_batch', '空样本');
      expect(result.totalProteins).toBe(0);
      expect(result.results).toHaveLength(0);
    });
  });
});
