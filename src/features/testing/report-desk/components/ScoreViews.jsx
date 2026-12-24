import React from 'react';
import { ChevronDown } from 'lucide-react';
import { bandText, columnScale } from '../deskModel';

const RADII = [132, 108, 84, 60];
const COLOURS = ['var(--rd-c1)', 'var(--rd-c2)', 'var(--rd-c3)', 'var(--rd-c4)'];

const Arc = ({ radius, length, colour, index, gap }) =>
  length > 0 ? (
    <circle
      className={gap ? 'rd-arc rd-gaparc' : 'rd-arc'}
      cx="150"
      cy="150"
      r={radius}
      pathLength="100"
      stroke={colour}
      strokeDasharray={`${length} 200`}
      style={{ '--len': length, '--i': index }}
    />
  ) : null;

function Note({ t, row }) {
  if (row.score === null) return <span className="rd-note rd-unm">{t('notMeasured')}</span>;
  return row.note ? <span className="rd-note">{row.note}</span> : null;
}

function LegendRow({ t, row, index, onPick }) {
  const body = (
    <>
      <i style={{ background: COLOURS[index] }} aria-hidden="true" />
      <span>
        <b>{row.label}</b>
        <Note t={t} row={row} />
      </span>
      <strong className="rd-num">{bandText(row.score)}</strong>
      {row.to === null ? (
        <span />
      ) : (
        <em className="rd-num" aria-label={t('raiseTo', { band: bandText(row.to) })}>
          {bandText(row.to)}
        </em>
      )}
    </>
  );
  if (!row.canOpen) return <div className="rd-rl">{body}</div>;
  return (
    <button type="button" className="rd-rl" onClick={() => onPick(row.id)}>
      {body}
      <ChevronDown size={16} className="rd-go" aria-hidden="true" />
    </button>
  );
}

/** The band in the middle; it opens what to fix first when the report has that. */
function Middle({ overall, overallLabel, onOpen }) {
  const body = (
    <>
      <strong className="rd-num">{bandText(overall)}</strong>
      <small>{overallLabel}</small>
    </>
  );
  if (!onOpen) return <div className="rd-mid">{body}</div>;
  return (
    <div className="rd-mid">
      <button type="button" onClick={onOpen}>
        {body}
      </button>
    </div>
  );
}

/** Four rings; a full ring is the learner's target (or band 9 without one). */
export function ScoreRings({ t, rows, overall, overallLabel, onPick, onOverall }) {
  return (
    <div className="rd-rings rd-swap">
      <div className="rd-dial">
        <svg viewBox="0 0 300 300" aria-hidden="true">
          <g transform="rotate(-90 150 150)">
            {rows.map((row, index) => (
              // The list beside the rings has the same actions for keyboards and screen readers.
              <g
                key={row.id}
                className={row.canOpen ? 'rd-ring' : undefined}
                onClick={row.canOpen ? () => onPick(row.id) : undefined}
              >
                <circle
                  cx="150"
                  cy="150"
                  r={RADII[index]}
                  stroke="var(--rd-trk)"
                  strokeDasharray={row.score === null ? '3 26' : undefined}
                />
                <Arc
                  gap
                  radius={RADII[index]}
                  length={row.gapArc}
                  colour="var(--rd-gap)"
                  index={index}
                />
                <Arc radius={RADII[index]} length={row.arc} colour={COLOURS[index]} index={index} />
              </g>
            ))}
          </g>
        </svg>
        <Middle overall={overall} overallLabel={overallLabel} onOpen={onOverall} />
      </div>
      <div>
        {rows.map((row, index) => (
          <LegendRow key={row.id} t={t} row={row} index={index} onPick={onPick} />
        ))}
      </div>
    </div>
  );
}

function Column({ t, row, index, heightOf, onPick }) {
  const height = row.score === null ? 0 : heightOf(row.score);
  const goal = row.to === null ? 0 : heightOf(row.to);
  const Box = row.canOpen ? 'button' : 'div';
  const action = row.canOpen ? { type: 'button', onClick: () => onPick(row.id) } : {};
  return (
    <Box className={row.to === null ? 'rd-cl' : 'rd-cl rd-hot'} {...action}>
      <div className="rd-bar" style={{ '--i': index }}>
        {goal > 0 && (
          <>
            <em className="rd-num" style={{ bottom: goal + 3 }}>
              <span className="rd-sr">{t('raiseTo', { band: '' })}</span>
              {bandText(row.to)}
            </em>
            <span className="rd-gapc rd-rise" style={{ height: goal }} />
          </>
        )}
        {height > 0 && (
          <span className="rd-fil rd-rise" style={{ height }}>
            <strong className="rd-num">{bandText(row.score)}</strong>
          </span>
        )}
      </div>
      <b>{row.label}</b>
      <Note t={t} row={row} />
    </Box>
  );
}

export function ScoreColumns({ t, rows, target, onPick }) {
  const heightOf = columnScale(rows, target);
  return (
    <div className="rd-cols rd-swap rd-seen">
      {rows.map((row, index) => (
        <Column key={row.id} t={t} row={row} index={index} heightOf={heightOf} onPick={onPick} />
      ))}
    </div>
  );
}
