import { describe, expect, it } from 'vitest';
import { compareLines } from '../../src/compare/compareLines';
import { fileContent, filePath } from '../../src/github/files';
import type { Solution } from '../../src/github/types';

const solution: Solution = { taskId: '1083', taskName: 'Missing Number', section: 'Introductory Problems', language: 'C++ (C++17)', submissionId: '5', code: 'int main() {}\n\n' };

describe('GitHub file', () => {
  it.each([
    ['{topic}/{number}-{name}.{ext}', '', 'introductory-problems/1083-missing-number.cpp'],
    ['{Topic}/{Name}.{ext}', 'solutions/cses', 'solutions/cses/Introductory Problems/Missing Number.cpp'],
    ['{number}.{ext}', '/a//b/', 'a/b/1083.cpp'],
    ['../../{number}.{ext}', '..', '1083.cpp'],
  ])('%s in "%s"', (filePattern, folder, path) => {
    expect(filePath(solution, { filePattern, folder })).toBe(path);
  });

  it('picks the file type from the language', () => {
    const path = (language: string) => filePath({ ...solution, language }, { filePattern: '{number}.{ext}', folder: '' });
    expect([path('Python3 (PyPy3)'), path('Java'), path('C'), path('Rust (2021)'), path('Node.js')]).toEqual(['1083.py', '1083.java', '1083.c', '1083.rs', '1083.js']);
  });

  it('adds the problem link once', () => {
    const content = fileContent(solution, { addLink: true });
    expect(content).toBe('// Problem: Missing Number\n// Link: https://cses.fi/problemset/task/1083\n// Topic: Introductory Problems\n\nint main() {}\n');
    expect(fileContent({ ...solution, code: content }, { addLink: true })).toBe(content);
    expect(fileContent(solution, { addLink: false })).toBe('int main() {}\n');
    expect(fileContent({ ...solution, language: 'Python3' }, { addLink: true })).toMatch(/^# Problem/);
  });
});

describe('line by line compare', () => {
  const kinds = (left: string, right: string) => compareLines(left, right).map((row) => row.kind);

  it('finds changed, added and removed lines', () => {
    expect(kinds('a\nb\nc', 'a\nx\nc')).toEqual(['same', 'changed', 'same']);
    expect(kinds('a\nc', 'a\nb\nc')).toEqual(['same', 'added', 'same']);
    expect(kinds('a\nb\nc', 'a\nc')).toEqual(['same', 'removed', 'same']);
    expect(kinds('a\nb', 'a  \r\nb\n')).toEqual(['same', 'same']);
  });

  it('keeps the line numbers of both sides', () => {
    expect(compareLines('a\nc', 'a\nb\nc')[2]).toMatchObject({ left: { line: 2 }, right: { line: 3 } });
  });
});
