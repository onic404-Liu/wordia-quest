import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runContentChecks } from '../src/data/contentChecks.js';

const root = join(import.meta.dirname, '..');
const manifest = JSON.parse(readFileSync(join(root, 'public/assets/manifest.json'), 'utf8'));

describe('content data', () => {
  it.each(runContentChecks(manifest).map((c) => [c.name, c.problems]))('%s', (_name, problems) => {
    expect(problems).toEqual([]);
  });

  it('every image in the asset manifest exists on disk', () => {
    const paths = [];
    const walk = (node) => {
      if (typeof node === 'string' && node.startsWith('/assets/')) paths.push(node);
      else if (node && typeof node === 'object') Object.values(node).forEach(walk);
    };
    walk(manifest);
    expect(paths.length).toBeGreaterThan(20);
    expect(paths.filter((p) => !existsSync(join(root, 'public', p)))).toEqual([]);
  });
});
