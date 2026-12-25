// 共通の SWC トランスフォーム設定
const swcTransform = ['@swc/jest', {
  jsc: {
    parser: {
      syntax: 'typescript',
      tsx: true,
    },
    transform: {
      react: {
        runtime: 'automatic',
      },
    },
  },
  module: {
    type: 'commonjs',
  },
}];

// git 管理外の作業フォルダ。拾うと、手元と CI でテストの集合が変わる
const UNTRACKED_DIRS = ['\\.superpowers', '\\.claude', '\\.codex', '\\.gemini', 'build', 'dist'].map(
  dir => `<rootDir>/${dir}/`
);

module.exports = {
  testEnvironment: 'jsdom',
  // jsdom がリソースを解放しない問題への対処
  forceExit: true,
  setupFilesAfterEnv: ['<rootDir>/src/setupTests.ts'],
  moduleNameMapper: {
    '\\.(css|less|scss|sass)$': '<rootDir>/__mocks__/styleMock.js',
    '\\.(jpg|jpeg|png|gif|webp|svg)$': '<rootDir>/__mocks__/fileMock.js',
    '\\.(mp4|webm|ogg|mp3|wav)$': '<rootDir>/__mocks__/fileMock.js',
    '^@react-three/postprocessing$': '<rootDir>/__mocks__/reactThreePostprocessing.js',
  },
  transform: {
    '^.+\\.(ts|tsx)$': swcTransform,
    // Jotai 3 と three 0.187 は中身が ESM だけになったため、CommonJS で動く Jest 用に変換する
    '/node_modules/jotai/.+\\.js$': swcTransform,
    '/node_modules/three/build/.+\\.c?js$': swcTransform,
  },
  transformIgnorePatterns: ['/node_modules/(?!jotai/|three/build/)', '\\.pnp\\.[^\\/]+$'],
  testMatch: ['**/__tests__/**/*.ts?(x)', '**/?(*.)+(spec|test).ts?(x)'],
  testPathIgnorePatterns: ['/node_modules/', '/__tests__/test-helpers\\.ts$', '/__tests__/helpers/(?!.*\\.test\\.ts)', '/__tests__/mocks/', '/__tests__/builders/(?!.*\\.test\\.ts)', '<rootDir>/scripts/', '<rootDir>/e2e/', ...UNTRACKED_DIRS],
  modulePathIgnorePatterns: UNTRACKED_DIRS,
  collectCoverage: false,
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.test.{ts,tsx}',
    '!src/index.tsx',
    '!src/setupTests.ts',
    '!src/**/index.ts',
  ],
  coverageReporters: ['json', 'lcov', 'text', 'clover'],
  // 目標（新規 80%・ビジネスロジック 90%）とは別の、下がったら CI を落とす下限。
  // 2026-12-26 の実測値より数ポイント下に置いている
  coverageThreshold: {
    global: {
      branches: 72,
      functions: 82,
      lines: 84,
      statements: 81,
    },
    './src/features/ashen-rampart/': {
      branches: 88,
      functions: 95,
      lines: 95,
      statements: 94,
    },
    './src/features/primal-path/domain/': {
      branches: 70,
      functions: 85,
      lines: 85,
      statements: 85,
    },
    './src/features/risk-lcd/domain/': {
      branches: 85,
      functions: 85,
      lines: 90,
      statements: 90,
    },
    './src/features/risk-lcd/': {
      branches: 50,
      functions: 60,
      lines: 60,
      statements: 60,
    },
  },
};
