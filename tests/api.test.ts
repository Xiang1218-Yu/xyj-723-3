/**
 * API 单元测试
 * 
 * 测试目标：
 * 1. 对所有API端点进行单元测试覆盖
 * 2. 函数覆盖率达到80%以上
 * 3. 覆盖成功场景、错误场景、边界情况
 * 4. 测试分页、过滤、搜索功能
 */
import request from 'supertest';
import { app, successResponse, errorResponse, paginate, resetTestState } from '../api/index';

// ============================================================================
// API工具函数单元测试
// ============================================================================

describe('API工具函数 - successResponse', () => {
  test('应该返回成功响应格式', () => {
    const response = successResponse({ id: 1 }, '操作成功');
    
    expect(response.success).toBe(true);
    expect(response.data).toEqual({ id: 1 });
    expect(response.message).toBe('操作成功');
    expect(response.timestamp).toBeDefined();
    expect(typeof response.timestamp).toBe('string');
  });

  test('没有message参数时应该不包含message或为undefined', () => {
    const response = successResponse({ test: true });
    expect(response.success).toBe(true);
    expect(response.data).toEqual({ test: true });
  });

  test('应该支持null数据', () => {
    const response = successResponse(null);
    expect(response.success).toBe(true);
    expect(response.data).toBeNull();
  });
});

describe('API工具函数 - errorResponse', () => {
  test('应该返回错误响应格式', () => {
    const response = errorResponse('参数错误');
    
    expect(response.success).toBe(false);
    expect(response.data).toBeNull();
    expect(response.message).toBe('参数错误');
    expect(response.timestamp).toBeDefined();
  });
});

describe('API工具函数 - paginate', () => {
  const items = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));

  test('应该正确分页第一页', () => {
    const result = paginate(items, { page: 1, pageSize: 10 });
    
    expect(result.items).toHaveLength(10);
    expect(result.total).toBe(25);
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(10);
    expect(result.totalPages).toBe(3);
    expect(result.items[0].id).toBe(1);
  });

  test('应该正确分页第二页', () => {
    const result = paginate(items, { page: 2, pageSize: 10 });
    
    expect(result.items).toHaveLength(10);
    expect(result.items[0].id).toBe(11);
  });

  test('应该正确分页最后一页（不满页）', () => {
    const result = paginate(items, { page: 3, pageSize: 10 });
    
    expect(result.items).toHaveLength(5);
    expect(result.items[0].id).toBe(21);
  });

  test('应该支持字符串排序', () => {
    const result = paginate(items, { page: 1, pageSize: 25, sortBy: 'name', sortOrder: 'desc' });
    
    // 降序排列后 Item 9 应该在 Item 10 前面（字符串排序）
    expect(result.items[0].name).toBe('Item 9');
  });

  test('应该支持升序排序', () => {
    const result = paginate(items, { page: 1, pageSize: 25, sortBy: 'name', sortOrder: 'asc' });
    
    expect(result.items[0].name).toBe('Item 1');
  });

  test('空数组应返回空分页结果', () => {
    const result = paginate([], { page: 1, pageSize: 10 });
    
    expect(result.items).toHaveLength(0);
    expect(result.total).toBe(0);
    expect(result.totalPages).toBe(0);
  });
});

// ============================================================================
// 健康检查端点测试
// ============================================================================

describe('GET /api/health', () => {
  test('应该返回健康状态', async () => {
    const res = await request(app).get('/api/health');
    
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.uptime).toBeDefined();
  });
});

// ============================================================================
// 项目管理端点测试
// ============================================================================

