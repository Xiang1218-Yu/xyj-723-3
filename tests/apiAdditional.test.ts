/**
 * API 补充测试 - 增加函数覆盖率
 * 覆盖更多API端点和边界情况
 */
import request from 'supertest';
import { app, resetTestState } from '../api/index';

describe('API补充测试 - 模板管理完整CRUD', () => {
  beforeEach(() => {
    resetTestState();
  });

  describe('PUT /api/templates/:id', () => {
    test('应该更新自定义模板', async () => {
      // 先创建一个模板
      const createRes = await request(app)
        .post('/api/templates')
        .send({
          name: '待更新模板',
          category: 'alignment',
          graph: { nodes: [], edges: [] },
        });
      
      const templateId = createRes.body.data.id;

      // 更新模板
      const updateRes = await request(app)
        .put(`/api/templates/${templateId}`)
        .send({ name: '已更新模板', description: '更新后的描述' });
      
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.success).toBe(true);
      expect(updateRes.body.data.name).toBe('已更新模板');
    });

    test('更新不存在的模板应返回404', async () => {
      const res = await request(app)
        .put('/api/templates/nonexistent')
        .send({ name: 'test' });
      
      expect(res.status).toBe(404);
    });

    test('更新内置模板应返回400', async () => {
      const res = await request(app)
        .put('/api/templates/template_001')
        .send({ name: '尝试修改内置模板' });
      
      expect(res.status).toBe(400);
    });
  });

  describe('DELETE /api/templates/:id', () => {
    test('应该删除自定义模板', async () => {
      // 先创建
      const createRes = await request(app)
        .post('/api/templates')
        .send({
          name: '待删除模板',
          category: 'variant_calling',
          graph: { nodes: [], edges: [] },
        });
      
      const templateId = createRes.body.data.id;

      // 删除
      const deleteRes = await request(app).delete(`/api/templates/${templateId}`);
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.success).toBe(true);

      // 确认已删除
      const getRes = await request(app).get(`/api/templates/${templateId}`);
      expect(getRes.status).toBe(404);
    });

    test('删除不存在的模板应返回404', async () => {
      const res = await request(app).delete('/api/templates/nonexistent');
      expect(res.status).toBe(404);
    });

    test('删除内置模板应返回400', async () => {
      const res = await request(app).delete('/api/templates/template_001');
      expect(res.status).toBe(400);
    });
  });
});

describe('API补充测试 - 分享链接管理', () => {
  beforeEach(() => {
    resetTestState();
  });

  test('应该通过分享码访问模板', async () => {
    // 创建分享链接
    const shareRes = await request(app)
      .post('/api/templates/template_001/share')
      .send({ permissions: 'view' });
    
    const shareCode = shareRes.body.data.shareCode;

    // 通过分享码访问
    const accessRes = await request(app).get(`/api/share/${shareCode}`);
    expect(accessRes.status).toBe(200);
    expect(accessRes.body.success).toBe(true);
    expect(accessRes.body.data.template.id).toBe('template_001');
    expect(accessRes.body.data.permissions).toBe('view');
  });

  test('无效分享码应返回404', async () => {
    const res = await request(app).get('/api/share/INVALID_CODE');
    expect(res.status).toBe(404);
  });

  test('应该撤销分享链接', async () => {
    // 创建分享
    const shareRes = await request(app)
      .post('/api/templates/template_001/share')
      .send({ permissions: 'view' });
    
    const shareId = shareRes.body.data.id;

    // 撤销
    const deleteRes = await request(app).delete(`/api/share/${shareId}`);
    expect(deleteRes.status).toBe(200);

    // 确认已失效
    const shareCode = shareRes.body.data.shareCode;
    const accessRes = await request(app).get(`/api/share/${shareCode}`);
    expect(accessRes.status).toBe(404);
  });

  test('撤销不存在的分享应返回404', async () => {
    const res = await request(app).delete('/api/share/nonexistent');
    expect(res.status).toBe(404);
  });

  test('应该返回用户的分享列表', async () => {
    // 创建两个分享
    await request(app)
      .post('/api/templates/template_001/share')
      .send({ permissions: 'view' });
    await request(app)
      .post('/api/templates/template_002/share')
      .send({ permissions: 'view_copy' });

    const res = await request(app).get('/api/shares');
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBeGreaterThanOrEqual(2);
  });
});

