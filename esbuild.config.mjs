import esbuild from 'esbuild';

const prod = process.argv.includes('--production');

const context = await esbuild.context({
  entryPoints: ['plugin/main.ts'],
  bundle: true,
  external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*', 'fs', 'path', 'node:fs', 'node:path', 'better-sqlite3'],
  format: 'cjs',
  target: 'es2020',
  platform: 'browser',
  sourcemap: prod ? false : 'inline',
  logLevel: 'info',
  outfile: 'plugin/main.js',
});

if (prod) {
  await context.rebuild();
  await context.dispose();
} else {
  await context.watch();
}