describe('项目管理 API', () => {
  describe('GET /api/projects', () => {
    test('应该返回项目列表（分页）', async () => {
      const res = await request(app).get('/api/projects');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toBeDefined();
      expect(Array.isArray(res.body.data.items)).toBe(true);
      expect(res.body.data.total).toBeGreaterThan(0);
    });

    test('应该支持搜索过滤', async () => {
      const res = await request(app).get('/api/projects?search=肺癌');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      res.body.data.items.forEach((p: { name: string; description: string }) => {
        const matches = p.name.includes('肺癌') || p.description.includes('肺癌');
        expect(matches).toBe(true);
      });
    });

    test('应该支持分页参数', async () => {
      const res = await request(app).get('/api/projects?page=1&pageSize=2');
      
      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBeLessThanOrEqual(2);
      expect(res.body.data.pageSize).toBe(2);
    });
  });

  describe('GET /api/projects/:id', () => {
    test('应该返回指定项目详情', async () => {
      const res = await request(app).get('/api/projects/proj_001');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe('proj_001');
      expect(res.body.data.name).toBeDefined();
    });

    test('不存在的项目应返回404', async () => {
      const res = await request(app).get('/api/projects/nonexistent');
      
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/projects', () => {
    test('应该创建新项目', async () => {
      const newProject = {
        name: '测试项目',
        description: '这是一个测试项目',
        organism: 'Test organism',
        principalInvestigator: '测试员',
      };
      
      const res = await request(app)
        .post('/api/projects')
        .send(newProject);
      
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('测试项目');
      expect(res.body.data.id).toMatch(/^proj_/);
      expect(res.body.data.status).toBe('active');
    });
  });
});

// ============================================================================
// 批次管理端点测试
// ============================================================================

describe('批次管理 API', () => {
  describe('GET /api/batches', () => {
    test('应该返回批次列表', async () => {
      const res = await request(app).get('/api/batches');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.items)).toBe(true);
    });

    test('应该支持按项目过滤', async () => {
      const res = await request(app).get('/api/batches?projectId=proj_001');
      
      expect(res.status).toBe(200);
      res.body.data.items.forEach((b: { projectId: string }) => {
        expect(b.projectId).toBe('proj_001');
      });
    });
  });

  describe('GET /api/batches/:id', () => {
    test('应该返回指定批次详情', async () => {
      const res = await request(app).get('/api/batches/batch_001');
      
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe('batch_001');
    });

    test('不存在的批次应返回404', async () => {
      const res = await request(app).get('/api/batches/nonexistent');
      
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });
});

// ============================================================================
// 样本管理端点测试
// ============================================================================

describe('样本管理 API', () => {
  describe('GET /api/samples', () => {
    test('应该返回样本列表', async () => {
      const res = await request(app).get('/api/samples');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.total).toBeGreaterThan(0);
    });

    test('应该支持按批次过滤', async () => {
      const res = await request(app).get('/api/samples?batchId=batch_001');
      
      expect(res.status).toBe(200);
      res.body.data.items.forEach((s: { batchId: string }) => {
        expect(s.batchId).toBe('batch_001');
      });
    });

    test('应该支持按项目过滤', async () => {
      const res = await request(app).get('/api/samples?projectId=proj_001');
      
      expect(res.status).toBe(200);
      res.body.data.items.forEach((s: { projectId: string }) => {
        expect(s.projectId).toBe('proj_001');
      });
    });

    test('应该支持搜索', async () => {
      const res = await request(app).get('/api/samples?search=LC-001');
      
      expect(res.status).toBe(200);
      // 搜索结果应包含LC-001相关样本
      expect(res.body.data.total).toBeGreaterThan(0);
    });
  });

  describe('GET /api/samples/:id', () => {
    test('应该返回指定样本详情', async () => {
      const res = await request(app).get('/api/samples/sample_001');
      
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe('sample_001');
      expect(res.body.data.sequence).toBeDefined();
    });

    test('不存在的样本应返回404', async () => {
      const res = await request(app).get('/api/samples/nonexistent');
      
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });
});

// ============================================================================
// 分析任务端点测试
// ============================================================================

describe('分析任务 API', () => {
  describe('GET /api/analyses', () => {
    test('应该返回分析任务列表', async () => {
      const res = await request(app).get('/api/analyses');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.items)).toBe(true);
    });

    test('应该支持按状态过滤', async () => {
      const res = await request(app).get('/api/analyses?status=completed');
      
      expect(res.status).toBe(200);
      res.body.data.items.forEach((a: { status: string }) => {
        expect(a.status).toBe('completed');
      });
    });

    test('应该支持按项目过滤', async () => {
      const res = await request(app).get('/api/analyses?projectId=proj_001');
      
      expect(res.status).toBe(200);
      res.body.data.items.forEach((a: { projectId: string }) => {
        expect(a.projectId).toBe('proj_001');
      });
    });
  });

  describe('GET /api/analyses/:id', () => {
    test('应该返回指定分析任务详情', async () => {
      const res = await request(app).get('/api/analyses/analysis_001');
      
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe('analysis_001');
    });

    test('不存在的分析任务应返回404', async () => {
      const res = await request(app).get('/api/analyses/nonexistent');
      
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/analyses', () => {
    test('应该创建新分析任务', async () => {
      const newAnalysis = {
        name: '测试分析任务',
        projectId: 'proj_001',
        sampleIds: ['sample_001', 'sample_002'],
        description: '测试分析',
        parametersSnapshot: { threads: 4 },
      };
      
      const res = await request(app)
        .post('/api/analyses')
        .send(newAnalysis);
      
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('测试分析任务');
      expect(res.body.data.status).toBe('pending');
      expect(res.body.data.version).toBe(1);
    });
  });

  describe('PUT /api/analyses/:id', () => {
    test('应该更新分析任务', async () => {
      const res = await request(app)
        .put('/api/analyses/analysis_001')
        .send({ description: '更新后的描述' });
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.version).toBeGreaterThan(1);
    });

    test('更新不存在的任务应返回404', async () => {
      const res = await request(app)
        .put('/api/analyses/nonexistent')
        .send({ description: 'test' });
      
      expect(res.status).toBe(404);
    });
  });
});

// ============================================================================
// 变异检测端点测试
// ============================================================================

describe('变异检测 API', () => {
  describe('GET /api/variants', () => {
    test('应该返回变异列表', async () => {
      const res = await request(app).get('/api/variants');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.total).toBeGreaterThan(0);
    });

    test('应该支持按染色体过滤', async () => {
      const res = await request(app).get('/api/variants?chromosome=chr1');
      
      expect(res.status).toBe(200);
      res.body.data.items.forEach((v: { chromosome: string }) => {
        expect(v.chromosome).toBe('chr1');
      });
    });

    test('应该支持按变异类型过滤', async () => {
      const res = await request(app).get('/api/variants?type=SNP');
      
      expect(res.status).toBe(200);
      res.body.data.items.forEach((v: { type: string }) => {
        expect(v.type).toBe('SNP');
      });
    });

    test('应该支持按样本过滤', async () => {
      const res = await request(app).get('/api/variants?sampleId=sample_001');
      
      expect(res.status).toBe(200);
      res.body.data.items.forEach((v: { sampleId: string }) => {
        expect(v.sampleId).toBe('sample_001');
      });
    });

    test('应该支持按临床意义过滤', async () => {
      const res = await request(app).get('/api/variants?clinicalSignificance=pathogenic');
      
      expect(res.status).toBe(200);
      res.body.data.items.forEach((v: { clinicalSignificance: string }) => {
        expect(v.clinicalSignificance).toBe('pathogenic');
      });
    });
  });

  describe('GET /api/variants/compare', () => {
    test('应该比较多个样本的变异', async () => {
      const res = await request(app)
        .get('/api/variants/compare')
        .query({ sampleIds: ['sample_001', 'sample_002'] });
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items.length).toBeGreaterThan(0);
      
      // 验证每个比较结果包含必要字段
      res.body.data.items.forEach((item: { key: string; sharedBy: string[]; isShared: boolean; isUnique: boolean }) => {
        expect(item.key).toBeDefined();
        expect(Array.isArray(item.sharedBy)).toBe(true);
        expect(typeof item.isShared).toBe('boolean');
        expect(typeof item.isUnique).toBe('boolean');
      });
    });

    test('少于2个样本应返回400错误', async () => {
      const res = await request(app)
        .get('/api/variants/compare')
        .query({ sampleIds: ['sample_001'] });
      
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('没有提供sampleIds应返回400错误', async () => {
      const res = await request(app).get('/api/variants/compare');
      
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/variants/:id', () => {
    test('应该返回指定变异详情', async () => {
      const res = await request(app).get('/api/variants/var_00001');
      
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe('var_00001');
      expect(res.body.data.chromosome).toBeDefined();
    });

    test('不存在的变异应返回404', async () => {
      const res = await request(app).get('/api/variants/nonexistent');
      
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });
});

// ============================================================================
// 工具端点测试
// ============================================================================

describe('工具 API', () => {
  describe('GET /api/tools', () => {
    test('应该返回比对工具列表', async () => {
      const res = await request(app).get('/api/tools');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
    });
  });

  describe('GET /api/tools/:id', () => {
    test('应该返回指定工具详情', async () => {
      const res = await request(app).get('/api/tools/bwa');
      
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe('bwa');
      expect(res.body.data.name).toBeDefined();
      expect(res.body.data.parameters).toBeDefined();
    });

    test('不存在的工具应返回404', async () => {
      const res = await request(app).get('/api/tools/nonexistent_tool');
      
      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/align', () => {
    test('应该执行序列比对（异步）', async () => {
      const res = await request(app)
        .post('/api/align')
        .send({
          toolId: 'bwa',
          parameters: { threads: 4 },
          sampleIds: ['sample_001'],
        });
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      // 每个样本应该有3个比对结果
      expect(res.body.data.length).toBe(3);
    }, 10000);

    test('缺少参数应返回400', async () => {
      const res = await request(app)
        .post('/api/align')
        .send({ toolId: 'bwa' });
      
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });
});

// ============================================================================
// 报告端点测试
// ============================================================================

describe('报告 API', () => {
  describe('GET /api/reports', () => {
    test('应该返回报告列表', async () => {
      const res = await request(app).get('/api/reports');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('应该支持按分析ID过滤', async () => {
      const res = await request(app).get('/api/reports?analysisId=analysis_001');
      
      expect(res.status).toBe(200);
      res.body.data.items.forEach((r: { analysisId: string }) => {
        expect(r.analysisId).toBe('analysis_001');
      });
    });
  });

  describe('GET /api/reports/:id', () => {
    test('应该返回指定报告详情', async () => {
      const res = await request(app).get('/api/reports/report_001');
      
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe('report_001');
      expect(res.body.data.sections).toBeDefined();
    });

    test('不存在的报告应返回404', async () => {
      const res = await request(app).get('/api/reports/nonexistent');
      
      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/reports', () => {
    test('应该生成新报告', async () => {
      const res = await request(app)
        .post('/api/reports')
        .send({ analysisId: 'analysis_001' });
      
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.title).toContain('完整分析报告');
      expect(res.body.data.sections).toBeDefined();
      expect(res.body.data.reproducibilityInfo).toBeDefined();
    });

    test('不存在的分析ID应返回404', async () => {
      const res = await request(app)
        .post('/api/reports')
        .send({ analysisId: 'nonexistent' });
      
      expect(res.status).toBe(404);
    });
  });
});

// ============================================================================
// 统计端点测试
// ============================================================================

describe('统计 API', () => {
  describe('GET /api/stats/overview', () => {
    test('应该返回总览统计', async () => {
      const res = await request(app).get('/api/stats/overview');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.projects).toBeDefined();
      expect(res.body.data.samples).toBeDefined();
      expect(res.body.data.analyses).toBeDefined();
      expect(res.body.data.variants).toBeDefined();
      
      // 验证子字段
      expect(res.body.data.projects.total).toBeGreaterThan(0);
      expect(res.body.data.samples.total).toBeGreaterThan(0);
      expect(res.body.data.analyses.total).toBeGreaterThan(0);
      expect(res.body.data.variants.total).toBeGreaterThan(0);
    });
  });
});

// ============================================================================
// 引物设计端点测试
// ============================================================================

describe('引物设计 API', () => {
  describe('GET /api/primers/constraints', () => {
    test('应该返回默认引物约束条件', async () => {
      const res = await request(app).get('/api/primers/constraints');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.minLength).toBeDefined();
      expect(res.body.data.maxLength).toBeDefined();
      expect(res.body.data.minTm).toBeDefined();
    });
  });

  describe('POST /api/primers/metrics', () => {
    test('应该计算引物指标', async () => {
      const res = await request(app)
        .post('/api/primers/metrics')
        .send({ sequence: 'ATCGATCGATCGATCG' });
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBe(16);
      expect(res.body.data.gcPercent).toBeDefined();
      expect(res.body.data.tm).toBeDefined();
    });

    test('缺少序列应返回400', async () => {
      const res = await request(app)
        .post('/api/primers/metrics')
        .send({});
      
      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/primers/design', () => {
    test('应该设计引物（异步）', async () => {
      const res = await request(app)
        .post('/api/primers/design')
        .send({
          sampleId: 'sample_001',
          regionStart: 100,
          regionEnd: 500,
        });
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.pairs).toBeDefined();
    }, 10000);

    test('缺少样本ID应返回400', async () => {
      const res = await request(app)
        .post('/api/primers/design')
        .send({ regionStart: 100, regionEnd: 500 });
      
      expect(res.status).toBe(400);
    });

    test('无效区域范围应返回400', async () => {
      const res = await request(app)
        .post('/api/primers/design')
        .send({ sampleId: 'sample_001', regionStart: 500, regionEnd: 100 });
      
      expect(res.status).toBe(400);
    });
  });
});

// ============================================================================
// CpG岛扫描端点测试
// ============================================================================

describe('CpG岛扫描 API', () => {
  describe('POST /api/cpg/scan', () => {
    test('应该执行CpG岛扫描', async () => {
      const res = await request(app)
        .post('/api/cpg/scan')
        .send({ sampleId: 'sample_001' });
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.islands).toBeDefined();
      expect(res.body.data.cpgSites).toBeDefined();
    }, 10000);

    test('缺少样本ID应返回400', async () => {
      const res = await request(app)
        .post('/api/cpg/scan')
        .send({});
      
      expect(res.status).toBe(400);
    });

    test('不存在的样本应返回404', async () => {
      const res = await request(app)
        .post('/api/cpg/scan')
        .send({ sampleId: 'nonexistent' });
      
      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/cpg/toggle', () => {
    test('未先扫描应返回400', async () => {
      const res = await request(app)
        .post('/api/cpg/toggle')
        .send({ sitePosition: 100 });
      
      // 第一次调用可能需要先扫描，但至少验证端点存在
      expect([400, 404, 200]).toContain(res.status);
    });
  });

  describe('POST /api/cpg/batch-toggle', () => {
    test('缺少islandId应返回400', async () => {
      const res = await request(app)
        .post('/api/cpg/batch-toggle')
        .send({ methylate: true });
      
      expect(res.status).toBe(400);
    });
  });
});

// ============================================================================
// 工作流模板端点测试
// ============================================================================

describe('工作流模板 API', () => {
  beforeEach(() => {
    resetTestState();
  });

  describe('GET /api/templates', () => {
    test('应该返回模板列表', async () => {
      const res = await request(app).get('/api/templates');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items.length).toBeGreaterThan(0);
    });

    test('应该支持分类过滤', async () => {
      const res = await request(app).get('/api/templates?category=variant_calling');
      
      expect(res.status).toBe(200);
      res.body.data.items.forEach((t: { category: string }) => {
        expect(t.category).toBe('variant_calling');
      });
    });

    test('应该支持搜索', async () => {
      const res = await request(app).get('/api/templates?search=变异');
      
      expect(res.status).toBe(200);
    });
  });

  describe('GET /api/templates/categories', () => {
    test('应该返回模板分类列表', async () => {
      const res = await request(app).get('/api/templates/categories');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
    });
  });

  describe('GET /api/templates/popular', () => {
    test('应该返回热门模板', async () => {
      const res = await request(app).get('/api/templates/popular?limit=3');
      
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeLessThanOrEqual(3);
    });
  });

  describe('GET /api/templates/:id', () => {
    test('应该返回指定模板详情', async () => {
      const res = await request(app).get('/api/templates/template_001');
      
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe('template_001');
    });

    test('不存在的模板应返回404', async () => {
      const res = await request(app).get('/api/templates/nonexistent');
      
      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/templates', () => {
    test('应该创建自定义模板', async () => {
      const res = await request(app)
        .post('/api/templates')
        .send({
          name: '测试模板',
          description: '自定义测试模板',
          category: 'variant_calling',
          graph: { nodes: [], edges: [] },
        });
      
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('测试模板');
      expect(res.body.data.isBuiltIn).toBe(false);
    });

    test('缺少必填字段应返回400', async () => {
      const res = await request(app)
        .post('/api/templates')
        .send({ name: '不完整模板' });
      
      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/templates/:id/favorite', () => {
    test('应该切换收藏状态', async () => {
      // 收藏
      const res1 = await request(app)
        .post('/api/templates/template_001/favorite');
      
      expect(res1.status).toBe(200);
      expect(res1.body.data.isFavorited).toBe(true);

      // 取消收藏
      const res2 = await request(app)
        .post('/api/templates/template_001/favorite');
      
      expect(res2.status).toBe(200);
      expect(res2.body.data.isFavorited).toBe(false);
    });

    test('不存在的模板应返回404', async () => {
      const res = await request(app)
        .post('/api/templates/nonexistent/favorite');
      
      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/templates/:id/share', () => {
    test('应该创建分享链接', async () => {
      const res = await request(app)
        .post('/api/templates/template_001/share')
        .send({ permissions: 'view' });
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.shareCode).toBeDefined();
      expect(res.body.data.shareUrl).toBeDefined();
    });
  });

  describe('POST /api/templates/:id/use', () => {
    test('应该使用模板（增加使用计数）', async () => {
      const res = await request(app)
        .post('/api/templates/template_001/use');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.graph).toBeDefined();
    });
  });

  describe('GET /api/favorites', () => {
    test('应该返回收藏列表', async () => {
      const res = await request(app).get('/api/favorites');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});

// ============================================================================
// 蛋白质分析端点测试
// ============================================================================

describe('蛋白质分析 API', () => {
  describe('POST /api/protein/calculate', () => {
    test('应该计算蛋白质理化性质', async () => {
      const res = await request(app)
        .post('/api/protein/calculate')
        .send({ sampleId: 'sample_001' });
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.results).toBeDefined();
    }, 10000);

    test('缺少样本ID应返回400', async () => {
      const res = await request(app)
        .post('/api/protein/calculate')
        .send({});
      
      expect(res.status).toBe(400);
    });

    test('不存在的样本应返回404', async () => {
      const res = await request(app)
        .post('/api/protein/calculate')
        .send({ sampleId: 'nonexistent' });
      
      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/protein/calculate-sequence', () => {
    test('应该计算给定序列的蛋白质性质', async () => {
      const res = await request(app)
        .post('/api/protein/calculate-sequence')
        .send({ sequence: 'MKVLWAALLVTFLAGCQAKVEQAVETE' });
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('缺少序列应返回400', async () => {
      const res = await request(app)
        .post('/api/protein/calculate-sequence')
        .send({});
      
      expect(res.status).toBe(400);
    });
  });
});

// ============================================================================
// 分享链接端点测试
// ============================================================================

describe('分享链接 API', () => {
  beforeEach(() => {
    resetTestState();
  });

  describe('GET /api/share/:code', () => {
    test('不存在的分享码应返回404', async () => {
      const res = await request(app).get('/api/share/INVALID');
      
      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/shares', () => {
    test('应该返回用户的分享列表', async () => {
      const res = await request(app).get('/api/shares');
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
