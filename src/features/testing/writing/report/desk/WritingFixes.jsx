import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import {
  ENGLISH,
  PenMark,
  Seen,
  SectionHead,
} from '@/features/testing/report-desk/components/deskUi';
import { bandText, nextBand } from '@/features/testing/report-desk/deskModel';
import { minimumWordsFor } from '../../utils/writingReportModel';

const LengthPicture = ({ t, count, minimum }) => (
  <div className="rd-gh">
    <i className="rd-grow" style={{ width: `${Math.max(6, (count / minimum) * 100)}%` }} />
    <b className="rd-num">{count}</b>
    <span className="rd-num">{t('minimumOf', { min: minimum })}</span>
  </div>
);

function ScorePicture({ card }) {
  const next = nextBand(card.score);
  return (
    <span className="rd-num rd-climbto">
      <b>{bandText(card.score)}</b>
      {next && (
        <>
          <ArrowRight size={26} className="rd-flip" aria-hidden="true" />
          <em className="rd-pop">{bandText(next)}</em>
        </>
      )}
    </span>
  );
}

/** Drawn from the essay when the marker quoted it, else from the score itself. */
function Picture({ t, card, feedback, taskType }) {
  if (card.kind === 'length')
    return (
      <LengthPicture t={t} count={Number(feedback.wordCount)} minimum={minimumWordsFor(taskType)} />
    );
  if (card.pen)
    return (
      <span {...ENGLISH}>
        <PenMark {...card.pen} />
      </span>
    );
  if (card.evidence)
    return (
      <p className="rd-quote rd-clamp" {...ENGLISH}>
        {card.evidence}
      </p>
    );
  return <ScorePicture card={card} />;
}

function Card({ t, card, number, onShow, ...picture }) {
  return (
    <article className="rd-card rd-f3">
      <div className="rd-pic">
        <Picture t={t} card={card} {...picture} />
      </div>
      <div className="rd-tx">
        <h3 className="rd-h3">
          <span className="rd-num">{number}</span>
          <span dir="auto">{card.title}</span>
        </h3>
        {card.body && <p dir="auto">{card.body}</p>}
        <p className="rd-small">{card.criterion}</p>
        {card.goal?.key && (
          <p className="rd-small">
            <b>{t('goalLabel', { band: card.goal.band })}:</b> {t(card.goal.key)}
          </p>
        )}
        {card.paragraph !== null && (
          <button type="button" className="rd-b" onClick={() => onShow(card.paragraph)}>
            {t('showInEssay')}
            <ArrowRight size={17} className="rd-flip" aria-hidden="true" />
          </button>
        )}
      </div>
    </article>
  );
}

export function NothingToFix({ t }) {
  return (
    <section className="rd-card">
      <h2 className="rd-h2">{t('noProblemTitle')}</h2>
      <p className="rd-lead">{t('noProblemBody')}</p>
    </section>
  );
}

/** Up to three cards share a row; four make two rows of two. */
const perRow = (count) => (count === 4 ? 2 : count);

export function WritingFixes({ t, cards, feedback, taskType, onShow }) {
  if (!cards.length) return <NothingToFix t={t} />;
  return (
    <Seen aria-labelledby="desk-fixes">
      <SectionHead id="desk-fixes" title={t('fixesTitle')} sub={t('fixesSub')} />
      <div className="rd-row rd-cards" style={{ '--n': perRow(cards.length) }}>
        {cards.map((card, index) => (
          <Card
            key={`${card.title}-${index}`}
            t={t}
            card={card}
            number={index + 1}
            feedback={feedback}
            taskType={taskType}
            onShow={onShow}
          />
        ))}
      </div>
    </Seen>
  );
}

/** Task 1 only: which of the chart's main features the answer mentions. */
export function ChartCheck({ t, check }) {
  if (!check) return null;
  const covered = check.features.filter((feature) => feature.covered).length;
  return (
    <Seen className="rd-card" aria-labelledby="desk-chart">
      <SectionHead id="desk-chart" title={t('chartCheck')} sub={check.message} />
      {check.features.length > 0 && (
        <>
          <p className="rd-h4" style={{ marginTop: 14 }}>
            {t('mainFeatures')}{' '}
            <span className="rd-small rd-num">
              {t('featuresMentioned', { covered, total: check.features.length })}
            </span>
          </p>
          <ul className="rd-feat" style={{ marginTop: 4 }}>
            {check.features.map((feature, index) => (
              <li key={feature.text}>
                <span
                  className={feature.covered ? 'rd-dot rd-pop' : 'rd-dot rd-miss rd-pop'}
                  style={{ '--i': index * 2 }}
                  aria-hidden="true"
                >
                  {feature.covered ? <Check size={16} strokeWidth={3} /> : '+'}
                </span>
                <div>
                  <p dir="auto">{feature.text}</p>
                  {!feature.covered && <p className="rd-small">{t('featureMissing')}</p>}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {check.limitations && (
        <p className="rd-small" dir="auto" style={{ marginTop: 10 }}>
          {check.limitations}
        </p>
      )}
    </Seen>
  );
}
