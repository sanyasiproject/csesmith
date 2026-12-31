import type { CatalogTask } from '../cses/types';
import type { Chapter } from './types';

export interface TopicColor {
  // Carries white text, and is readable on white.
  deep: string;
  // For dark pages.
  bright: string;
  soft: string;
}

const COLORS: TopicColor[] = [
  { deep: '#b93c0a', bright: '#ff8a4c', soft: '#fdf0e8' },
  { deep: '#1757ac', bright: '#6cb0ff', soft: '#ebf3fd' },
  { deep: '#14722f', bright: '#5fd68a', soft: '#e8f6ec' },
  { deep: '#5b3fc4', bright: '#a99bff', soft: '#f0edfc' },
  { deep: '#a1286a', bright: '#ff8ac2', soft: '#fcebf4' },
  { deep: '#0b6b74', bright: '#58d0db', soft: '#e6f5f6' },
  { deep: '#855a00', bright: '#f2c04f', soft: '#fdf4dd' },
  { deep: '#46566b', bright: '#a9bacf', soft: '#eef1f5' },
];

export interface BookTopic {
  name: string;
  number: number;
  color: TopicColor;
  chapters: Chapter[];
  // Every problem CSES has in this topic.
  problems: { id: string; isSolved: boolean }[];
}

// Topics and problems keep the order of CSES. A topic without a chapter is left out.
export function groupTopics(chapters: Chapter[], tasks: CatalogTask[]): BookTopic[] {
  const byId = new Map(chapters.map((chapter) => [chapter.taskId, chapter]));
  const names = [...new Set(tasks.map(({ section }) => section))];
  return names
    .map((name, index) => {
      const own = tasks.filter(({ section }) => section === name);
      return {
        name,
        chapters: own.flatMap(({ id }) => byId.get(id) ?? []),
        problems: own.map(({ id, status }) => ({ id, isSolved: status === 'solved' })),
        // By its place on CSES, so a topic has the same colour in every PDF.
        color: COLORS[index % COLORS.length]!,
      };
    })
    .filter((topic) => topic.chapters.length > 0)
    .map((topic, index) => ({ ...topic, number: index + 1 }));
}

const ROMAN: [number, string][] = [[100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];

// Small letters, because many names of CSES end with a large I or II.
export function toRoman(value: number): string {
  const [size, letters] = ROMAN.find(([step]) => step <= value) ?? [0, ''];
  return size === 0 ? '' : letters + toRoman(value - size);
}

export interface PageNumbers {
  topics: Map<string, number>;
  chapters: Map<string, number>;
  total: number;
}

export const CONTENTS_KEY = 'contents';

// The cover and every topic page take one page. "lengths" holds the pages of the contents and of each chapter.
export function numberPages(topics: BookTopic[], lengths: Map<string, number>, hasTopicPages: boolean): PageNumbers {
  let page = 2 + (lengths.get(CONTENTS_KEY) ?? 1);
  const numbers: PageNumbers = { topics: new Map(), chapters: new Map(), total: 0 };
  for (const topic of topics) {
    if (hasTopicPages) numbers.topics.set(topic.name, page++);
    for (const { taskId } of topic.chapters) {
      numbers.chapters.set(taskId, page);
      page += lengths.get(taskId) ?? 1;
    }
  }
  return { ...numbers, total: page - 1 };
}
