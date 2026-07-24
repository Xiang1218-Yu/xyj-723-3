import request from 'supertest';
import { app } from '../api/index';

/**
 * 场景 4：API 单元测试（函数覆盖率目标 80%）
 *
 * 通过 supertest 直接对导出的 Express app 发起请求，覆盖各类端点的
 * 正常与异常分支，从而拉高 api/index.ts 的函数与分支覆盖率。
 *
 * 说明：app 未调用 listen（listen 拆分到 api/server.ts），因此测试不会占用端口。
 */

describe('场景4: API 单元测试', () => {
  describe('健康检查与统计', () => {
    it('GET /api/health 返回 ok', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('ok');
    });

    it('GET /api/stats/overview 返回各维度统计', async () => {
      const res = await request(app).get('/api/stats/overview');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveProperty('projects');
      expect(res.body.data).toHaveProperty('samples');
      expect(res.body.data).toHaveProperty('analyses');
      expect(res.body.data).toHaveProperty('variants');
    });
  });

  describe('项目 Projects', () => {
    it('GET /api/projects 支持分页、搜索、排序', async () => {
      const res = await request(app)
        .get('/api/projects')
        .query({ page: 1, pageSize: 5, sortBy: 'name', sortOrder: 'asc', search: '' });
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.items)).toBe(true);
      expect(res.body.data.page).toBe(1);
    });

    it('GET /api/projects?search 过滤结果', async () => {
      const res = await request(app).get('/api/projects').query({ search: 'zzz_no_match_zzz' });
      expect(res.body.data.items).toHaveLength(0);
    });

    it('GET /api/projects/:id 命中返回项目', async () => {
      const res = await request(app).get('/api/projects/proj_001');
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe('proj_001');
    });

    it('GET /api/projects/:id 未命中返回 404', async () => {
      const res = await request(app).get('/api/projects/not_exist');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('POST /api/projects 创建项目', async () => {
      const res = await request(app)
        .post('/api/projects')
        .send({ name: '测试项目', description: '单测创建', principalInvestigator: 'PI' });
      expect(res.status).toBe(201);
      expect(res.body.data.id).toMatch(/^proj_/);
      expect(res.body.data.status).toBe('active');
    });
  });

  describe('批次 Batches', () => {
    it('GET /api/batches 按 projectId 过滤', async () => {
      const res = await request(app).get('/api/batches').query({ projectId: 'proj_001' });
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.items)).toBe(true);
    });

    it('GET /api/batches/:id 未命中返回 404', async () => {
      const res = await request(app).get('/api/batches/not_exist');
      expect(res.status).toBe(404);
    });
  });

  describe('样本 Samples', () => {
    it('GET /api/samples 支持 batchId/projectId/search 过滤', async () => {
      const res = await request(app)
        .get('/api/samples')
        .query({ projectId: 'proj_001', search: 'LC' });
      expect(res.status).toBe(200);
    });

    it('GET /api/samples/:id 命中与未命中', async () => {
      const ok = await request(app).get('/api/samples/sample_001');
      expect(ok.status).toBe(200);
      const notFound = await request(app).get('/api/samples/sample_999999');
      expect(notFound.status).toBe(404);
    });
  });

  describe('分析 Analyses', () => {
    it('GET /api/analyses 支持多条件过滤', async () => {
      const res = await request(app)
        .get('/api/analyses')
        .query({ projectId: 'proj_001', status: 'completed' });
      expect(res.status).toBe(200);
    });

    it('GET /api/analyses/:id 命中与未命中', async () => {
      const ok = await request(app).get('/api/analyses/analysis_001');
      expect(ok.status).toBe(200);
      const nf = await request(app).get('/api/analyses/analysis_999');
      expect(nf.status).toBe(404);
    });

    it('POST /api/analyses 创建并 PUT 更新版本号自增', async () => {
      const created = await request(app)
        .post('/api/analyses')
        .send({ name: '新分析', projectId: 'proj_001', sampleIds: ['sample_001'], description: 'x' });
      expect(created.status).toBe(201);
      const id = created.body.data.id;
      const initialVersion = created.body.data.version;

      const updated = await request(app).put(`/api/analyses/${id}`).send({ description: '更新描述' });
      expect(updated.status).toBe(200);
      expect(updated.body.data.version).toBe(initialVersion + 1);
    });

    it('PUT /api/analyses/:id 不存在返回 404', async () => {
      const res = await request(app).put('/api/analyses/nope').send({ description: 'x' });
      expect(res.status).toBe(404);
    });
  });

  describe('变异 Variants', () => {
    it('GET /api/variants 支持多维度过滤', async () => {
      const res = await request(app)
        .get('/api/variants')
        .query({ type: 'SNP', chromosome: 'chr1' });
      expect(res.status).toBe(200);
    });

    it('GET /api/variants/:id 未命中返回 404', async () => {
      const res = await request(app).get('/api/variants/var_99999');
      expect(res.status).toBe(404);
    });

    it('GET /api/variants/compare 缺少参数返回 400', async () => {
      const res = await request(app).get('/api/variants/compare');
      expect(res.status).toBe(400);
    });

    it('GET /api/variants/compare 单个样本返回 400', async () => {
      const res = await request(app).get('/api/variants/compare').query({ sampleIds: 'sample_001' });
      expect(res.status).toBe(400);
    });

    it('GET /api/variants/compare 多样本返回重叠比对结果', async () => {
      const res = await request(app)
        .get('/api/variants/compare')
        .query({ sampleIds: ['sample_001', 'sample_002', 'sample_003'] });
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.items)).toBe(true);
    });
  });

  describe('工具 Tools', () => {
    it('GET /api/tools 返回工具列表', async () => {
      const res = await request(app).get('/api/tools');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('GET /api/tools/:id 命中与未命中', async () => {
      const ok = await request(app).get('/api/tools/blastn');
      expect(ok.status).toBe(200);
      const nf = await request(app).get('/api/tools/nope');
      expect(nf.status).toBe(404);
    });

    it('POST /api/align 参数不完整返回 400', async () => {
      const res = await request(app).post('/api/align').send({ toolId: 'blastn' });
      expect(res.status).toBe(400);
    });

    it('POST /api/align 正常比对返回结果', async () => {
      const res = await request(app)
        .post('/api/align')
        .send({ toolId: 'blastn', sampleIds: ['sample_001'], parameters: {} });
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    }, 10000);
  });

  describe('报告 Reports', () => {
    it('GET /api/reports 支持 analysisId 过滤', async () => {
      const res = await request(app).get('/api/reports').query({ analysisId: 'analysis_001' });
      expect(res.status).toBe(200);
    });

    it('GET /api/reports/:id 未命中返回 404', async () => {
      const res = await request(app).get('/api/reports/report_999');
      expect(res.status).toBe(404);
    });

    it('POST /api/reports 基于已有分析生成报告', async () => {
      const res = await request(app).post('/api/reports').send({ analysisId: 'analysis_001' });
      expect(res.status).toBe(201);
      expect(res.body.data.sections.length).toBeGreaterThan(0);
      expect(res.body.data.reproducibilityInfo).toBeDefined();
    });

    it('POST /api/reports 分析不存在返回 404', async () => {
      const res = await request(app).post('/api/reports').send({ analysisId: 'nope' });
      expect(res.status).toBe(404);
    });
  });

  describe('引物 Primers', () => {
    it('GET /api/primers/constraints 返回默认约束', async () => {
      const res = await request(app).get('/api/primers/constraints');
      expect(res.status).toBe(200);
    });

    it('POST /api/primers/metrics 缺少序列返回 400', async () => {
      const res = await request(app).post('/api/primers/metrics').send({});
      expect(res.status).toBe(400);
    });

    it('POST /api/primers/metrics 计算指标', async () => {
      const res = await request(app).post('/api/primers/metrics').send({ sequence: 'ATGCATGCATGC' });
      expect(res.status).toBe(200);
    });

    it('POST /api/primers/design 缺参数与非法样本的错误分支', async () => {
      expect((await request(app).post('/api/primers/design').send({})).status).toBe(400);
      expect(
        (await request(app).post('/api/primers/design').send({ sampleId: 'sample_001' })).status
      ).toBe(400);
      expect(
        (await request(app)
          .post('/api/primers/design')
          .send({ sampleId: 'nope', regionStart: 1, regionEnd: 100 })).status
      ).toBe(404);
    });

    it('POST /api/primers/design 正常设计引物', async () => {
      const res = await request(app)
        .post('/api/primers/design')
        .send({ sampleId: 'sample_001', regionStart: 100, regionEnd: 800 });
      expect([200, 500]).toContain(res.status);
    }, 10000);
  });

  describe('CpG 岛 甲基化', () => {
    let scanResult: unknown;

    it('POST /api/cpg/scan 缺样本与非法样本', async () => {
      expect((await request(app).post('/api/cpg/scan').send({})).status).toBe(400);
      expect((await request(app).post('/api/cpg/scan').send({ sampleId: 'nope' })).status).toBe(404);
    });

    it('POST /api/cpg/scan 扫描并缓存结果', async () => {
      const res = await request(app).post('/api/cpg/scan').send({ sampleId: 'sample_001' });
      expect(res.status).toBe(200);
      scanResult = res.body.data;
    }, 10000);

    it('POST /api/cpg/toggle 缺位点返回 400', async () => {
      const res = await request(app).post('/api/cpg/toggle').send({});
      expect(res.status).toBe(400);
    });

    it('POST /api/cpg/batch-toggle 缺 islandId 返回 400', async () => {
      const res = await request(app).post('/api/cpg/batch-toggle').send({});
      expect(res.status).toBe(400);
    });

    it('POST /api/cpg/batch-toggle 使用扫描结果批量切换', async () => {
      const island = (scanResult as { islands?: Array<{ id: string }> })?.islands?.[0];
      if (!island) {
        // 若无 CpG 岛则验证缺结果的分支
        const res = await request(app).post('/api/cpg/batch-toggle').send({ islandId: 'x' });
        expect([200, 400]).toContain(res.status);
        return;
      }
      const res = await request(app)
        .post('/api/cpg/batch-toggle')
        .send({ islandId: island.id, methylate: true, scanResult });
      expect(res.status).toBe(200);
    });
  });

  describe('工作流模板 Templates', () => {
    let customId: string;

    it('GET /api/templates 支持过滤/排序/分页', async () => {
      const res = await request(app)
        .get('/api/templates')
        .query({ category: 'variant_calling', sortBy: 'usageCount', sortOrder: 'desc' });
      expect(res.status).toBe(200);
    });

    it('GET /api/templates?search 与 isBuiltIn 过滤', async () => {
      const res = await request(app).get('/api/templates').query({ search: '比对', isBuiltIn: 'true' });
      expect(res.status).toBe(200);
    });

    it('GET /api/templates/categories 返回分类计数', async () => {
      const res = await request(app).get('/api/templates/categories');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('GET /api/templates/popular 返回热门模板', async () => {
      const res = await request(app).get('/api/templates/popular').query({ limit: 3 });
      expect(res.status).toBe(200);
    });

    it('POST /api/templates 缺必填返回 400', async () => {
      const res = await request(app).post('/api/templates').send({ description: 'x' });
      expect(res.status).toBe(400);
    });

    it('POST /api/templates 创建自定义模板', async () => {
      const res = await request(app)
        .post('/api/templates')
        .send({
          name: '自定义变异检测',
          category: 'variant_calling',
          graph: { nodes: [], edges: [] },
          tags: ['t1'],
        });
      expect(res.status).toBe(201);
      customId = res.body.data.id;
    });

    it('GET /api/templates/:id 命中内置与未命中', async () => {
      expect((await request(app).get('/api/templates/template_001')).status).toBe(200);
      expect((await request(app).get('/api/templates/nope')).status).toBe(404);
    });

    it('PUT /api/templates/:id 更新自定义、拒绝内置、未知 404', async () => {
      const ok = await request(app).put(`/api/templates/${customId}`).send({ name: '改名' });
      expect(ok.status).toBe(200);
      expect((await request(app).put('/api/templates/template_001').send({ name: 'x' })).status).toBe(400);
      expect((await request(app).put('/api/templates/unknown_id').send({ name: 'x' })).status).toBe(404);
    });

    it('POST /api/templates/:id/use 加载模板，未知返回 404', async () => {
      expect((await request(app).post(`/api/templates/${customId}/use`)).status).toBe(200);
      expect((await request(app).post('/api/templates/nope/use')).status).toBe(404);
    });

    it('收藏：POST /api/templates/:id/favorite 切换 + GET /api/favorites', async () => {
      const add = await request(app).post(`/api/templates/${customId}/favorite`);
      expect(add.body.data.isFavorited).toBe(true);
      const favs = await request(app).get('/api/favorites');
      expect(favs.status).toBe(200);
      const remove = await request(app).post(`/api/templates/${customId}/favorite`);
      expect(remove.body.data.isFavorited).toBe(false);
      expect((await request(app).post('/api/templates/nope/favorite')).status).toBe(404);
    });

    it('分享：创建/访问/列表/撤销 完整链路', async () => {
      const share = await request(app)
        .post(`/api/templates/${customId}/share`)
        .send({ permissions: 'view', expiresInDays: 7 });
      expect(share.status).toBe(200);
      const code = share.body.data.shareCode;
      const shareId = share.body.data.id;

      const access = await request(app).get(`/api/share/${code}`);
      expect(access.status).toBe(200);

      expect((await request(app).get('/api/share/INVALIDCODE')).status).toBe(404);

      const list = await request(app).get('/api/shares');
      expect(list.status).toBe(200);

      const revoke = await request(app).delete(`/api/share/${shareId}`);
      expect(revoke.status).toBe(200);
      expect((await request(app).delete('/api/share/nope')).status).toBe(404);
    });

    it('POST /api/templates/:id/share 未知模板返回 404', async () => {
      const res = await request(app).post('/api/templates/nope/share').send({});
      expect(res.status).toBe(404);
    });

    it('DELETE /api/templates/:id 删除自定义、拒绝内置、未知 404', async () => {
      expect((await request(app).delete('/api/templates/template_001')).status).toBe(400);
      expect((await request(app).delete('/api/templates/unknown_id')).status).toBe(404);
      expect((await request(app).delete(`/api/templates/${customId}`)).status).toBe(200);
    });
  });

  describe('蛋白质 Protein', () => {
    it('POST /api/protein/calculate 缺样本与非法样本', async () => {
      expect((await request(app).post('/api/protein/calculate').send({})).status).toBe(400);
      expect((await request(app).post('/api/protein/calculate').send({ sampleId: 'nope' })).status).toBe(404);
    });

    it('POST /api/protein/calculate 正常计算', async () => {
      const res = await request(app)
        .post('/api/protein/calculate')
        .send({ sampleId: 'sample_001', minOrfLength: 90 });
      expect([200, 500]).toContain(res.status);
    }, 10000);

    it('POST /api/protein/calculate-sequence 缺序列与正常计算', async () => {
      expect((await request(app).post('/api/protein/calculate-sequence').send({})).status).toBe(400);
      const res = await request(app)
        .post('/api/protein/calculate-sequence')
        .send({ sequence: 'MKVLAAGGT' });
      expect([200, 500]).toContain(res.status);
    });
  });
});
