import React, { useEffect, useRef } from 'react';
import { Check, Mic, Square, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { ENGLISH } from '@/features/testing/report-desk/components/deskUi';
import useRehearsal from '../../hooks/useRehearsal';
import { checkRehearsal, targetFor } from '../../utils/speakingReportInsights';
import { checkKey, goalValue } from '../../utils/speakingDeskModel';
import { answerLength, lengthText } from './deskValues';
import { spokenTime } from '@/features/testing/report-desk/deskStrings';

function Intro({ t, rehearsal, goal }) {
  return (
    <>
      <p className="rd-lead">
        {t('againIntro', { value: goal })} {t('againIdeas')}
      </p>
      <p className="rd-small" style={{ marginTop: 6 }}>
        {t(rehearsal.supportsTranscript ? 'againWrites' : 'againTimer')}
      </p>
      <div className="rd-act">
        <button type="button" className="rd-b rd-p" onClick={rehearsal.start}>
          <Mic size={18} aria-hidden="true" />
          {t('againStart')}
        </button>
      </div>
    </>
  );
}

function Recording({ t, rehearsal, goal, seconds }) {
  const filled = Math.min(1, rehearsal.seconds / seconds);
  return (
    <div>
      <p className="rd-hd rd-num" style={{ marginTop: 8 }}>
        <strong style={{ fontSize: 22 }}>{spokenTime(t, rehearsal.seconds * 1000)}</strong>
        <span className="rd-small">{t('goalOf', { value: goal })}</span>
      </p>
      <div className="rd-meter" aria-hidden="true">
        <i style={{ transform: `scaleX(${filled})` }} />
      </div>
      {rehearsal.supportsTranscript && (
        <p {...(rehearsal.transcript ? ENGLISH : {})} style={{ minHeight: 44 }}>
          {rehearsal.transcript || t('againListening')}
        </p>
      )}
      <div className="rd-act">
        <button type="button" className="rd-b" onClick={rehearsal.stop}>
          <Square size={14} fill="currentColor" aria-hidden="true" />
          {t('stop')}
        </button>
      </div>
    </div>
  );
}

const Tick = ({ pass }) => (
  <span className={cn('rd-tick', pass && 'rd-y')} aria-hidden="true">
    {pass && <Check size={14} strokeWidth={3} />}
  </span>
);

function Result({ t, answer, basis, rehearsal, result, onAgain }) {
  const now =
    basis === 'words' && result.hasTranscript
      ? { words: result.words }
      : { milliseconds: rehearsal.seconds * 1000 };
  return (
    <div aria-live="polite">
      <p className="rd-hd rd-num" style={{ marginTop: 10, justifyContent: 'flex-start' }}>
        <span className="rd-small">
          {t('againBefore')} <b>{answerLength(t, answer, basis)}</b>
        </span>
        <span>
          {t('againNow')} <b>{lengthText(t, now)}</b>
        </span>
      </p>
      <ul className="rd-checks">
        {result.checks.map((check) => (
          <li key={check.id}>
            <Tick pass={check.pass} />
            <span>{t(checkKey(check.id))}</span>
          </li>
        ))}
      </ul>
      <p className="rd-small" style={{ marginTop: 10 }}>
        {t('againNote')}
      </p>
      <div className="rd-act">
        <button type="button" className="rd-b" onClick={onAgain}>
          <Mic size={17} aria-hidden="true" />
          {t('tryAgain')}
        </button>
      </div>
    </div>
  );
}

/** Saves each finished try once. */
function useSavedResult(rehearsal, result, onSave) {
  const saved = useRef(false);
  useEffect(() => {
    if (!result) {
      saved.current = false;
      return;
    }
    if (saved.current) return;
    saved.current = true;
    onSave({
      seconds: rehearsal.seconds,
      words: result.words,
      passed: result.checks.filter((check) => check.pass).length,
      total: result.checks.length,
      at: new Date().toISOString(),
    });
  }, [result, rehearsal.seconds, onSave]);
}

export function TryAgain({ t, answer, basis, onSave, onClose }) {
  const rehearsal = useRehearsal();
  const target = targetFor(answer);
  const goal = lengthText(t, goalValue(answer, 'time'));
  const { transcript, seconds } = rehearsal;
  const done = rehearsal.status === 'done';
  const result = done
    ? checkRehearsal({ answer, issues: answer.issues, transcript, seconds })
    : null;
  useSavedResult(rehearsal, result, onSave);
  const close = () => {
    rehearsal.reset();
    onClose();
  };
  return (
    <section className="rd-rec rd-swap" aria-label={t('answerAgain')}>
      <div className="rd-hd">
        <h4 className="rd-h4">{t('answerAgain')}</h4>
        <button type="button" className="rd-b rd-i" aria-label={t('close')} onClick={close}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div key={rehearsal.status} className="rd-swap">
        {rehearsal.status === 'idle' && <Intro t={t} rehearsal={rehearsal} goal={goal} />}
        {rehearsal.status === 'recording' && (
          <Recording t={t} rehearsal={rehearsal} goal={goal} seconds={target.seconds} />
        )}
        {rehearsal.status === 'error' && (
          <p role="alert" style={{ color: 'var(--rd-bad)', fontWeight: 600 }}>
            {t('againBlocked')}
          </p>
        )}
        {result && (
          <Result
            t={t}
            answer={answer}
            basis={basis}
            rehearsal={rehearsal}
            result={result}
            onAgain={rehearsal.reset}
          />
        )}
      </div>
    </section>
  );
}
