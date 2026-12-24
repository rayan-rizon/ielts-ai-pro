import React from 'react';
import { ChevronLeft, ChevronRight, Mic } from 'lucide-react';
import { cn } from '@/lib/cn';
import { ENGLISH, FixList, PenMark, Track } from '@/features/testing/report-desk/components/deskUi';
import { spokenTime } from '@/features/testing/report-desk/deskStrings';
import { AnswerPlayback, AnswerPlaybackSkeleton } from '../report/AnswerPlayback';
import { markAnswer } from '../../utils/speakingReportInsights';
import { goalValue } from '../../utils/speakingDeskModel';
import { answerName } from './AnswerList';
import { answerLength, issueTag, lengthText } from './deskValues';
import { TryAgain } from './TryAgain';

function MarkedSpeech({ t, answer, flagged }) {
  const errors = answer.feedback?.grammaticalErrors ?? [];
  const segments = markAnswer(answer.text, { errors, flaggedWords: flagged });
  const marked = segments.some((segment) => segment.kind === 'error');
  let order = 0;
  return (
    <p className={cn('rd-say rd-me', marked && 'rd-pen')} {...ENGLISH}>
      {segments.map((segment, index) => {
        if (segment.kind === 'error')
          return (
            <PenMark
              key={index}
              wrong={segment.text}
              right={segment.error.correct}
              order={order++}
            />
          );
        if (segment.kind === 'word')
          return (
            <span key={index} className="rd-heard" title={segment.flag.issue || t('heardHint')}>
              {segment.text}
            </span>
          );
        return <React.Fragment key={index}>{segment.text}</React.Fragment>;
      })}
    </p>
  );
}

function Recordings({ answer, audio }) {
  if (!audio || !answer.turnIds?.length) return null;
  if (audio.loading) return <AnswerPlaybackSkeleton />;
  return (audio.clips ?? [])
    .filter((clip) => answer.turnIds.includes(clip.turnId))
    .map((clip) => <AnswerPlayback key={clip.turnId} clip={clip} audio={audio} />);
}

const errorFixes = (answer) =>
  (answer.feedback?.grammaticalErrors ?? []).map((error) => ({
    wrong: error.incorrect,
    right: error.correct,
    why: error.explanation,
  }));

function Reasons({ t, answer }) {
  const fixes = errorFixes(answer);
  const drift = answer.issues.includes('off_topic') ? answer.feedback?.topicDrift : '';
  const shown = drift && drift.trim().toLowerCase() !== 'null' ? drift : '';
  return (
    <>
      {shown && (
        <div style={{ marginTop: 14 }}>
          <h4 className="rd-h4">{t('topicTitle')}</h4>
          <p className="rd-lead" dir="auto">
            {shown}
          </p>
        </div>
      )}
      {fixes.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <h4 className="rd-h4">{t('whyChanged')}</h4>
          <FixList t={t} fixes={fixes} />
        </div>
      )}
    </>
  );
}

function LengthRow({ t, answer, basis }) {
  if (answer.ratio === null) return null;
  return (
    <div className="rd-len rd-num">
      <span>{answerLength(t, answer, basis)}</span>
      <Track fill={answer.ratio * 100} short={answer.tooShort} />
      <span className="rd-small">
        {t('goalOf', { value: lengthText(t, goalValue(answer, basis)) })}
      </span>
    </div>
  );
}

function Where({ t, answer, onStep }) {
  return (
    <div className="rd-where">
      <b>
        {t('partN', { n: answer.part })}, {answerName(t, answer)}
      </b>
      <span className="rd-nav">
        <button
          type="button"
          className="rd-b rd-i"
          aria-label={t('previous')}
          disabled={!onStep.back}
          onClick={onStep.back}
        >
          <ChevronLeft size={20} className="rd-flip" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="rd-b rd-i"
          aria-label={t('next')}
          disabled={!onStep.forward}
          onClick={onStep.forward}
        >
          <ChevronRight size={20} className="rd-flip" aria-hidden="true" />
        </button>
      </span>
    </div>
  );
}

/** The chosen question as the learner lived it: the examiner asks, they answer. */
export function Conversation({
  t,
  answer,
  basis,
  audio,
  flagged,
  onStep,
  rehearsing,
  saved,
  onTry,
  onCloseTry,
  onSaveTry,
}) {
  return (
    <article
      id={`answer-${answer.id}`}
      tabIndex={-1}
      className="rd-pane"
      aria-label={answer.question || answerName(t, answer)}
    >
      <Where t={t} answer={answer} onStep={onStep} />
      <div key={answer.id} className="rd-swap rd-seen">
        {answer.question && (
          <>
            <p className="rd-who">{t('examiner')}</p>
            <p className="rd-say" {...ENGLISH}>
              {answer.question}
            </p>
          </>
        )}
        <p className="rd-who rd-mine">
          {t('legendYou')}
          {answer.issues.map((issue) => (
            <span key={issue} className="rd-tag">
              {issueTag(t, answer, issue)}
            </span>
          ))}
        </p>
        <MarkedSpeech t={t} answer={answer} flagged={flagged} />
        <div style={{ marginTop: 10 }}>
          <Recordings answer={answer} audio={audio} />
        </div>
        <LengthRow t={t} answer={answer} basis={basis} />
        <Reasons t={t} answer={answer} />
        {rehearsing ? (
          <TryAgain
            t={t}
            answer={answer}
            basis={basis}
            onSave={(result) => onSaveTry(answer.id, result)}
            onClose={onCloseTry}
          />
        ) : (
          <div className="rd-act" style={{ alignItems: 'center' }}>
            <button type="button" className="rd-b rd-p" onClick={() => onTry(answer.id)}>
              <Mic size={18} aria-hidden="true" />
              {t('answerAgain')}
            </button>
            {saved && (
              <span className="rd-small rd-num">
                {t('lastTry', {
                  value: spokenTime(t, saved.seconds * 1000),
                  passed: saved.passed,
                  total: saved.total,
                })}
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
