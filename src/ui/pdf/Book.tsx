import { memo, type CSSProperties } from 'react';
import { CSES_ORIGIN } from '../../cses/constants';
import { CONTENTS_KEY, toRoman, type BookTopic, type PageNumbers, type TopicColor } from '../../pdf/book';
import type { PdfScope } from '../../pdf/scope';
import type { Chapter } from '../../pdf/types';
import { countOf } from '../common';

const LICENCE = 'CC BY-NC-SA 4.0';
const LICENCE_URL = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const taskUrl = (id: string) => `${CSES_ORIGIN}/problemset/task/${id}`;
const colorStyle = ({ deep, bright, soft }: TopicColor) => ({ '--deep': deep, '--bright': bright, '--soft': soft }) as CSSProperties;
const inCss = (text: string) => `"${text.replace(/[\\"]/g, '\\$&').replace(/\s+/g, ' ')}"`;

// The line above every page names the topic and the problem, so each problem needs its own page rule.
const PageRules = ({ topics, isSingle }: { topics: BookTopic[]; isSingle: boolean }) => (
  <style>
    {topics
      .flatMap(({ color, chapters }) =>
        chapters.map(
          ({ taskId, name, topic }, index) =>
            `@page p${taskId} { @top-left { content: ${inCss(topic)}; color: ${color.deep}; } @top-right { content: ${inCss(isSingle ? name : `${toRoman(index + 1)}. ${name}`)}; } @bottom-left { content: ${inCss(`cses.fi/problemset/task/${taskId}, ${LICENCE}`)}; } }`,
        ),
      )
      .join('\n')}
  </style>
);

function solutionLabel({ analysis, solutions }: Chapter): string {
  if (analysis === null) return 'My solution';
  return solutions > 1 ? `Analysis with ${solutions} solutions` : 'Analysis';
}

interface ChapterProps {
  chapter: Chapter;
  color: TopicColor;
  // Its place inside the topic. Null for one problem alone, which has no contents either.
  place: number | null;
}

const ChapterPages = memo(({ chapter, color, place }: ChapterProps) => {
  const { taskId, name, limits, question, analysis, own } = chapter;
  return (
    <article className="sheet chapter" id={`p${taskId}`} style={{ ...colorStyle(color), page: `p${taskId}` } as CSSProperties}>
      <div className="flow" data-key={taskId}>
        <header className="chapter-head">
          <h1>
            {place !== null && <span className="numeral">{toRoman(place)}. </span>}
            {name}
          </h1>
          <p className="facts">
            {limits.map((limit) => (
              <span key={limit}>{limit}</span>
            ))}
            <span className="strong">{solutionLabel(chapter)}</span>
            <a href={taskUrl(taskId)}>CSES {taskId}</a>
            {place !== null ? <a href="#contents">Contents</a> : <a href={LICENCE_URL}>{LICENCE}</a>}
          </p>
        </header>
        <section className="question">
          <h2 className="band">Question</h2>
          <div className="text" dangerouslySetInnerHTML={{ __html: question }} />
        </section>
        <section className="answer">
          <h2 className="band">Solution</h2>
          {analysis !== null ? (
            <div className="text" dangerouslySetInnerHTML={{ __html: analysis }} />
          ) : (
            <div className="text">
              <p className="own-note">My latest accepted code, submitted on {own?.date}. CSES has no analysis for this problem.</p>
              <div dangerouslySetInnerHTML={{ __html: own?.code ?? '' }} />
            </div>
          )}
        </section>
      </div>
    </article>
  );
});

const countAnalysed = (chapters: Chapter[]) => chapters.filter(({ analysis }) => analysis !== null).length;

const CoverFoot = ({ date }: { date: string }) => (
  <p className="under">
    <span>
      Questions and analyses: CSES Problem Set, <a href={LICENCE_URL}>{LICENCE}</a>
      <br />
      Made with CSESmith, for personal study
    </span>
    <span>{date}</span>
  </p>
);

const Cover = ({ topics, chapters, date }: { topics: BookTopic[]; chapters: Chapter[]; date: string }) => {
  return (
    <section className="sheet full cover">
      <p className="over">CSES Problem Set</p>
      <h1>
        Questions
        <br />
        and solutions
      </h1>
      <ul className="numbers">
        <li>
          <strong>{chapters.length}</strong> {chapters.length === 1 ? 'solved problem' : 'solved problems'}
        </li>
        <li>
          <strong>{topics.length}</strong> {topics.length === 1 ? 'topic' : 'topics'}
        </li>
        <li>
          <strong>{countAnalysed(chapters)}</strong> with analysis
        </li>
      </ul>
      {/* One square for each problem of a topic, filled when it is solved. */}
      <ul className="mosaic">
        {topics.map(({ name, color, problems }) => (
          <li key={name} style={colorStyle(color)}>
            <span>{name}</span>
            <span className="squares">
              {problems.map(({ id, isSolved }) => (
                <i key={id} className={isSolved ? 'filled' : ''} />
              ))}
            </span>
          </li>
        ))}
      </ul>
      <CoverFoot date={date} />
    </section>
  );
};