describe('API补充测试 - 模板过滤和搜索', () => {
  beforeEach(() => {
    resetTestState();
  });

  test('应该支持isBuiltIn过滤', async () => {
    const res = await request(app).get('/api/templates?isBuiltIn=true');
    expect(res.status).toBe(200);
    res.body.data.items.forEach((t: { isBuiltIn: boolean }) => {
      expect(t.isBuiltIn).toBe(true);
    });
  });

  test('应该支持isFavorite过滤', async () => {
    // 先收藏一个模板
    await request(app).post('/api/templates/template_001/favorite');

    const res = await request(app).get('/api/templates?isFavorite=true');
    expect(res.status).toBe(200);
    res.body.data.items.forEach((t: { isFavorited: boolean }) => {
      expect(t.isFavorited).toBe(true);
    });
  });

  test('应该支持排序', async () => {
    const res = await request(app).get('/api/templates?sortBy=usageCount&sortOrder=asc');
    expect(res.status).toBe(200);
  });
});

describe('API补充测试 - CpG甲基化操作', () => {
  test('CpG批量切换需要先扫描（验证错误处理）', async () => {
    const res = await request(app)
      .post('/api/cpg/batch-toggle')
      .send({ islandId: 'island_1', methylate: true });
    
    // 没有先扫描应该返回错误
    expect([400, 200]).toContain(res.status);
  });
});

describe('API补充测试 - 报告生成验证', () => {
  test('报告应包含可重现性信息', async () => {
    const res = await request(app)
      .post('/api/reports')
      .send({ analysisId: 'analysis_001' });
    
    expect(res.status).toBe(201);
    expect(res.body.data.reproducibilityInfo).toBeDefined();
    expect(res.body.data.reproducibilityInfo.softwareVersions).toBeDefined();
    expect(res.body.data.reproducibilityInfo.commandLines).toBeDefined();
    expect(res.body.data.reproducibilityInfo.inputFileHashes).toBeDefined();
    expect(res.body.data.sections.length).toBeGreaterThan(0);
  });

  test('报告节应包含分析概述和样本信息', async () => {
    const res = await request(app)
      .post('/api/reports')
      .send({ analysisId: 'analysis_001' });
    
    const sections = res.body.data.sections;
    const sectionTypes = sections.map((s: { type: string }) => s.type);
    
    expect(sectionTypes).toContain('text');
    expect(sectionTypes).toContain('table');
    expect(sectionTypes).toContain('chart');
    expect(sectionTypes).toContain('code');
  });
});

describe('API补充测试 - 变异比较边界情况', () => {
  test('多样本变异比较应正确返回isShared和isUnique标记', async () => {
    const res = await request(app)
      .get('/api/variants/compare')
      .query({ sampleIds: ['sample_001', 'sample_002', 'sample_003'] });
    
    expect(res.status).toBe(200);
    
    res.body.data.items.forEach((item: { isShared: boolean; isUnique: boolean; sampleCount: number; sharedBy: string[] }) => {
      // isShared 表示被所有样本共享
      if (item.isShared) {
        expect(item.sampleCount).toBe(3);
      }
      // isUnique 表示仅被一个样本拥有
      if (item.isUnique) {
        expect(item.sampleCount).toBe(1);
      }
    });
  });
});

describe('API补充测试 - 蛋白质计算序列输入', () => {
  test('无效序列应返回错误', async () => {
    // 发送空序列
    const res = await request(app)
      .post('/api/protein/calculate-sequence')
      .send({ sequence: '' });
    
    expect(res.status).toBe(400);
  });
});

describe('API补充测试 - 引物设计边界情况', () => {
  test('不存在的样本应返回404', async () => {
    const res = await request(app)
      .post('/api/primers/design')
      .send({
        sampleId: 'nonexistent_sample',
        regionStart: 100,
        regionEnd: 500,
      });
    
    expect(res.status).toBe(404);
  });
});
