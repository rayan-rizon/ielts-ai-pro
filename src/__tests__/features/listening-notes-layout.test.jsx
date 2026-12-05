import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import GapFillContent from '@/features/testing/listening/components/ListeningTest/components/GapFillContent';
import { plainTextToEditorHtml } from '@/components/admin/tests/builders/plainTextToEditorHtml';

const notes = [
  'Discovery',
  '• Karl von Frisch noticed the bees.',
  '',
  'The waggle dance',
  '• The dance is performed on a [gap] surface.',
].join('\n');

const form = 'Riverside Club — Application\n\nSurname: [gap]\nHome telephone: [gap]';

const renderText = (text) =>
  render(
    <GapFillContent
      question={{ id: 'q1', gap_fill: { text } }}
      answers={{}}
      handleAnswerChange={() => {}}
      toggleFlag={() => {}}
      flaggedQuestions={new Set()}
      isFinished={false}
      questionNum={1}
    />
  ).container;

const headings = (root) => [...root.querySelectorAll('h5')].map((el) => el.textContent);

describe('plainTextToEditorHtml', () => {
  it('keeps every line as its own paragraph for the rich text editor', () => {
    expect(plainTextToEditorHtml('A: [gap]\n\nB')).toBe('<p>A: [gap]</p><p><br></p><p>B</p>');
  });

  it('leaves existing editor HTML and empty values alone', () => {
    expect(plainTextToEditorHtml('<p>A</p><p>B</p>')).toBe('<p>A</p><p>B</p>');
    expect(plainTextToEditorHtml('')).toBe('');
  });
});

describe('listening notes layout', () => {
  it.each([
    ['plain text', notes],
    ['editor HTML', plainTextToEditorHtml(notes)],
  ])('shows section headings and bullets from %s', (_, text) => {
    const root = renderText(text);
    expect(headings(root)).toEqual(['Discovery', 'The waggle dance']);
    expect(root.querySelectorAll('li')).toHaveLength(2);
  });

  it('puts each form field on its own row under the form heading', () => {
    const root = renderText(plainTextToEditorHtml(form));
    expect(headings(root)).toEqual(['Riverside Club — Application']);
    const rows = [...root.querySelectorAll('.gap-line')];
    expect(rows.map((row) => row.querySelectorAll('input').length)).toEqual([1, 1]);
  });

  it('does not treat ordinary prose as a heading', () => {
    expect(headings(renderText('The library opens at [gap]\nand closes late.'))).toEqual([]);
  });

  it.each([
    '(Example) Name: Margaret Smith',
    '(Example) the Main Hall seats 200',
    'Postcode: BH5 2OP',
    '[NOTES_SUBTITLE: But architects and town planners]',
  ])('keeps the Cambridge line "%s" as body text', (line) => {
    expect(headings(renderText(`<p>${line}</p><p><br></p><p>* Visit the [gap]</p>`))).toEqual([]);
  });

  it('never prints "undefined" for editor list markup', () => {
    const root = renderText('<ol><li data-list="bullet">Bring a [gap]</li></ol>');
    expect(root.textContent).not.toContain('undefined');
    expect(root.querySelectorAll('li')).toHaveLength(1);
  });
});
