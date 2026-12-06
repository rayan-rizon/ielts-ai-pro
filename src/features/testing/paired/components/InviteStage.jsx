import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { PANEL } from '@/features/dashboard/components/primitives.jsx';
import { ReiconCheck, ReiconCopy, ReiconShare } from '@/components/ui/reicon';
import { cn } from '@/lib/cn';
import { invitationPath } from '../pairedApi';
import MemberAvatar from './MemberAvatar';
import { SWAP, rise, testLabel } from './pairedTheme';

const SHARE_CLASS =
  'inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-[#e4e2f0] bg-white px-3 text-[13px] font-semibold text-slate-700 transition-[background-color,border-color,transform] duration-150 hover:border-[#cdd1f7] hover:bg-[#f3f4fe] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] sm:flex-none dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200 dark:hover:bg-white/[0.07]';

function expiryLabel(expiresAt, now) {
  const ms = Date.parse(expiresAt) - now;
  if (!Number.isFinite(ms)) return '';
  const left = Math.max(0, ms);
  const hours = Math.floor(left / 3600000);
  const minutes = Math.floor((left % 3600000) / 60000);
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}

function useClipboard(text) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    setCopyError('');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError('Copy is blocked here. Select the link and copy it.');
    }
  };
  return { copied, copyError, copy };
}

function useMinuteClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function Seats({ mine }) {
  return (
    <div className="mt-6 flex items-center justify-center">
      <MemberAvatar member={mine} isMine size="xl" ring online />
      <span aria-hidden="true" className="paired-wire mx-3 h-0.5 w-10 sm:w-16" />
      <span className="relative grid h-16 w-16 place-items-center rounded-full border-2 border-dashed border-[#cdd1f7] bg-white text-2xl font-bold text-[#5a63df] dark:border-[#8f97ff]/40 dark:bg-[#141319] dark:text-[#afb5ff]">
        <span aria-hidden="true" className="paired-seat-pulse absolute inset-0 rounded-full" />
        <span aria-hidden="true">+</span>
      </span>
    </div>
  );
}

function InviteLink({ url }) {
  const { copied, copyError, copy } = useClipboard(url);
  return (
    <>
      <div className="mt-6 flex flex-col gap-2 rounded-2xl bg-[#f4f3fb] p-1.5 sm:flex-row dark:bg-white/[0.05]">
        <input
          readOnly
          value={url}
          aria-label="Private invitation link"
          onFocus={(event) => event.target.select()}
          className="h-11 min-w-0 flex-1 rounded-xl bg-transparent px-3 text-center text-sm font-semibold text-slate-700 outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] sm:text-left dark:text-slate-200"
        />
        <Button
          type="button"
          onClick={copy}
          disabled={!url}
          className="h-11 gap-2 rounded-xl bg-[#5a63df] px-5 text-sm font-bold text-white transition-[background-color,transform] duration-150 hover:bg-[#4a52c9] active:scale-[0.97] sm:min-w-[150px]"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <m.span
              key={copied ? 'done' : 'copy'}
              {...SWAP}
              className="inline-flex items-center gap-2"
            >
              {copied ? <ReiconCheck className="h-4 w-4" /> : <ReiconCopy className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy link'}
            </m.span>
          </AnimatePresence>
        </Button>
      </div>
      {copyError && (
        <p role="alert" className="mt-2 text-xs font-semibold text-[rgb(var(--signal-fault))]">
          {copyError}
        </p>
      )}
    </>
  );
}

function ShareOptions({ room, url }) {
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const message = `Take ${room.title || `this IELTS ${testLabel(room.test_type)} test`} with me: ${url}`;
  const share = () =>
    navigator.share({ title: 'Test with a friend', text: message, url }).catch(() => {});
  return (
    <div className="mt-3 flex flex-wrap justify-center gap-2">
      <a
        href={`https://wa.me/?text=${encodeURIComponent(message)}`}
        target="_blank"
        rel="noopener noreferrer"
        className={SHARE_CLASS}
      >
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px] bg-[#25d366]" />
        WhatsApp
      </a>
      <a
        href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent('Take this IELTS test with me')}`}
        target="_blank"
        rel="noopener noreferrer"
        className={SHARE_CLASS}
      >
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px] bg-[#229ed9]" />
        Telegram
      </a>
      {canShare && (
        <button type="button" onClick={share} className={SHARE_CLASS}>
          <ReiconShare className="h-3.5 w-3.5" aria-hidden="true" />
          More
        </button>
      )}
    </div>
  );
}

export default function InviteStage({ room, mine, busy, run }) {
  const now = useMinuteClock();
  const path = invitationPath(room);
  const url = path ? `${window.location.origin}${path}` : '';
  const expiry = room.expires_at ? expiryLabel(room.expires_at, now) : '';

  return (
    <m.section {...rise(0)} className={cn(PANEL, 'mx-auto w-full max-w-xl p-5 text-center sm:p-8')}>
      <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px] dark:text-white">
        Invite your friend
      </h2>
      <p className="mt-2 text-[15px] text-slate-600 dark:text-slate-300" role="status">
        The test starts as soon as they join.
      </p>
      <Seats mine={mine} />
      <InviteLink url={url} />
      <ShareOptions room={room} url={url} />
      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
        {expiry && (
          <span>
            Link expires in <span className="font-mono font-semibold tabular-nums">{expiry}</span>
          </span>
        )}
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={() => run('leave')}
          className="h-8 px-2 text-xs font-semibold text-slate-600 dark:text-slate-300"
        >
          Cancel room
        </Button>
      </div>
    </m.section>
  );
}
