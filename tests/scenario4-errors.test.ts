/**
 * @jest-environment node
 */
/**
 * API 异常分支与服务器启动覆盖率测试
 *
 * 本文件使用 jest.mock 强制 mockData 中的函数抛异常，
 * 以覆盖 api/index.ts 中的 try/catch 块：
 *   L511 (引物设计失败), L529 (CpG扫描失败),
 *   L904 (蛋白质计算失败), L919 (蛋白质序列分析失败)
 *
 * 同时通过 jest.isolateModules 覆盖 L927-928 (app.listen 启动分支)。
 */

// Mock mockData 模块，使特定函数抛出异常
jest.mock('../shared/mockData', () => {
  // 保留原始模块的所有导出
  const actual = jest.requireActual('../shared/mockData');
  return {
    ...actual,
    // 强制 designPrimers 抛异常，覆盖 L511 catch
    designPrimers: jest.fn(() => {
      throw new Error('Mocked primer design failure');
    }),
    // 强制 scanCpgIslands 抛异常，覆盖 L529 catch
    scanCpgIslands: jest.fn(() => {
      throw new Error('Mocked CpG scan failure');
    }),
    // 强制 calculateProteinProperties 抛异常，覆盖 L904 catch
    calculateProteinProperties: jest.fn(() => {
      throw new Error('Mocked protein calculation failure');
    }),
    // 强制 analyzeProtein 抛异常，覆盖 L919 catch
    analyzeProtein: jest.fn(() => {
      throw new Error('Mocked protein analysis failure');
    }),
  };
});

import request from 'supertest';

// 注意：由于 jest.mock 被提升，app 在导入时已经使用了被 mock 的函数
// 但 scenario4-api.test.ts 中已经导入了真实的 app，因此这里需要重新导入
// 我们通过动态 require 获取被 mock 后的 app
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { app } = require('../api/index') as typeof import('../api/index');

describe('API异常分支覆盖(try/catch)', () => {
  // L511: 引物设计失败
  test('POST /api/primers/design 异常时返回500(L511)', async () => {
    // 获取一个真实样本
    const sampleRes = await request(app).get('/api/samples');
    const sample = sampleRes.body.data.items[0];
    if (sample) {
      const res = await request(app)
        .post('/api/primers/design')
        .send({ sampleId: sample.id, regionStart: 100, regionEnd: 500 });
      expect(res.status).toBe(500);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe('引物设计失败');
    }
  });

  // L529: CpG岛扫描失败
  test('POST /api/cpg/scan 异常时返回500(L529)', async () => {
    const sampleRes = await request(app).get('/api/samples');
    const sample = sampleRes.body.data.items[0];
    if (sample) {
      const res = await request(app)
        .post('/api/cpg/scan')
        .send({ sampleId: sample.id });
      expect(res.status).toBe(500);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe('CpG 岛扫描失败');
    }
  });

  // L904: 蛋白质性质计算失败
  test('POST /api/protein/calculate 异常时返回500(L904)', async () => {
    const sampleRes = await request(app).get('/api/samples');
    const sample = sampleRes.body.data.items[0];
    if (sample) {
      const res = await request(app)
        .post('/api/protein/calculate')
        .send({ sampleId: sample.id });
      expect(res.status).toBe(500);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe('蛋白质理化性质计算失败');
    }
  });

  // L919: 蛋白质序列直接分析失败
  test('POST /api/protein/calculate-sequence 异常时返回500(L919)', async () => {
    const res = await request(app)
      .post('/api/protein/calculate-sequence')
      .send({ sequence: 'MVLSPADKTNVKAAWGKVGAHAGEYGAEALERMFLSFPTTKTYFPHF' });
    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('蛋白质理化性质计算失败');
  });
});

describe('API服务器启动分支(L927-928)', () => {
  test('当非test环境且无JEST_WORKER_ID时应调用app.listen(L927-928)', () => {
    // 使用 jest.isolateModules 在受控环境中重新加载 api/index.ts
    // 通过 mock express 来捕获 listen 调用
    const listenMock = jest.fn((_port: number, cb: () => void) => {
      // 立即调用回调以覆盖 console.log 行
      cb();
      return { close: jest.fn() };
    });

    // 保存原始环境变量
    const originalNodeEnv = process.env.NODE_ENV;
    const originalJestWorker = process.env.JEST_WORKER_ID;

    // 设置为非test环境以触发 listen 分支
    process.env.NODE_ENV = 'production';
    delete process.env.JEST_WORKER_ID;

    // Mock console.log 以验证输出
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

    try {
      jest.isolateModules(() => {
        // Mock express 工厂函数，返回一个带 mock listen 的 app
        const mockExpress = () => {
          const mockApp: Record<string, unknown> = {
            use: jest.fn().mockReturnThis(),
            get: jest.fn().mockReturnThis(),
            post: jest.fn().mockReturnThis(),
            put: jest.fn().mockReturnThis(),
            delete: jest.fn().mockReturnThis(),
            listen: listenMock,
          };
          return mockApp;
        };
        (mockExpress as unknown as { json: jest.Mock; urlencoded: jest.Mock; static: jest.Mock }).json = jest.fn(() => ({}));
        (mockExpress as unknown as { json: jest.Mock; urlencoded: jest.Mock; static: jest.Mock }).urlencoded = jest.fn(() => ({}));
        (mockExpress as unknown as { json: jest.Mock; urlencoded: jest.Mock; static: jest.Mock }).static = jest.fn();

        // Mock express 模块
        jest.doMock('express', () => {
          return {
            __esModule: true,
            default: mockExpress,
          };
        });

        // 加载模块，此时会触发 if 分支并调用 listen
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        require('../api/index');
      });

      // 验证 listen 被调用
      expect(listenMock).toHaveBeenCalled();
      expect(listenMock).toHaveBeenCalledWith(3010, expect.any(Function));
      // 验证 console.log 输出了启动消息
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('GenomeLab API server running on http://localhost:3010')
      );
    } finally {
      // 恢复环境变量
      process.env.NODE_ENV = originalNodeEnv;
      if (originalJestWorker !== undefined) {
        process.env.JEST_WORKER_ID = originalJestWorker;
      }
      consoleSpy.mockRestore();
      jest.dontMock('express');
    }
  });
});
