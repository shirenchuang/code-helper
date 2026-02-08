import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts', 'src/cli/index.ts'],
  format: ['cjs', 'esm'],
  dts: true,
  clean: true,
  sourcemap: true,
  splitting: false,
  outDir: 'dist',
  target: 'node20',
  external: [
    'inquirer',
    'chalk',
    'boxen',
    'ora',
    'figlet',
    'execa',
  ],
});
