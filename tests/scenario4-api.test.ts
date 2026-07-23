/**
 * @jest-environment node
 */
/**
 * 测试场景4：API 单元测试覆盖
 *
 * 业务场景：对 API 进行单元测试覆盖，函数覆盖率达到 80%。
 *
 * 测试覆盖：
 * - 健康检查端点
 * - 项目 CRUD
 * - 批次和样本查询
 * - 分析任务管理
 * - 变异查询和比对
 * - 比对工具端点
 * - 报告生成
 * - 统计概览
 * - 引物设计
 * - CpG岛扫描
 * - 工作流模板管理
 * - 收藏和分享
 * - 蛋白质分析
 */
import request from 'supertest';
import { app } from '../api/index';

describe('场景4：API 单元测试', () => {
  describe('健康检查', () => {
    test('GET /api/health 应返回服务状态', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('ok');
      expect(typeof res.body.data.uptime).toBe('number');
    });
  });

  describe('项目管理 API', () => {
    test('GET /api/projects 应返回分页项目列表', async () => {
      const res = await request(app).get('/api/projects');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('items');
      expect(res.body.data).toHaveProperty('total');
      expect(res.body.data).toHaveProperty('page');
      expect(Array.isArray(res.body.data.items)).toBe(true);
    });

    test('GET /api/projects 应支持分页参数', async () => {
      const res = await request(app)
        .get('/api/projects')
        .query({ page: 1, pageSize: 2 });
      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBeLessThanOrEqual(2);
      expect(res.body.data.pageSize).toBe(2);
    });

    test('GET /api/projects 应支持搜索', async () => {
      const res = await request(app)
        .get('/api/projects')
        .query({ search: '肿瘤' });
      expect(res.status).toBe(200);
      // 搜索结果中的项目名称或描述应包含关键词
      res.body.data.items.forEach((p: { name: string; description: string }) => {
        const matches = p.name.includes('肿瘤') || p.description.includes('肿瘤');
        expect(matches).toBe(true);
      });
    });

    test('GET /api/projects/:id 应返回单个项目', async () => {
      const listRes = await request(app).get('/api/projects');
      const firstProject = listRes.body.data.items[0];
      const res = await request(app).get(`/api/projects/${firstProject.id}`);
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(firstProject.id);
    });

    test('GET /api/projects/:id 不存在时返回404', async () => {
      const res = await request(app).get('/api/projects/nonexistent_id');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    test('POST /api/projects 应创建新项目', async () => {
      const res = await request(app)
        .post('/api/projects')
        .send({
          name: '测试项目',
          description: '这是一个测试项目',
          organism: 'Human',
          principalInvestigator: '测试研究员',
        });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('测试项目');
      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.status).toBe('active');
    });
  });

  describe('批次 API', () => {
    test('GET /api/batches 应返回批次列表', async () => {
      const res = await request(app).get('/api/batches');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.items)).toBe(true);
    });

    test('GET /api/batches 应支持按项目过滤', async () => {
      const projRes = await request(app).get('/api/projects');
      const projectId = projRes.body.data.items[0]?.id;
      if (projectId) {
        const res = await request(app)
          .get('/api/batches')
          .query({ projectId });
        expect(res.status).toBe(200);
        res.body.data.items.forEach((b: { projectId: string }) => {
          expect(b.projectId).toBe(projectId);
        });
      }
    });

    test('GET /api/batches/:id 不存在时返回404', async () => {
      const res = await request(app).get('/api/batches/nonexistent');
      expect(res.status).toBe(404);
    });
  });

  describe('样本 API', () => {
    test('GET /api/samples 应返回分页样本列表', async () => {
      const res = await request(app).get('/api/samples');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveProperty('items');
      expect(res.body.data).toHaveProperty('total');
    });

    test('GET /api/samples/:id 应返回单个样本', async () => {
      const listRes = await request(app).get('/api/samples');
      const firstSample = listRes.body.data.items[0];
      if (firstSample) {
        const res = await request(app).get(`/api/samples/${firstSample.id}`);
        expect(res.status).toBe(200);
        expect(res.body.data.id).toBe(firstSample.id);
      }
    });

    test('GET /api/samples/:id 不存在时返回404', async () => {
      const res = await request(app).get('/api/samples/nonexistent');
      expect(res.status).toBe(404);
    });

    test('GET /api/samples 应支持搜索', async () => {
      const res = await request(app)
        .get('/api/samples')
        .query({ search: 'DNA' });
      expect(res.status).toBe(200);
    });
  });

  describe('分析任务 API', () => {
    test('GET /api/analyses 应返回分析列表', async () => {
      const res = await request(app).get('/api/analyses');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.items)).toBe(true);
    });

    test('GET /api/analyses 应支持状态过滤', async () => {
      const res = await request(app)
        .get('/api/analyses')
        .query({ status: 'completed' });
      expect(res.status).toBe(200);
      res.body.data.items.forEach((a: { status: string }) => {
        expect(a.status).toBe('completed');
      });
    });

    test('POST /api/analyses 应创建分析任务', async () => {
      const res = await request(app)
        .post('/api/analyses')
        .send({
          name: '测试分析',
          projectId: 'proj_001',
          sampleIds: ['sample_001'],
          description: '测试',
          parametersSnapshot: { threads: 4 },
        });
      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('pending');
      expect(res.body.data.version).toBe(1);
    });

    test('GET /api/analyses/:id 不存在时返回404', async () => {
      const res = await request(app).get('/api/analyses/nonexistent');
      expect(res.status).toBe(404);
    });
  });

  describe('变异 API', () => {
    test('GET /api/variants 应返回变异列表', async () => {
      const res = await request(app).get('/api/variants');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.items)).toBe(true);
    });

    test('GET /api/variants 应支持按染色体过滤', async () => {
      const res = await request(app)
        .get('/api/variants')
        .query({ chromosome: 'chr1' });
      expect(res.status).toBe(200);
      res.body.data.items.forEach((v: { chromosome: string }) => {
        expect(v.chromosome).toBe('chr1');
      });
    });

    test('GET /api/variants 应支持按类型过滤', async () => {
      const res = await request(app)
        .get('/api/variants')
        .query({ type: 'SNP' });
      expect(res.status).toBe(200);
      res.body.data.items.forEach((v: { type: string }) => {
        expect(v.type).toBe('SNP');
      });
    });

    test('GET /api/variants/compare 应比对多样本变异', async () => {
      // 先获取样本
      const sampleRes = await request(app).get('/api/samples');
      const samples = sampleRes.body.data.items.slice(0, 3);
      const sampleIds = samples.map((s: { id: string }) => s.id);

      const res = await request(app)
        .get('/api/variants/compare')
        .query({ sampleIds: sampleIds });
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.items)).toBe(true);

      // 每个结果应包含共享信息
      if (res.body.data.items.length > 0) {
        const first = res.body.data.items[0];
        expect(first).toHaveProperty('sharedBy');
        expect(first).toHaveProperty('isShared');
        expect(first).toHaveProperty('isUnique');
      }
    });

    test('GET /api/variants/compare 少于2个样本应返回400', async () => {
      const res = await request(app)
        .get('/api/variants/compare')
        .query({ sampleIds: ['sample_001'] });
      expect(res.status).toBe(400);
    });

    test('GET /api/variants/compare 不提供样本应返回400', async () => {
      const res = await request(app).get('/api/variants/compare');
      expect(res.status).toBe(400);
    });

    test('GET /api/variants/:id 不存在时返回404', async () => {
      const res = await request(app).get('/api/variants/nonexistent');
      expect(res.status).toBe(404);
    });
  });

  describe('工具 API', () => {
    test('GET /api/tools 应返回比对工具列表', async () => {
      const res = await request(app).get('/api/tools');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
    });

    test('GET /api/tools/:id 应返回单个工具', async () => {
      const res = await request(app).get('/api/tools/bwa');
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe('bwa');
    });

    test('GET /api/tools/:id 不存在时返回404', async () => {
      const res = await request(app).get('/api/tools/nonexistent');
      expect(res.status).toBe(404);
    });
  });

  describe('比对 API', () => {
    test('POST /api/align 应执行序列比对', async () => {
      const res = await request(app)
        .post('/api/align')
        .send({
          toolId: 'bwa',
          sampleIds: ['sample_001'],
          parameters: { threads: 4 },
        });
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
    }, 10000);

    test('POST /api/align 参数不完整应返回400', async () => {
      const res = await request(app)
        .post('/api/align')
        .send({ toolId: 'bwa' });
      expect(res.status).toBe(400);
    });
  });

  describe('报告 API', () => {
    test('GET /api/reports 应返回报告列表', async () => {
      const res = await request(app).get('/api/reports');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.items)).toBe(true);
    });

    test('POST /api/reports 应生成分析报告', async () => {
      // 先获取一个分析记录
      const analysisRes = await request(app).get('/api/analyses');
      const analysis = analysisRes.body.data.items[0];

      if (analysis) {
        const res = await request(app)
          .post('/api/reports')
          .send({ analysisId: analysis.id });
        expect(res.status).toBe(201);
        expect(res.body.data).toHaveProperty('sections');
        expect(res.body.data).toHaveProperty('reproducibilityInfo');
        expect(res.body.data.reproducibilityInfo).toHaveProperty('commandLines');
      }
    });

    test('POST /api/reports 不存在的分析应返回404', async () => {
      const res = await request(app)
        .post('/api/reports')
        .send({ analysisId: 'nonexistent' });
      expect(res.status).toBe(404);
    });

    test('GET /api/reports/:id 不存在时返回404', async () => {
      const res = await request(app).get('/api/reports/nonexistent');
      expect(res.status).toBe(404);
    });
  });

  describe('统计 API', () => {
    test('GET /api/stats/overview 应返回统计概览', async () => {
      const res = await request(app).get('/api/stats/overview');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveProperty('projects');
      expect(res.body.data).toHaveProperty('samples');
      expect(res.body.data).toHaveProperty('analyses');
      expect(res.body.data).toHaveProperty('variants');
      expect(res.body.data.projects).toHaveProperty('total');
      expect(res.body.data.analyses).toHaveProperty('completed');
      expect(res.body.data.analyses).toHaveProperty('running');
    });
  });

  describe('引物设计 API', () => {
    test('GET /api/primers/constraints 应返回默认约束', async () => {
      const res = await request(app).get('/api/primers/constraints');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveProperty('minLength');
      expect(res.body.data).toHaveProperty('maxLength');
      expect(res.body.data).toHaveProperty('minTm');
    });

    test('POST /api/primers/metrics 应计算引物指标', async () => {
      const res = await request(app)
        .post('/api/primers/metrics')
        .send({ sequence: 'ATCGATCGATCGATCG' });
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveProperty('gcPercent');
      expect(res.body.data).toHaveProperty('tm');
    });

    test('POST /api/primers/metrics 无序列应返回400', async () => {
      const res = await request(app)
        .post('/api/primers/metrics')
        .send({});
      expect(res.status).toBe(400);
    });

    test('POST /api/primers/design 应设计引物', async () => {
      const sampleRes = await request(app).get('/api/samples');
      const sample = sampleRes.body.data.items[0];

      if (sample) {
        const res = await request(app)
          .post('/api/primers/design')
          .send({
            sampleId: sample.id,
            regionStart: 100,
            regionEnd: 500,
          });
        expect(res.status).toBe(200);
        expect(res.body.data).toHaveProperty('pairs');
        expect(res.body.data).toHaveProperty('forwardCandidates');
      }
    }, 10000);

    test('POST /api/primers/design 无sampleId应返回400', async () => {
      const res = await request(app)
        .post('/api/primers/design')
        .send({ regionStart: 100, regionEnd: 500 });
      expect(res.status).toBe(400);
    });
  });

  describe('CpG 岛扫描 API', () => {
    test('POST /api/cpg/scan 应执行扫描', async () => {
      const sampleRes = await request(app).get('/api/samples');
      const sample = sampleRes.body.data.items[0];

      if (sample) {
        const res = await request(app)
          .post('/api/cpg/scan')
          .send({ sampleId: sample.id });
        expect(res.status).toBe(200);
        expect(res.body.data).toHaveProperty('islands');
        expect(res.body.data).toHaveProperty('cpgSites');
        expect(res.body.data).toHaveProperty('totalIslands');
      }
    }, 10000);

    test('POST /api/cpg/scan 无sampleId应返回400', async () => {
      const res = await request(app).post('/api/cpg/scan').send({});
      expect(res.status).toBe(400);
    });

    test('POST /api/cpg/toggle 切换甲基化状态', async () => {
      // 先执行扫描
      const sampleRes = await request(app).get('/api/samples');
      const sample = sampleRes.body.data.items[0];

      if (sample) {
        const scanRes = await request(app)
          .post('/api/cpg/scan')
          .send({ sampleId: sample.id });
        const scanResult = scanRes.body.data;

        if (scanResult.cpgSites.length > 0) {
          const firstSite = scanResult.cpgSites[0];
          const toggleRes = await request(app)
            .post('/api/cpg/toggle')
            .send({
              sitePosition: firstSite.position,
              scanResult,
            });
          expect(toggleRes.status).toBe(200);
          expect(toggleRes.body.data).toHaveProperty('previousState');
          expect(toggleRes.body.data).toHaveProperty('newState');
        }
      }
    }, 10000);
  });

  describe('工作流模板 API', () => {
    test('GET /api/templates 应返回模板列表', async () => {
      const res = await request(app).get('/api/templates');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.items)).toBe(true);
    });

    test('GET /api/templates/categories 应返回分类列表', async () => {
      const res = await request(app).get('/api/templates/categories');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
    });

    test('GET /api/templates/popular 应返回热门模板', async () => {
      const res = await request(app).get('/api/templates/popular');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    test('POST /api/templates 应创建自定义模板', async () => {
      const res = await request(app)
        .post('/api/templates')
        .send({
          name: '测试工作流',
          description: '测试用工作流模板',
          category: 'variant_calling',
          tags: ['test'],
          graph: {
            nodes: [
              { id: 'n1', type: 'input', label: '输入', position: { x: 0, y: 0 }, inputPorts: [], outputPorts: [{ id: 'out-1' }] },
            ],
            edges: [],
          },
        });
      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('测试工作流');
      expect(res.body.data.isBuiltIn).toBe(false);
    });

    test('POST /api/templates 缺少必填字段应返回400', async () => {
      const res = await request(app)
        .post('/api/templates')
        .send({ name: '不完整模板' });
      expect(res.status).toBe(400);
    });

    test('GET /api/templates/:id 收藏切换功能', async () => {
      // 获取一个内置模板
      const templatesRes = await request(app).get('/api/templates');
      const builtInTemplate = templatesRes.body.data.items.find(
        (t: { isBuiltIn: boolean }) => t.isBuiltIn
      );

      if (builtInTemplate) {
        // 收藏
        const favRes = await request(app)
          .post(`/api/templates/${builtInTemplate.id}/favorite`);
        expect(favRes.status).toBe(200);
        expect(favRes.body.data.isFavorited).toBe(true);

        // 取消收藏
        const unfavRes = await request(app)
          .post(`/api/templates/${builtInTemplate.id}/favorite`);
        expect(unfavRes.status).toBe(200);
        expect(unfavRes.body.data.isFavorited).toBe(false);
      }
    });

    test('POST /api/templates/:id/share 应创建分享链接', async () => {
      const templatesRes = await request(app).get('/api/templates');
      const template = templatesRes.body.data.items[0];

      if (template) {
        const res = await request(app)
          .post(`/api/templates/${template.id}/share`)
          .send({ permissions: 'view', expiresInDays: 7 });
        expect(res.status).toBe(200);
        expect(res.body.data).toHaveProperty('shareCode');
        expect(res.body.data).toHaveProperty('shareUrl');
      }
    });

    test('GET /api/favorites 应返回收藏列表', async () => {
      const res = await request(app).get('/api/favorites');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.items)).toBe(true);
    });
  });

  describe('分享链接 API', () => {
    test('GET /api/share/:code 应能访问分享的模板', async () => {
      // 先创建分享
      const templatesRes = await request(app).get('/api/templates');
      const template = templatesRes.body.data.items[0];

      if (template) {
        const shareRes = await request(app)
          .post(`/api/templates/${template.id}/share`)
          .send({ permissions: 'view' });
        const shareCode = shareRes.body.data.shareCode;

        const res = await request(app).get(`/api/share/${shareCode}`);
        expect(res.status).toBe(200);
        expect(res.body.data).toHaveProperty('template');
        expect(res.body.data).toHaveProperty('permissions');
      }
    });

    test('GET /api/share/:code 无效code应返回404', async () => {
      const res = await request(app).get('/api/share/INVALID');
      expect(res.status).toBe(404);
    });

    test('GET /api/shares 应返回我的分享列表', async () => {
      const res = await request(app).get('/api/shares');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.items)).toBe(true);
    });
  });

  describe('蛋白质分析 API', () => {
    test('POST /api/protein/calculate 应计算蛋白质性质', async () => {
      const sampleRes = await request(app).get('/api/samples');
      const sample = sampleRes.body.data.items[0];

      if (sample) {
        const res = await request(app)
          .post('/api/protein/calculate')
          .send({ sampleId: sample.id, windowSize: 9 });
        expect(res.status).toBe(200);
        expect(res.body.data).toHaveProperty('results');
      }
    }, 10000);

    test('POST /api/protein/calculate-sequence 应直接分析序列', async () => {
      const res = await request(app)
        .post('/api/protein/calculate-sequence')
        .send({ sequence: 'MVLSPADKTNVKAAWGKVGAHAGEYGAEALERMFLSFPTTKTYFPHF' });
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveProperty('properties');
      expect(res.body.data).toHaveProperty('aminoAcidCounts');
    });

    test('POST /api/protein/calculate-sequence 无序列应返回400', async () => {
      const res = await request(app)
        .post('/api/protein/calculate-sequence')
        .send({});
      expect(res.status).toBe(400);
    });
  });

  describe('补充API覆盖：未覆盖端点', () => {
    test('GET /api/batches/:id 应返回单个批次', async () => {
      const listRes = await request(app).get('/api/batches');
      const batch = listRes.body.data.items[0];
      if (batch) {
        const res = await request(app).get(`/api/batches/${batch.id}`);
        expect(res.status).toBe(200);
        expect(res.body.data.id).toBe(batch.id);
      }
    });

    test('GET /api/analyses/:id 应返回单个分析', async () => {
      const listRes = await request(app).get('/api/analyses');
      const analysis = listRes.body.data.items[0];
      if (analysis) {
        const res = await request(app).get(`/api/analyses/${analysis.id}`);
        expect(res.status).toBe(200);
        expect(res.body.data.id).toBe(analysis.id);
      }
    });

    test('PUT /api/analyses/:id 应更新分析并递增版本', async () => {
      // 先创建一个分析
      const createRes = await request(app)
        .post('/api/analyses')
        .send({
          name: '待更新分析',
          projectId: 'proj_001',
          sampleIds: ['sample_001'],
          description: '测试更新',
          parametersSnapshot: {},
        });
      const analysisId = createRes.body.data.id;
      const originalVersion = createRes.body.data.version;

      const res = await request(app)
        .put(`/api/analyses/${analysisId}`)
        .send({ name: '更新后的名称', status: 'running' });
      expect(res.status).toBe(200);
      expect(res.body.data.version).toBe(originalVersion + 1);
      expect(res.body.data.name).toBe('更新后的名称');
    });

    test('PUT /api/analyses/:id 不存在返回404', async () => {
      const res = await request(app)
        .put('/api/analyses/nonexistent')
        .send({ name: 'test' });
      expect(res.status).toBe(404);
    });

    test('GET /api/variants/:id 应返回单个变异', async () => {
      const listRes = await request(app).get('/api/variants');
      const variant = listRes.body.data.items[0];
      if (variant) {
        const res = await request(app).get(`/api/variants/${variant.id}`);
        expect(res.status).toBe(200);
        expect(res.body.data.id).toBe(variant.id);
      }
    });

    test('GET /api/variants 应支持effect和clinicalSignificance过滤', async () => {
      const res = await request(app)
        .get('/api/variants')
        .query({ effect: 'missense', clinicalSignificance: 'pathogenic' });
      expect(res.status).toBe(200);
    });

    test('GET /api/reports/:id 应返回单个报告', async () => {
      const listRes = await request(app).get('/api/reports');
      const report = listRes.body.data.items[0];
      if (report) {
        const res = await request(app).get(`/api/reports/${report.id}`);
        expect(res.status).toBe(200);
        expect(res.body.data.id).toBe(report.id);
      }
    });

    test('GET /api/reports 应支持按analysisId过滤', async () => {
      const analysesRes = await request(app).get('/api/analyses');
      const analysis = analysesRes.body.data.items[0];
      if (analysis) {
        const res = await request(app)
          .get('/api/reports')
          .query({ analysisId: analysis.id });
        expect(res.status).toBe(200);
      }
    });

    test('POST /api/templates 完整字段创建', async () => {
      const res = await request(app)
        .post('/api/templates')
        .send({
          name: '完整测试模板',
          description: '完整描述',
          category: 'alignment',
          tags: ['test', 'alignment'],
          graph: {
            nodes: [
              { id: 'in', type: 'input', label: '输入', position: { x: 0, y: 0 }, inputPorts: [], outputPorts: [{ id: 'o' }] },
              { id: 'out', type: 'output', label: '输出', position: { x: 200, y: 0 }, inputPorts: [{ id: 'i' }], outputPorts: [] },
            ],
            edges: [{ id: 'e1', source: 'in', target: 'out', sourcePort: 'o', targetPort: 'i' }],
          },
          parameters: { threads: 4 },
          estimatedRuntime: '30分钟',
          difficulty: 'beginner',
        });
      expect(res.status).toBe(201);
      expect(res.body.data.version).toBe('1.0.0');
      expect(res.body.data.requirements).toBeDefined();
    });

    test('PUT /api/templates/:id 应更新自定义模板', async () => {
      // 先创建
      const createRes = await request(app)
        .post('/api/templates')
        .send({
          name: '待更新模板',
          category: 'custom',
          graph: { nodes: [], edges: [] },
        });
      const templateId = createRes.body.data.id;

      const res = await request(app)
        .put(`/api/templates/${templateId}`)
        .send({ name: '已更新模板', description: '更新描述' });
      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('已更新模板');
    });

    test('PUT /api/templates/:id 内置模板不可修改返回400', async () => {
      const templatesRes = await request(app).get('/api/templates');
      const builtIn = templatesRes.body.data.items.find((t: { isBuiltIn: boolean }) => t.isBuiltIn);
      if (builtIn) {
        const res = await request(app)
          .put(`/api/templates/${builtIn.id}`)
          .send({ name: 'hack' });
        expect(res.status).toBe(400);
      }
    });

    test('PUT /api/templates/:id 不存在返回404', async () => {
      const res = await request(app)
        .put('/api/templates/nonexistent_id')
        .send({ name: 'test' });
      expect(res.status).toBe(404);
    });

    test('DELETE /api/templates/:id 应删除自定义模板', async () => {
      const createRes = await request(app)
        .post('/api/templates')
        .send({
          name: '待删除模板',
          category: 'custom',
          graph: { nodes: [], edges: [] },
        });
      const templateId = createRes.body.data.id;

      const res = await request(app).delete(`/api/templates/${templateId}`);
      expect(res.status).toBe(200);

      // 验证已删除
      const getRes = await request(app).get(`/api/templates/${templateId}`);
      expect(getRes.status).toBe(404);
    });

    test('DELETE /api/templates/:id 内置模板不可删除返回400', async () => {
      const templatesRes = await request(app).get('/api/templates');
      const builtIn = templatesRes.body.data.items.find((t: { isBuiltIn: boolean }) => t.isBuiltIn);
      if (builtIn) {
        const res = await request(app).delete(`/api/templates/${builtIn.id}`);
        expect(res.status).toBe(400);
      }
    });

    test('DELETE /api/templates/:id 不存在返回404', async () => {
      const res = await request(app).delete('/api/templates/nonexistent_id');
      expect(res.status).toBe(404);
    });

    test('POST /api/templates/:id/use 应加载模板并增加使用计数', async () => {
      const templatesRes = await request(app).get('/api/templates');
      const template = templatesRes.body.data.items[0];
      if (template) {
        const res = await request(app).post(`/api/templates/${template.id}/use`);
        expect(res.status).toBe(200);
        expect(res.body.data).toHaveProperty('graph');
        expect(res.body.data).toHaveProperty('parameters');
      }
    });

    test('POST /api/templates/:id/use 不存在返回404', async () => {
      const res = await request(app).post('/api/templates/nonexistent/use');
      expect(res.status).toBe(404);
    });

    test('GET /api/templates/:id 应返回单个模板含isFavorited', async () => {
      const templatesRes = await request(app).get('/api/templates');
      const template = templatesRes.body.data.items[0];
      if (template) {
        const res = await request(app).get(`/api/templates/${template.id}`);
        expect(res.status).toBe(200);
        expect(res.body.data).toHaveProperty('isFavorited');
      }
    });

    test('POST /api/templates/:id/favorite 不存在模板返回404', async () => {
      const res = await request(app).post('/api/templates/nonexistent/favorite');
      expect(res.status).toBe(404);
    });

    test('POST /api/templates/:id/share 不存在模板返回404', async () => {
      const res = await request(app)
        .post('/api/templates/nonexistent/share')
        .send({ permissions: 'view' });
      expect(res.status).toBe(404);
    });

    test('GET /api/templates 支持isBuiltIn和isFavorite过滤', async () => {
      const res = await request(app)
        .get('/api/templates')
        .query({ isBuiltIn: 'true', sortBy: 'favoriteCount' });
      expect(res.status).toBe(200);
      res.body.data.items.forEach((t: { isBuiltIn: boolean }) => {
        expect(t.isBuiltIn).toBe(true);
      });
    });

    test('GET /api/templates 支持搜索过滤', async () => {
      const res = await request(app)
        .get('/api/templates')
        .query({ search: '比对' });
      expect(res.status).toBe(200);
    });

    test('GET /api/templates/popular 支持limit参数', async () => {
      const res = await request(app)
        .get('/api/templates/popular')
        .query({ limit: 3 });
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeLessThanOrEqual(3);
    });

    test('DELETE /api/share/:id 应撤销分享链接', async () => {
      // 先创建分享
      const templatesRes = await request(app).get('/api/templates');
      const template = templatesRes.body.data.items[0];
      if (template) {
        const shareRes = await request(app)
          .post(`/api/templates/${template.id}/share`)
          .send({ permissions: 'view' });
        const shareId = shareRes.body.data.id;

        const delRes = await request(app).delete(`/api/share/${shareId}`);
        expect(delRes.status).toBe(200);
      }
    });

    test('DELETE /api/share/:id 不存在或无权限返回404', async () => {
      const res = await request(app).delete('/api/share/nonexistent_id');
      expect(res.status).toBe(404);
    });

    test('GET /api/share/:code 过期链接返回410', async () => {
      // 创建已过期的分享（expiresInDays: 0表示过去）
      const templatesRes = await request(app).get('/api/templates');
      const template = templatesRes.body.data.items[0];
      if (template) {
        // 直接用负数天数让其过期
        const shareRes = await request(app)
          .post(`/api/templates/${template.id}/share`)
          .send({ permissions: 'view', expiresInDays: -1 });
        const shareCode = shareRes.body.data.shareCode;

        const res = await request(app).get(`/api/share/${shareCode}`);
        expect([404, 410]).toContain(res.status);
      }
    });

    test('POST /api/cpg/batch-toggle 应批量切换甲基化', async () => {
      const sampleRes = await request(app).get('/api/samples');
      const sample = sampleRes.body.data.items[0];
      if (sample) {
        const scanRes = await request(app)
          .post('/api/cpg/scan')
          .send({ sampleId: sample.id });
        const scanResult = scanRes.body.data;

        if (scanResult.islands.length > 0) {
          const islandId = scanResult.islands[0].id;
          const res = await request(app)
            .post('/api/cpg/batch-toggle')
            .send({ islandId, methylate: true, scanResult });
          expect(res.status).toBe(200);
          expect(res.body.data).toHaveProperty('changedCount');
          expect(res.body.data.islandId).toBe(islandId);
        }
      }
    }, 10000);

    test('POST /api/cpg/batch-toggle 无islandId返回400', async () => {
      const res = await request(app)
        .post('/api/cpg/batch-toggle')
        .send({});
      expect(res.status).toBe(400);
    });

    test('POST /api/cpg/toggle 无sitePosition返回400', async () => {
      const res = await request(app)
        .post('/api/cpg/toggle')
        .send({});
      expect(res.status).toBe(400);
    });

    test('POST /api/cpg/scan 样本不存在返回404', async () => {
      const res = await request(app)
        .post('/api/cpg/scan')
        .send({ sampleId: 'nonexistent' });
      expect(res.status).toBe(404);
    });

    test('POST /api/cpg/scan 无sampleId返回400', async () => {
      const res = await request(app).post('/api/cpg/scan').send({});
      expect(res.status).toBe(400);
    });

    test('POST /api/primers/design 无区域范围返回400', async () => {
      const res = await request(app)
        .post('/api/primers/design')
        .send({ sampleId: 'sample_001' });
      expect(res.status).toBe(400);
    });

    test('POST /api/primers/design 样本不存在返回404', async () => {
      const res = await request(app)
        .post('/api/primers/design')
        .send({ sampleId: 'nonexistent', regionStart: 100, regionEnd: 500 });
      expect(res.status).toBe(404);
    });

    test('POST /api/primers/design 无效区域范围返回400', async () => {
      const sampleRes = await request(app).get('/api/samples');
      const sample = sampleRes.body.data.items[0];
      if (sample) {
        const res = await request(app)
          .post('/api/primers/design')
          .send({ sampleId: sample.id, regionStart: 500, regionEnd: 100 });
        expect(res.status).toBe(400);
      }
    });

    test('POST /api/align 参数不完整(sampleIds为空)返回400', async () => {
      const res = await request(app)
        .post('/api/align')
        .send({ toolId: 'bwa', sampleIds: [] });
      expect(res.status).toBe(400);
    });

    test('POST /api/protein/calculate 无sampleId返回400', async () => {
      const res = await request(app).post('/api/protein/calculate').send({});
      expect(res.status).toBe(400);
    });

    test('POST /api/protein/calculate 样本不存在返回404', async () => {
      const res = await request(app)
        .post('/api/protein/calculate')
        .send({ sampleId: 'nonexistent' });
      expect(res.status).toBe(404);
    });

    test('GET /api/samples 支持batchId和projectId过滤', async () => {
      const batchesRes = await request(app).get('/api/batches');
      const batch = batchesRes.body.data.items[0];
      if (batch) {
        const res = await request(app)
          .get('/api/samples')
          .query({ batchId: batch.id, projectId: batch.projectId });
        expect(res.status).toBe(200);
      }
    });

    test('GET /api/analyses 支持projectId和batchId过滤', async () => {
      const res = await request(app)
        .get('/api/analyses')
        .query({ projectId: 'proj_001', status: 'completed' });
      expect(res.status).toBe(200);
    });

    test('GET /api/projects 支持排序参数', async () => {
      const res = await request(app)
        .get('/api/projects')
        .query({ sortBy: 'name', sortOrder: 'asc', pageSize: 5 });
      expect(res.status).toBe(200);
      expect(res.body.data.pageSize).toBe(5);
    });
  });
});
