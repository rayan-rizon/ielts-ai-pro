import React, { useEffect, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { bandsAbove } from '@/features/testing/writing/report/reportViewModel';
import { ENGLISH, Skeleton, Switch } from '@/features/testing/report-desk/components/deskUi';
import { useSpeech } from '@/features/testing/report-desk/deskHooks';
import { useSpeakingComparison } from '../../hooks/useSpeakingComparison';

function ListenButton({ t, speech, text }) {
  if (!speech.available) return null;
  const on = speech.speaking === text;
  const Icon = on ? Square : Volume2;
  return (
    <button type="button" className="rd-b" onClick={() => speech.say(text)}>
      <Icon size={on ? 14 : 19} fill={on ? 'currentColor' : 'none'} aria-hidden="true" />
      {t(on ? 'stop' : 'listen')}
    </button>
  );
}

const ADD = { no_reason: 'tagReason', no_example: 'tagExample' };

function WhatToAdd({ t, issues }) {
  const missing = issues.filter((issue) => ADD[issue]);
  if (!missing.length) return null;
  return (
    <ul aria-label={t('betterAdd')}>
      {missing.map((issue) => (
        <li key={issue} className="rd-add">
          <span className="rd-dot rd-miss" aria-hidden="true">
            +
          </span>
          {t(ADD[issue])}
        </li>
      ))}
    </ul>
  );
}

function Notes({ t, notes, band }) {
  if (!notes.length) return null;
  return (
    <div style={{ marginTop: 16 }}>
      <h4 className="rd-h4">{t('whatMakes', { band })}</h4>
      <ul className="rd-fxs">
        {notes.map((note) => (
          <li key={note.phrase}>
            <b {...ENGLISH}>{note.phrase}</b>
            <p dir="auto">{note.why}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

const reasonFor = (feedback) => feedback.why || feedback.feedback || '';

function useLoad(load, canLoad, index, band) {
  useEffect(() => {
    if (canLoad) load(index, band);
  }, [canLoad, load, index, band]);
}

/** The band to open on: the saved answer's own, or the next one above the score. */
const openingBand = (bands, saved) => (bands.includes(saved) ? saved : (bands[0] ?? saved ?? null));

/** The band shown, and its text: the saved answer when it is that band's, else the reply. */
function useVersion({ feedback, bands, models }) {
  const { sampleBand: saved, suggestedAnswer, index } = feedback;
  const [chosen, setChosen] = useState(null);
  const band = chosen ?? openingBand(bands, saved);
  const canLoad = bands.length > 0 && index !== undefined;
  useLoad(models.load, canLoad, index, band);
  const reply = models.reply(index, band);
  const failed = Boolean(reply?.failed);
  // A saved answer with no band of its own only stands in when nothing else can be shown.
  const isOwn = [band === saved, !canLoad, failed && !saved].some(Boolean);
  const { sample, notes = [] } = reply?.data ?? {};
  return {
    band,
    setChosen,
    sample: sample || (isOwn ? suggestedAnswer : ''),
    failed,
    isOwn,
    notes,
    retry: () => models.retry(index, band),
  };
}

function VersionText({ t, version, feedback, speech }) {
  const reason = version.isOwn ? reasonFor(feedback) : '';
  return (
    <div key={version.sample} className="rd-swap">
      <p className="rd-model" {...ENGLISH}>
        {version.sample}
      </p>
      <div className="rd-act">
        <ListenButton t={t} speech={speech} text={version.sample} />
      </div>
      {reason && (
        <p className="rd-why" dir="auto">
          <b>{t(feedback.why ? 'whyItWorks' : 'examinerNote')}</b> {reason}
        </p>
      )}
      <Notes t={t} notes={version.notes} band={version.band} />
    </div>
  );
}

const Waiting = ({ children }) => (
  <div role="status">
    <p className="rd-small" style={{ marginTop: 14 }}>
      {children}
    </p>
    <Skeleton />
  </div>
);

const Failed = ({ t, version }) => (
  <div className="rd-act">
    {!version.sample && <p className="rd-small">{t('compareFailed')}</p>}
    <button type="button" className="rd-b" onClick={version.retry}>
      {t('tryAgain')}
    </button>
  </div>
);

function Versions({ t, answer, score, canCompare, models, speech }) {
  const { feedback, issues } = answer;
  const bands = canCompare ? bandsAbove(score) : [];
  const version = useVersion({ feedback, bands, models });
  return (
    <>
      <div className="rd-hd">
        <h3 className="rd-h3">{t('betterTitle')}</h3>
        {bands.length > 0 && (
          <Switch
            label={t('bandLabel')}
            value={version.band}
            onChange={version.setChosen}
            options={bands.map((value) => ({ value, label: `${t('bandLabel')} ${value}` }))}
          />
        )}
      </div>
      <WhatToAdd t={t} issues={issues} />
      {version.sample && (
        <VersionText t={t} version={version} feedback={feedback} speech={speech} />
      )}
      {!version.sample && !version.failed && (
        <Waiting>{t('writingBand', { band: version.band })}</Waiting>
      )}
      {version.failed && <Failed t={t} version={version} />}
    </>
  );
}

/** Nothing to compare with yet: say why, and offer the one step that helps. */
function NoVersion({ t, making, failed, anyFeedback, onAsk }) {
  if (making) return <Waiting>{t('betterMaking')}</Waiting>;
  if (anyFeedback) return <p className="rd-lead">{t('betterEmpty')}</p>;
  const text = failed ? 'betterFailed' : onAsk ? 'betterAsk' : 'betterEmpty';
  return (
    <>
      <p className="rd-lead">{t(text)}</p>
      {onAsk && (
        <div className="rd-act">
          <button type="button" className="rd-b rd-p" onClick={onAsk}>
            {t(failed ? 'tryAgain' : 'betterGet')}
          </button>
        </div>
      )}
    </>
  );
}

export function BetterAnswer({ t, answer, comparison, deepDive }) {
  const { sessionId, language, score, canCompare } = comparison;
  const speech = useSpeech();
  const models = useSpeakingComparison({ sessionId, language });
  const { feedback } = answer;
  return (
    <aside className="rd-pane rd-better" aria-label={t('betterTitle')}>
      {feedback?.suggestedAnswer ? (
        <Versions
          key={answer.id}
          t={t}
          answer={answer}
          score={score}
          canCompare={canCompare}
          models={models}
          speech={speech}
        />
      ) : (
        <>
          <h3 className="rd-h3">{t('betterTitle')}</h3>
          <NoVersion t={t} {...deepDive} />
          {feedback && reasonFor(feedback) && (
            <p className="rd-why" dir="auto">
              <b>{t('examinerNote')}</b> {reasonFor(feedback)}
            </p>
          )}
        </>
      )}
    </aside>
  );
}
