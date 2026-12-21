import React, { useState } from 'react';
import { Check, Link2, Pause, Play, UserRound, AudioLines } from 'lucide-react';
import { reportLanguage } from '../../../../../supabase/functions/_shared/reportLanguages';
import { previewLanguages } from './feedbackSamples';
import './reviewExamples.css';

export function FriendTest() {
  return (
    <div className="ws-panel ws-pair">
      <div className="ws-pair-head">
        <small>Reading · Shared test</small>
        <span className="ws-pair-live">Live link</span>
      </div>

      <div className="ws-people">
        <div className="ws-person ws-person-you">
          <span className="ws-avatar">
            <UserRound size={19} strokeWidth={2} aria-hidden="true" />
            <i className="ws-ready-dot" aria-hidden="true" />
          </span>
          <b>You</b>
        </div>

        <div className="ws-connector" aria-hidden="true">
          <span className="ws-connector-track">
            <span className="ws-connector-pulse" />
          </span>
          <span className="ws-link-badge">
            <Link2 size={14} strokeWidth={2.25} />
          </span>
        </div>

        <div className="ws-person ws-person-friend">
          <span className="ws-avatar">
            <UserRound size={19} strokeWidth={2} aria-hidden="true" />
            <i className="ws-ready-dot" aria-hidden="true" />
          </span>
          <b>Friend</b>
        </div>
      </div>

      <strong className="ws-pair-status">
        <Check size={14} strokeWidth={2.6} aria-hidden="true" />
        Both ready to start
      </strong>
    </div>
  );
}

export function ListeningTrap() {
  return (
    <div className="ws-panel ws-trap">
      <small>
        <AudioLines size={18} />
        Part 1 · Change of plan
      </small>
      <div>
        “Let’s meet on <del>Monday</del>. Actually, <b>Tuesday</b> works better.”
      </div>
      <strong>
        <Check size={16} />
        The speaker changed the day.
      </strong>
    </div>
  );
}

const MARQUEE_ROWS = [
  {
    id: 'row-1',
    direction: 'left',
    duration: '26s',
    items: previewLanguages.slice(0, 5),
  },
  {
    id: 'row-2',
    direction: 'right',
    duration: '30s',
    items: [...previewLanguages.slice(4), previewLanguages[0]],
  },
  {
    id: 'row-3',
    direction: 'left',
    duration: '34s',
    items: [
      previewLanguages[2],
      previewLanguages[6],
      previewLanguages[1],
      previewLanguages[8],
      previewLanguages[4],
    ].filter(Boolean),
  },
];

export function FeedbackLanguage() {
  const [paused, setPaused] = useState(false);

  return (
    <div
      className={paused ? 'ws-lang-marquee is-paused' : 'ws-lang-marquee'}
      role="region"
      aria-label={`Supported feedback languages: ${previewLanguages.map((l) => l.name).join(', ')}`}
    >
      <button
        type="button"
        onClick={() => setPaused((v) => !v)}
        aria-label={paused ? 'Play language marquee' : 'Pause language marquee'}
        className="ws-marquee-toggle"
      >
        {paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
      </button>
      {MARQUEE_ROWS.map((row) => (
        <div
          key={row.id}
          className={`ws-marquee-row ws-marquee-${row.direction}`}
          style={{ '--marquee-duration': row.duration }}
          aria-hidden="true"
        >
          <div className="ws-marquee-track">
            {[0, 1].map((dup) => (
              <div key={dup} className="ws-marquee-group">
                {row.items.map((lang) => (
                  <span
                    key={`${row.id}-${dup}-${lang.code}`}
                    lang={lang.code}
                    dir={reportLanguage(lang.code).rtl ? 'rtl' : 'ltr'}
                    className="ws-lang-chip"
                  >
                    {lang.name}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
