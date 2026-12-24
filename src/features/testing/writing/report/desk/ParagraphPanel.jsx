import React from 'react';
import { PenLine } from 'lucide-react';
import {
  MIN_WORDS,
  segmentModelParagraph,
} from '../../../../../../supabase/functions/_shared/writingBandModels';
import { ENGLISH, Skeleton, Switch } from '@/features/testing/report-desk/components/deskUi';
import { modelCriterionLabel } from '../../utils/writingReportModel';
import { paragraphName } from '../components/paragraphName';
import { MODEL_ERROR_TEXT, useShownBand } from '../useShownBand';
import { FixRow, fixKey } from './FixRow';

function ModelNotes({ t, band, notes, taskType, translated }) {
  if (!notes.length) return null;
  const inEnglish = t.language !== 'en' && !translated;
  return (
    <div style={{ marginTop: 16 }}>
      <h4 className="rd-h4">{t('whatMakes', { band })}</h4>
      {inEnglish && <p className="rd-small">{t('notesEnglish')}</p>}
      <ul className="rd-fxs">
        {notes.map((note) => (
          <li key={note.n}>
            <b>
              <span className="rd-ref rd-num">{note.n}</span>{' '}
              {modelCriterionLabel(note.criterion, taskType, t)}
            </b>
            <p {...(inEnglish ? ENGLISH : {})}>{note.why}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ModelText({ paragraph }) {
  return (
    <p className="rd-model rd-serif" {...ENGLISH}>
      {segmentModelParagraph(paragraph.model, paragraph.notes).map((segment, index) =>
        segment.n ? (
          <mark key={index}>
            {segment.text}
            <sup className="rd-ref rd-num">{segment.n}</sup>
          </mark>
        ) : (
          <React.Fragment key={index}>{segment.text}</React.Fragment>
        )
      )}
    </p>
  );
}

function Version({ t, band, entry, index, archived, models, taskType }) {
  if (!entry && archived)
    return (
      <div className="rd-act">
        <button type="button" className="rd-b" onClick={() => models.load(band)}>
          {t('showBandVersion', { band })}
        </button>
      </div>
    );
  if (entry?.status === 'failed')
    return (
      <div role="alert">
        <p className="rd-lead">{t(MODEL_ERROR_TEXT[entry.code] || 'compareFailed')}</p>
        <div className="rd-act">
          <button type="button" className="rd-b" onClick={() => models.retry(band)}>
            {t('tryAgain')}
          </button>
        </div>
      </div>
    );
  if (entry?.status !== 'ready')
    return (
      <div role="status">
        <p className="rd-small" style={{ marginTop: 12 }}>
          {t('writingBand', { band })}
        </p>
        <Skeleton widths={[100, 94, 100, 88, 62]} />
      </div>
    );
  const paragraph = entry.data.paragraphs.find((item) => item.index === index);
  if (!paragraph) return <p className="rd-lead">{t('compareFailed')}</p>;
  return (
    <div className="rd-swap" key={`${band}-${index}`}>
      <ModelText paragraph={paragraph} />
      <p className="rd-small" style={{ marginTop: 8 }}>
        {t('studyPattern')}
      </p>
      <ModelNotes
        t={t}
        band={band}
        notes={paragraph.notes}
        taskType={taskType}
        translated={entry.data.notesTranslated}
      />
    </div>
  );
}

/** The chosen paragraph a band or two higher, asked for once per band. */
function Stronger({ t, content, models, archived, overallBand, target, index }) {
  const { band, setBand } = useShownBand({
    bands: content.bands,
    overallBand,
    target,
    paragraph: content.comparable.find((paragraph) => paragraph.index === index),
    models,
    archived,
  });
  return (
    <div className="rd-stronger">
      <div className="rd-hd">
        <h3 className="rd-h4">{t('strongerTitle')}</h3>
        <Switch
          label={t('compareWith')}
          value={band}
          onChange={setBand}
          options={content.bands.map((value) => ({
            value,
            label: `${t('bandLabel')} ${value}`,
          }))}
        />
      </div>
      <Version
        t={t}
        band={band}
        entry={models.entry(band)}
        index={index}
        archived={archived}
        models={models}
        taskType={content.taskType}
      />
    </div>
  );
}

/** Everything about the paragraph that is open: its fixes, then a stronger version. */
export function ParagraphPanel({ t, entry, content, fixed, onUse, onRevise, stronger }) {
  const hasStronger =
    content.canCompare && content.comparable.some((paragraph) => paragraph.index === entry.index);
  const tooShort = [content.canCompare, entry.role === 'body', entry.words < MIN_WORDS].every(
    Boolean
  );
  return (
    <aside className="rd-card rd-side" aria-labelledby="desk-paragraph">
      <div key={entry.index} className="rd-swap">
        <h2 className="rd-h2" id="desk-paragraph">
          {paragraphName(t, entry)}
        </h2>
        <p className="rd-small rd-num">
          {t('wordsCount', { count: entry.words })}
          {entry.marks.length > 0 && `, ${t('toFixCount', { count: entry.marks.length })}`}
        </p>
        {entry.note && (
          <p className="rd-lead" dir="auto">
            {entry.note}
          </p>
        )}
        {entry.marks.length ? (
          <>
            <h3 className="rd-h4" style={{ marginTop: 14 }}>
              {t('whyChanged')}
            </h3>
            <ul className="rd-fxs">
              {entry.marks.map((fix) => (
                <FixRow
                  key={fix.n}
                  t={t}
                  fix={fix}
                  done={fixed.fixed.includes(fixKey(fix))}
                  onToggle={() => fixed.toggle(fixKey(fix))}
                  onUse={onUse && (() => onUse(fix))}
                />
              ))}
            </ul>
          </>
        ) : (
          <p className="rd-lead">{t('partClean')}</p>
        )}
        {onRevise && (
          <div className="rd-act">
            <button type="button" className="rd-b rd-p" onClick={onRevise}>
              <PenLine size={17} aria-hidden="true" />
              {t('rewriteSelf')}
            </button>
          </div>
        )}
      </div>
      {tooShort && (
        <div className="rd-stronger">
          <h3 className="rd-h4">{t('strongerTitle')}</h3>
          <p className="rd-lead">{t('strongerShort')}</p>
        </div>
      )}
      {hasStronger && <Stronger t={t} content={content} index={entry.index} {...stronger} />}
    </aside>
  );
}
