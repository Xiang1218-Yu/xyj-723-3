/**
 * Jest 配置
 * - 使用 ts-jest 直接编译 TypeScript，无需预构建
 * - 通过 projects 拆分两类测试环境：
 *   1) node 环境：API 单元测试、纯函数（集合运算/差异对比/SVG 导出）测试
 *   2) jsdom 环境：如需渲染相关 DOM API（本仓库主要用 node 环境即可）
 * - moduleNameMapper：
 *   a) 解析源码里的 `@/` 与 `@shared/` 路径别名
 *   b) 将 ESM 风格的相对导入 `xxx.js` 映射回无扩展名，兼容 ts-jest 的 CommonJS 输出
 */
const tsJestConfig = {
  useESM: false,
  tsconfig: '<rootDir>/tsconfig.test.json',
};

const moduleNameMapper = {
  '^@/(.*)$': '<rootDir>/src/$1',
  '^@shared/(.*)$': '<rootDir>/shared/$1',
  // 将相对路径中的 .js 扩展名去除，使 ts-jest 能解析对应的 .ts 源文件
  '^(\\.{1,2}/.*)\\.js$': '$1',
};

/** @type {import('jest').Config} */
module.exports = {
  // 覆盖率统计范围：API 与被测试覆盖的业务纯函数模块
  collectCoverageFrom: [
    'api/index.ts',
    'src/utils/**/*.ts',
    '!**/node_modules/**',
  ],
  coverageDirectory: '<rootDir>/coverage',
  coverageReporters: ['text', 'text-summary', 'html', 'json-summary', 'lcov'],
  // 场景 4 要求：函数覆盖率需达到 80%；并将分支覆盖率也约束到 80% 以上
  coverageThreshold: {
    './api/index.ts': {
      functions: 80,
      branches: 80,
    },
  },
  projects: [
    {
      displayName: 'node',
      preset: 'ts-jest',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/tests/**/*.test.ts'],
      moduleNameMapper,
      transform: {
        '^.+\\.tsx?$': ['ts-jest', tsJestConfig],
      },
    },
  ],
};
