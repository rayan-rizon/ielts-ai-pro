import React from 'react';
import { ArrowRight, Check, Lightbulb, Target } from 'lucide-react';
import {
  ENGLISH,
  PenMark,
  Seen,
  SectionHead,
} from '@/features/testing/report-desk/components/deskUi';
import { cn } from '@/lib/cn';
import { goalValue } from '../../utils/speakingDeskModel';
import { answerLength, lengthText } from './deskValues';
import { MouthPicture, hasMouth } from './MouthPicture';

function LengthPicture({ t, fix, basis }) {
  const { answer } = fix;
  return (
    <div className="rd-gh">
      <i className="rd-grow" style={{ width: `${Math.max(6, answer.ratio * 100)}%` }} />
      <b className="rd-num">{answerLength(t, answer, basis)}</b>
      <span className="rd-num">{lengthText(t, goalValue(answer, basis))}</span>
    </div>
  );
}

function LinksPicture({ t, fix }) {
  const { issues } = fix.answer;
  const steps = [
    { label: 'linkAnswer', done: true },
    { label: 'linkReason', done: !issues.includes('no_reason') },
    // A plus is what to add next; an example comes after the reason either way.
    { label: 'linkExample', done: false },
  ];
  return (
    <div className="rd-links">
      {steps.map((step, index) => (
        <div key={step.label}>
          <span
            className={cn('rd-dot rd-pop', !step.done && 'rd-miss')}
            style={{ '--i': index * 3 }}
          >
            {step.done ? <Check size={20} strokeWidth={3} aria-hidden="true" /> : '+'}
          </span>
          {t(step.label)}
        </div>
      ))}
    </div>
  );
}

const PenPicture = ({ fix }) => (
  <span {...ENGLISH}>
    <PenMark {...fix.pen} />
  </span>
);

const TopicPicture = ({ fix }) => (
  <p className="rd-quote rd-clamp" {...ENGLISH}>
    {fix.answer.question}
  </p>
);

function SoundPicture({ t, fix }) {
  const { sound, pairs } = fix.sound;
  return (
    <>
      {hasMouth(sound) && <MouthPicture sound={sound} label={t('soundMouth')} />}
      <span {...ENGLISH}>
        <span className="rd-sound">/{sound}/</span>
        {pairs[0] && <span style={{ display: 'block' }}>{pairs[0][0]}</span>}
      </span>
    </>
  );
}

function FixPicture({ t, fix, basis }) {
  if (fix.id === 'too_short') return <LengthPicture t={t} fix={fix} basis={basis} />;
  if (fix.id === 'links') return <LinksPicture t={t} fix={fix} />;
  if (fix.id === 'off_topic') return <TopicPicture fix={fix} />;
  if (fix.id === 'pronunciation') return <SoundPicture t={t} fix={fix} />;
  if (fix.pen) return <PenPicture fix={fix} />;
  const Icon = fix.id === 'advice' ? Lightbulb : Target;
  return <Icon size={34} strokeWidth={1.8} color="var(--rd-acc)" aria-hidden="true" />;
}

function fixTitle(t, fix) {
  if (fix.id !== 'advice') return t(`${fix.text}Title`);
  return fix.text ? t(fix.text) : fix.title;
}

function FixCard({ t, fix, number, basis, onShow }) {
  const written = fix.id === 'advice';
  return (
    <article className="rd-card rd-f3">
      <div className="rd-pic">
        <FixPicture t={t} fix={fix} basis={basis} />
      </div>
      <div className="rd-tx">
        <h3 className="rd-h3">
          <span className="rd-num">{number}</span>
          <span dir="auto">{fixTitle(t, fix)}</span>
        </h3>
        <p dir="auto">
          {written ? fix.body : t(`${fix.text}Text`, { count: fix.count, total: fix.total })}
        </p>
        {!written && (
          <button type="button" className="rd-b" onClick={() => onShow(fix)}>
            {t('showMe')}
            <ArrowRight size={17} className="rd-flip" aria-hidden="true" />
          </button>
        )}
      </div>
    </article>
  );
}

export function SpeakingFixes({ t, fixes, basis, onShow }) {
  if (!fixes.length) return null;
  return (
    <Seen aria-labelledby="desk-fixes">
      <SectionHead id="desk-fixes" title={t('fixesTitle')} sub={t('fixesSub')} />
      <div className="rd-row rd-cards" style={{ '--n': fixes.length }}>
        {fixes.map((fix, index) => (
          <FixCard
            key={`${fix.id}-${index}`}
            t={t}
            fix={fix}
            number={index + 1}
            basis={basis}
            onShow={onShow}
          />
        ))}
      </div>
    </Seen>
  );
}
