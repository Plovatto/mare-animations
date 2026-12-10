module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Circular imports hide coupling and break module initialization order.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-orphans',
      severity: 'error',
      comment: 'Every source file must be reachable; orphans are dead code.',
      from: { orphan: true, pathNot: ['\\.d\\.ts$', '(^|/)[^/]+\\.config\\.(js|cjs|mjs|ts)$'] },
      to: {},
    },
    {
      name: 'core-stays-at-the-bottom',
      severity: 'error',
      comment: 'src/core holds pure helpers and imports nothing else from src.',
      from: { path: '^src/core/' },
      to: { path: '^src/', pathNot: '^src/core/' },
    },
    {
      name: 'options-do-not-reach-runtime',
      severity: 'error',
      comment: 'Options describe data and never depend on rendering or runtime code.',
      from: { path: '^src/options/' },
      to: { path: '^src/(render|runtime)/|^src/[^/]+\\.tsx?$' },
    },
    {
      name: 'render-does-not-reach-runtime',
      severity: 'error',
      comment: 'The renderer only draws; runtime behaviour lives above it.',
      from: { path: '^src/render/' },
      to: { path: '^src/runtime/|^src/[^/]+\\.tsx?$' },
    },
    {
      name: 'demo-uses-the-public-entry',
      severity: 'error',
      comment: 'The demo consumes the library like any user, through src/index.ts.',
      from: { path: '^demo/' },
      to: { path: '^src/', pathNot: '^src/index\\.ts$' },
    },
    {
      name: 'source-does-not-import-tests-or-demo',
      severity: 'error',
      comment: 'Library code never depends on tests or the demo.',
      from: { path: '^src/' },
      to: { path: '^(test|demo)/' },
    },
    {
      name: 'source-does-not-use-dev-dependencies',
      severity: 'error',
      comment: 'Development tools never reach the published bundle.',
      from: { path: '^src/' },
      to: { dependencyTypes: ['npm-dev'], pathNot: '^node_modules/(react|@types/react)/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.json' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
  },
}
