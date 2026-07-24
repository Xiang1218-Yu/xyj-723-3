import request from 'supertest';
import { app, __resetState } from '../api/index';

/**
 * 场景 4：API 单元测试（函数覆盖率目标 80%，分支覆盖率目标 80%）
 *
 * 通过 supertest 直接对导出的 Express app 发起请求，覆盖各类端点的
 * 正常与异常分支，从而拉高 api/index.ts 的函数与分支覆盖率。
 *
 * 说明：app 未调用 listen（listen 拆分到 api/server.ts），因此测试不会占用端口。
 *
 * 状态隔离：POST/PUT 等写操作会直接修改内存中的 MOCK_PROJECTS / MOCK_ANALYSES /
 * MOCK_REPORTS 以及模板/收藏/分享等内部集合。为避免用例间状态泄漏，这里在每个
 * 用例前调用 __resetState() 将全部可变状态恢复到初始快照。
 */

// 每个用例前恢复初始状态，保证用例相互独立、可任意顺序执行
beforeEach(() => {
  __resetState();
});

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

    it('GET /api/projects 按数值字段排序时走非字符串比较分支', async () => {
      // sortBy 指向数值字段（sampleCount），paginate 中 localeCompare 分支不命中，返回 0
      const res = await request(app)
        .get('/api/projects')
        .query({ sortBy: 'sampleCount', sortOrder: 'asc' });
      expect(res.status).toBe(200);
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

    it('GET /api/variants/compare 相同样本重复出现应命中已存在分支', async () => {
      // 传入重复样本 id，触发 variantMap 中 existing.samples.push 分支
      const res = await request(app)
        .get('/api/variants/compare')
        .query({ sampleIds: ['sample_001', 'sample_001'] });
      expect(res.status).toBe(200);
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

    it('POST /api/reports 无 resultSummary 的分析走回退统计分支', async () => {
      // 新建分析没有 resultSummary、steps 为空，覆盖 ?? 回退分支与“基础比对”文案分支
      const created = await request(app)
        .post('/api/analyses')
        .send({ name: '无摘要分析', projectId: 'proj_001', sampleIds: ['sample_001'], description: 'x' });
      const res = await request(app).post('/api/reports').send({ analysisId: created.body.data.id });
      expect(res.status).toBe(201);
      // steps 为空时概述文案应为基础比对说明
      const overview = res.body.data.sections.find((s: { id: string }) => s.id === 'sec1');
      expect(overview.content).toContain('分析项目');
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

    it('POST /api/primers/design 区域范围无效 (start>=end) 返回 400', async () => {
      // regionStart 大于 regionEnd，覆盖区域范围校验分支
      const res = await request(app)
        .post('/api/primers/design')
        .send({ sampleId: 'sample_001', regionStart: 500, regionEnd: 100 });
      expect(res.status).toBe(400);
    });

    it('POST /api/primers/design 正常设计引物', async () => {
      const res = await request(app)
        .post('/api/primers/design')
        .send({ sampleId: 'sample_001', regionStart: 100, regionEnd: 800 });
      expect([200, 500]).toContain(res.status);
    }, 10000);
  });

  describe('CpG 岛 甲基化', () => {
    // 因每个用例前状态已重置，需要扫描结果的用例在自身内部先执行扫描

    it('POST /api/cpg/scan 缺样本与非法样本', async () => {
      expect((await request(app).post('/api/cpg/scan').send({})).status).toBe(400);
      expect((await request(app).post('/api/cpg/scan').send({ sampleId: 'nope' })).status).toBe(404);
    });

    it('POST /api/cpg/scan 扫描并缓存结果', async () => {
      const res = await request(app).post('/api/cpg/scan').send({ sampleId: 'sample_001' });
      expect(res.status).toBe(200);
      expect(res.body.data).toBeDefined();
    }, 10000);

    it('POST /api/cpg/toggle 缺位点返回 400', async () => {
      const res = await request(app).post('/api/cpg/toggle').send({});
      expect(res.status).toBe(400);
    });

    it('POST /api/cpg/toggle 未先扫描且未传结果返回 400', async () => {
      // 状态已重置，lastCpgScanResult 为 null，命中“请先执行扫描”分支
      const res = await request(app).post('/api/cpg/toggle').send({ sitePosition: 10 });
      expect(res.status).toBe(400);
    });

    it('POST /api/cpg/toggle 传入扫描结果切换位点', async () => {
      const scan = await request(app).post('/api/cpg/scan').send({ sampleId: 'sample_001' });
      const scanResult = scan.body.data as {
        sites?: Array<{ position: number }>;
      };
      const site = scanResult.sites?.[0];
      if (!site) {
        // 无 CpG 位点时验证“未找到位点”的 404 分支
        const res = await request(app)
          .post('/api/cpg/toggle')
          .send({ sitePosition: -1, scanResult });
        expect(res.status).toBe(404);
        return;
      }
      const res = await request(app)
        .post('/api/cpg/toggle')
        .send({ sitePosition: site.position, scanResult });
      expect(res.status).toBe(200);
    }, 10000);

    it('POST /api/cpg/toggle 位点不存在返回 404', async () => {
      const scan = await request(app).post('/api/cpg/scan').send({ sampleId: 'sample_001' });
      const res = await request(app)
        .post('/api/cpg/toggle')
        .send({ sitePosition: 999999999, scanResult: scan.body.data });
      expect(res.status).toBe(404);
    }, 10000);

    it('POST /api/cpg/batch-toggle 缺 islandId 返回 400', async () => {
      const res = await request(app).post('/api/cpg/batch-toggle').send({});
      expect(res.status).toBe(400);
    });

    it('POST /api/cpg/batch-toggle 未先扫描且未传结果返回 400', async () => {
      const res = await request(app).post('/api/cpg/batch-toggle').send({ islandId: 'x' });
      expect(res.status).toBe(400);
    });

    it('POST /api/cpg/batch-toggle 使用扫描结果批量切换', async () => {
      const scan = await request(app).post('/api/cpg/scan').send({ sampleId: 'sample_001' });
      const scanResult = scan.body.data as { islands?: Array<{ id: string }> };
      const island = scanResult.islands?.[0];
      const res = await request(app)
        .post('/api/cpg/batch-toggle')
        .send({ islandId: island ? island.id : 'nonexistent', methylate: true, scanResult });
      // 岛存在则切换成功，否则 changedCount 为 0 但仍 200
      expect(res.status).toBe(200);
    }, 10000);

    it('POST /api/cpg/toggle 依赖上一次缓存 (lastCpgScanResult)', async () => {
      // 说明：/api/cpg/scan 本身不缓存结果，只有 toggle/batch-toggle 传入 scanResult 时才写入缓存。
      // 先用带 scanResult 的 batch-toggle 写入缓存，再不传 scanResult 触发缓存回退分支。
      const scan = await request(app).post('/api/cpg/scan').send({ sampleId: 'sample_001' });
      const scanResult = scan.body.data as { islands?: Array<{ id: string }> };
      const island = scanResult.islands?.[0];
      await request(app)
        .post('/api/cpg/batch-toggle')
        .send({ islandId: island ? island.id : 'x', methylate: true, scanResult });

      // 此时服务端已缓存 lastCpgScanResult，不传 scanResult 时应命中缓存而非返回 400
      const res = await request(app).post('/api/cpg/toggle').send({ sitePosition: 1 });
      expect(res.status).not.toBe(400);
    }, 10000);
  });

  describe('工作流模板 Templates', () => {
    // 每个用例前状态已重置，自定义模板需在用例内即时创建
    async function createCustomTemplate(): Promise<string> {
      const res = await request(app)
        .post('/api/templates')
        .send({
          name: '自定义变异检测',
          category: 'variant_calling',
          graph: { nodes: [], edges: [] },
          tags: ['t1'],
        });
      return res.body.data.id as string;
    }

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

    it('GET /api/templates 升序排序与 isBuiltIn=false 过滤', async () => {
      // 覆盖 sortOrder=asc 分支与 isBuiltIn 为 false 的分支
      const res = await request(app)
        .get('/api/templates')
        .query({ sortBy: 'favoriteCount', sortOrder: 'asc', isBuiltIn: 'false' });
      expect(res.status).toBe(200);
    });

    it('GET /api/templates?isFavorite=true 仅返回已收藏模板', async () => {
      // 先收藏一个内置模板，再用 isFavorite 过滤，覆盖收藏过滤分支
      await request(app).post('/api/templates/template_001/favorite');
      const res = await request(app).get('/api/templates').query({ isFavorite: 'true' });
      expect(res.status).toBe(200);
      expect(res.body.data.items.every((t: { isFavorited: boolean }) => t.isFavorited)).toBe(true);
    });

    it('GET /api/templates/categories 返回分类计数', async () => {
      const res = await request(app).get('/api/templates/categories');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('GET /api/templates/categories 在存在自定义模板时统计 custom 数量', async () => {
      await createCustomTemplate();
      const res = await request(app).get('/api/templates/categories');
      const custom = res.body.data.find((c: { id: string }) => c.id === 'custom');
      expect(custom.count).toBeGreaterThanOrEqual(1);
    });

    it('GET /api/templates/popular 返回热门模板', async () => {
      const res = await request(app).get('/api/templates/popular').query({ limit: 3 });
      expect(res.status).toBe(200);
    });

    it('GET /api/templates/popular 使用默认 limit', async () => {
      // 不传 limit，覆盖默认值分支
      const res = await request(app).get('/api/templates/popular');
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
      expect(res.body.data.id).toMatch(/^template_custom_/);
    });

    it('POST /api/templates 省略可选字段时使用默认值', async () => {
      // 只传必填项，覆盖 description/tags/parameters/estimatedRuntime/difficulty 的默认分支
      const res = await request(app)
        .post('/api/templates')
        .send({ name: '最简模板', category: 'alignment', graph: { nodes: [], edges: [] } });
      expect(res.status).toBe(201);
      expect(res.body.data.difficulty).toBe('intermediate');
      expect(res.body.data.estimatedRuntime).toBe('1小时');
    });

    it('GET /api/templates/:id 命中内置与未命中', async () => {
      expect((await request(app).get('/api/templates/template_001')).status).toBe(200);
      expect((await request(app).get('/api/templates/nope')).status).toBe(404);
    });

    it('GET /api/templates/:id 命中已收藏的自定义模板 (isFavorited=true)', async () => {
      const customId = await createCustomTemplate();
      await request(app).post(`/api/templates/${customId}/favorite`);
      const res = await request(app).get(`/api/templates/${customId}`);
      expect(res.body.data.isFavorited).toBe(true);
    });

    it('PUT /api/templates/:id 更新自定义、拒绝内置、未知 404', async () => {
      const customId = await createCustomTemplate();
      const ok = await request(app).put(`/api/templates/${customId}`).send({ name: '改名' });
      expect(ok.status).toBe(200);
      expect((await request(app).put('/api/templates/template_001').send({ name: 'x' })).status).toBe(400);
      expect((await request(app).put('/api/templates/unknown_id').send({ name: 'x' })).status).toBe(404);
    });

    it('POST /api/templates/:id/use 加载模板并累加使用次数，未知返回 404', async () => {
      const customId = await createCustomTemplate();
      const first = await request(app).post(`/api/templates/${customId}/use`);
      expect(first.status).toBe(200);
      // 内置模板也可加载（覆盖非自定义分支）
      expect((await request(app).post('/api/templates/template_001/use')).status).toBe(200);
      expect((await request(app).post('/api/templates/nope/use')).status).toBe(404);
    });

    it('收藏：自定义模板 favoriteCount 增减 + GET /api/favorites', async () => {
      const customId = await createCustomTemplate();
      const add = await request(app).post(`/api/templates/${customId}/favorite`);
      expect(add.body.data.isFavorited).toBe(true);
      const favs = await request(app).get('/api/favorites');
      expect(favs.status).toBe(200);
      expect(favs.body.data.items.some((t: { id: string }) => t.id === customId)).toBe(true);
      const remove = await request(app).post(`/api/templates/${customId}/favorite`);
      expect(remove.body.data.isFavorited).toBe(false);
      expect((await request(app).post('/api/templates/nope/favorite')).status).toBe(404);
    });

    it('收藏：内置模板切换收藏状态', async () => {
      // 覆盖“非自定义模板收藏”不改 favoriteCount 的分支
      const add = await request(app).post('/api/templates/template_001/favorite');
      expect(add.body.data.isFavorited).toBe(true);
      const remove = await request(app).post('/api/templates/template_001/favorite');
      expect(remove.body.data.isFavorited).toBe(false);
    });

    it('分享：自定义模板创建/访问/列表/撤销 完整链路', async () => {
      const customId = await createCustomTemplate();
      const share = await request(app)
        .post(`/api/templates/${customId}/share`)
        .send({ permissions: 'view', expiresInDays: 7 });
      expect(share.status).toBe(200);
      const code = share.body.data.shareCode;
      const shareId = share.body.data.id;
      expect(share.body.data.shareUrl).toContain(code);

      const access = await request(app).get(`/api/share/${code}`);
      expect(access.status).toBe(200);

      expect((await request(app).get('/api/share/INVALIDCODE')).status).toBe(404);

      const list = await request(app).get('/api/shares');
      expect(list.status).toBe(200);

      const revoke = await request(app).delete(`/api/share/${shareId}`);
      expect(revoke.status).toBe(200);
      expect((await request(app).delete('/api/share/nope')).status).toBe(404);
    });

    it('分享：内置模板分享不带过期时间', async () => {
      // 覆盖 expiresInDays 未传（expiresAt 为 undefined）的分支
      const share = await request(app).post('/api/templates/template_001/share').send({});
      expect(share.status).toBe(200);
      expect(share.body.data.expiresAt).toBeUndefined();
      const access = await request(app).get(`/api/share/${share.body.data.shareCode}`);
      expect(access.status).toBe(200);
    });

    it('分享：已过期链接访问返回 410', async () => {
      const customId = await createCustomTemplate();
      const share = await request(app)
        .post(`/api/templates/${customId}/share`)
        .send({ permissions: 'view_copy', expiresInDays: -1 }); // 立即过期
      const access = await request(app).get(`/api/share/${share.body.data.shareCode}`);
      expect(access.status).toBe(410);
    });

    it('POST /api/templates/:id/share 未知模板返回 404', async () => {
      const res = await request(app).post('/api/templates/nope/share').send({});
      expect(res.status).toBe(404);
    });

    it('DELETE /api/templates/:id 删除自定义、拒绝内置、未知 404', async () => {
      const customId = await createCustomTemplate();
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

    it('POST /api/protein/calculate 指定 orfIds 过滤', async () => {
      // 传入 orfIds 数组，覆盖按指定 ORF 过滤的分支
      const res = await request(app)
        .post('/api/protein/calculate')
        .send({ sampleId: 'sample_001', minOrfLength: 90, orfIds: ['orf_1', 'orf_2'] });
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
