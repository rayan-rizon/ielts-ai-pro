import React from 'react';
import { cn } from '@/lib/cn';
import { useSeen } from '../deskHooks';

export const ENGLISH = { lang: 'en', dir: 'ltr' };

/** Two or three choices where one is on; the thumb slides to the chosen one. */
export function Switch({ label, options, value, onChange }) {
  const chosen = options.findIndex((option) => option.value === value);
  return (
    <div className="rd-seg" role="group" aria-label={label} style={{ '--n': options.length }}>
      {chosen >= 0 && <i className="rd-thumb" style={{ '--at': chosen }} aria-hidden="true" />}
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  );
}

/** A section whose charts draw the first time it is on screen. */
export function Seen({ as: Tag = 'section', early, className, children, ...rest }) {
  const [ref, seen] = useSeen(early);
  return (
    <Tag ref={ref} className={cn(className, seen)} {...rest}>
      {children}
    </Tag>
  );
}

export function SectionHead({ title, sub, id }) {
  return (
    <div>
      <h2 className="rd-h2" id={id}>
        {title}
      </h2>
      {sub && <p className="rd-lead">{sub}</p>}
    </div>
  );
}

const LONGEST_ON_ONE_LINE = 30;

/**
 * One correction as a teacher writes it: the wrong words crossed out with the
 * right ones above. Long ones stay in the line of text so they can wrap.
 */
export function PenMark({ wrong, right, order = 0 }) {
  const short = Math.max(wrong.length, right.length) <= LONGEST_ON_ONE_LINE;
  if (!short)
    return (
      <span className="rd-mkl">
        <s>{wrong}</s> <em>{right}</em>
      </span>
    );
  return (
    <span className="rd-mk" style={{ '--i': Math.min(order, 6) }}>
      <em>{right}</em>
      <s>{wrong}</s>
    </span>
  );
}

/** A plain "was, now, why" list, for readers who want the reason. */
export function FixList({ t, fixes }) {
  return (
    <ul className="rd-fxs">
      {fixes.map((fix, index) => (
        <li key={index}>
          <s {...ENGLISH}>{fix.wrong}</s>
          <span className="rd-arrow" aria-label={t('becomes')} role="img">
            {t.rtl ? '←' : '→'}
          </span>
          <b {...ENGLISH}>{fix.right}</b>
          {fix.why && <p dir="auto">{fix.why}</p>}
        </li>
      ))}
    </ul>
  );
}

export function Skeleton({ widths = [100, 92, 97, 70] }) {
  return (
    <div aria-hidden="true">
      {widths.map((width, index) => (
        <span key={index} className="rd-sk rd-pulse" style={{ width: `${width}%` }} />
      ))}
    </div>
  );
}

const share = (value) => `${Math.min(100, Math.max(0, value))}%`;

/** A track with an optional good zone, and either a fill or a pin on it. */
export function Track({ fill, pin, zone, short }) {
  return (
    <span className="rd-tr" aria-hidden="true">
      {zone && (
        <i
          className="rd-zone"
          style={{ insetInlineStart: share(zone[0]), width: share(zone[1] - zone[0]) }}
        />
      )}
      {fill !== undefined && (
        <i className={cn('rd-grow', short && 'rd-shortf')} style={{ width: share(fill) }} />
      )}
      {pin !== undefined && <i className="rd-pin" style={{ insetInlineStart: share(pin) }} />}
    </span>
  );
}

export function Fact({ label, value, unit, children }) {
  return (
    <div>
      <h3>{label}</h3>
      <strong className="rd-num">
        {value}
        {unit && <small>{unit}</small>}
      </strong>
      {children}
    </div>
  );
}