// One tile for each problem of the topic. A tile with a number leads to its problem.
const TopicCover = ({ topic, date }: { topic: BookTopic; date: string }) => (
  <section className="sheet full topic-cover" style={colorStyle(topic.color)}>
    <p className="over">CSES Problem Set</p>
    <h1>{topic.name}</h1>
    <ul className="numbers">
      <li>
        <strong>{topic.chapters.length}</strong> {topic.chapters.length === 1 ? 'solved problem' : 'solved problems'}
      </li>
      <li>
        <strong>{topic.problems.length}</strong> in this topic
      </li>
      <li>
        <strong>{countAnalysed(topic.chapters)}</strong> with analysis
      </li>
    </ul>
    <ul className="tiles">
      {topic.problems.map(({ id }) => {
        const place = topic.chapters.findIndex(({ taskId }) => taskId === id) + 1;
        return <li key={id}>{place > 0 && <a href={`#p${id}`}>{toRoman(place)}</a>}</li>;
      })}
    </ul>
    <CoverFoot date={date} />
  </section>
);

const Contents = ({ topics, numbers }: { topics: BookTopic[]; numbers: PageNumbers | null }) => (
  <nav className="sheet contents" id="contents">
    <div className="flow" data-key={CONTENTS_KEY}>
      <h1>Contents</h1>
      {topics.some(({ chapters }) => chapters.some(({ analysis }) => analysis === null)) && (
        <p className="legend">
          <i className="own-mark" /> CSES has no analysis, so the solution is my own code.
        </p>
      )}
      {topics.map((topic) => (
        <section key={topic.name} style={colorStyle(topic.color)}>
          <h2>
            <a href={`#topic-${topic.number}`}>
              <span className="topic-number">{topic.number}</span>
              <span>{topic.name}</span>
              <span className="page">{numbers?.topics.get(topic.name)}</span>
            </a>
          </h2>
          <ol>
            {topic.chapters.map(({ taskId, name, analysis }, index) => (
              <li key={taskId}>
                <a href={`#p${taskId}`}>
                  <span className="numeral">{toRoman(index + 1)}</span>
                  <span className="name">{name}</span>
                  {analysis === null && <i className="own-mark" />}
                  <span className="dots" />
                  <span className="page">{numbers?.chapters.get(taskId)}</span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  </nav>
);

// One topic has room for a line of its own for every problem, which also names the kind of solution.
const TopicContents = ({ topic, numbers }: { topic: BookTopic; numbers: PageNumbers | null }) => (
  <nav className="sheet contents one-topic" id="contents" style={colorStyle(topic.color)}>
    <div className="flow" data-key={CONTENTS_KEY}>
      <h1>Contents</h1>
      <ol>
        {topic.chapters.map((chapter, index) => (
          <li key={chapter.taskId}>
            <a href={`#p${chapter.taskId}`}>
              <span className="numeral">{toRoman(index + 1)}</span>
              <span className="name">{chapter.name}</span>
              <span className="kind">{solutionLabel(chapter)}</span>
              <span className="page">{numbers?.chapters.get(chapter.taskId)}</span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  </nav>
);

const TopicPage = ({ topic }: { topic: BookTopic }) => (
  <section className="sheet full topic-page" id={`topic-${topic.number}`} style={colorStyle(topic.color)}>
    <p className="big">{String(topic.number).padStart(2, '0')}</p>
    <h1>{topic.name}</h1>
    <p className="count">{countOf(topic.chapters.length, 'solved problem')}</p>
    <ol>
      {topic.chapters.map(({ taskId, name }, index) => (
        <li key={taskId}>
          <a href={`#p${taskId}`}>
            <span className="numeral">{toRoman(index + 1)}</span>
            <span className="name">{name}</span>
          </a>
        </li>
      ))}
    </ol>
  </section>
);

interface BookProps {
  topics: BookTopic[];
  // One problem alone needs no cover and no contents, one topic alone no topic pages.
  kind: PdfScope['kind'];
  numbers: PageNumbers | null;
  date: string;
}

export const Book = ({ topics, kind, numbers, date }: BookProps) => (
  <div className="book">
    <PageRules topics={topics} isSingle={kind === 'task'} />
    {kind === 'all' && (
      <>
        <Cover topics={topics} chapters={topics.flatMap(({ chapters }) => chapters)} date={date} />
        <Contents topics={topics} numbers={numbers} />
      </>
    )}
    {topics.map((topic) => (
      <div key={topic.name}>
        {kind === 'all' && <TopicPage topic={topic} />}
        {kind === 'topic' && (
          <>
            <TopicCover topic={topic} date={date} />
            <TopicContents topic={topic} numbers={numbers} />
          </>
        )}
        {topic.chapters.map((chapter, index) => (
          <ChapterPages key={chapter.taskId} chapter={chapter} color={topic.color} place={kind === 'task' ? null : index + 1} />
        ))}
      </div>
    ))}
  </div>
);
