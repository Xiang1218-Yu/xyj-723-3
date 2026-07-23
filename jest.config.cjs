/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/tests'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@shared/(.*)$': '<rootDir>/shared/$1',
    '^(\\.{1,2}/.*)\\.js$': '$1',
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
  },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      tsconfig: {
        target: 'ES2020',
        module: 'CommonJS',
        lib: ['ES2020', 'DOM', 'DOM.Iterable'],
        moduleResolution: 'node',
        esModuleInterop: true,
        allowSyntheticDefaultImports: true,
        strict: false,
        jsx: 'react-jsx',
        skipLibCheck: true,
        resolveJsonModule: true,
        isolatedModules: true,
        baseUrl: '.',
        paths: {
          '@/*': ['src/*'],
          '@shared/*': ['shared/*'],
        },
      },
    }],
  },
  collectCoverage: false,
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'text-summary', 'html', 'json'],
  collectCoverageFrom: [
    'src/utils/**/*.{ts,tsx}',
    'api/**/*.{ts,tsx}',
    'shared/**/*.{ts,tsx}',
    'src/components/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/main.tsx',
  ],
  setupFiles: ['<rootDir>/tests/setup.ts'],
  testTimeout: 15000,
};
