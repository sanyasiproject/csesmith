import { describe, expect, it } from 'vitest';
import type { Template } from '../../src/storage/types';
import { fitInto, MAX_TEMPLATES, problemWith, wordBefore } from '../../src/ui/templates/helpers';

const template = (part: Partial<Template> = {}): Template => ({ name: 'Union find', shortcut: 'dsu', language: 'cpp', code: 'struct DSU {};', ...part });

describe('templates', () => {
  it('accepts a complete template and names what is missing', () => {
    expect(problemWith(template(), [])).toBeNull();
    expect(problemWith(template({ name: '' }), [])).toMatch(/name/);
    expect(problemWith(template({ shortcut: '' }), [])).toMatch(/shortcut/);
    expect(problemWith(template({ code: ' \n' }), [])).toMatch(/code/);
  });
  it('accepts only one word as a shortcut', () => {
    for (const shortcut of ['a b', '2sat', 'c++', 'é', 'a'.repeat(21)]) expect(problemWith(template({ shortcut }), []), shortcut).toMatch(/one word/);
    for (const shortcut of ['a', '_x', 'seg_2', 'a'.repeat(20)]) expect(problemWith(template({ shortcut }), []), shortcut).toBeNull();
  });
  it('refuses a used shortcut and a template over the limit', () => {
    expect(problemWith(template(), [template({ name: 'Old' })])).toMatch(/“Old” already uses/);
    const many = Array.from({ length: MAX_TEMPLATES }, (_, index) => template({ shortcut: `t${index}` }));
    expect(problemWith(template(), many)).toMatch(/Delete one/);
    expect(problemWith(template(), many.slice(1))).toBeNull();
  });
  it('finds the whole word before the cursor', () => {
    expect(['dsu', '    dsu', 'x.dsu', 'mydsu', 'dsu ', ''].map(wordBefore)).toEqual(['dsu', 'dsu', 'dsu', 'mydsu', '', '']);
  });
  it('indents every line after the first, but no empty line', () => {
    expect(fitInto('if x:\n    y()\n\nz()\n', '    ')).toBe('if x:\n        y()\n\n    z()');
    expect(fitInto('a\nb', 'int x = ')).toBe('a\nb');
  });
});
