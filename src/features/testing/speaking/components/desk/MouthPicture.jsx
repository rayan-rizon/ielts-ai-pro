import React from 'react';

const Lips = ({ children }) => (
  <>
    <path
      d="M22 64C40 34 64 24 78 32q10 6 20 0c14-8 38 2 56 32-14 32-38 46-66 46S36 96 22 64z"
      fill="#d9707a"
    />
    {children}
  </>
);
const Hole = ({ bottom }) => (
  <path
    d={`M36 65C54 50 70 48 88 48s34 2 52 17C126 84 110 ${bottom} 88 ${bottom}S50 84 36 65z`}
    fill="#4a1722"
  />
);
const Teeth = ({ height, side, middle }) => (
  <>
    <path d={`M50 56C62 49 74 48 88 48s26 1 38 8v${height}q-38 9-76 0z`} fill="#fff" />
    <path
      d={`M69 50v${side}M88 48v${middle}M107 50v${side}`}
      stroke="#d5d3e2"
      strokeWidth="1.5"
      fill="none"
    />
  </>
);

const Tongue = () => (
  <Lips>
    <Hole bottom={94} />
    <path d="M58 84q30-7 60 0-12 10-30 10T58 84z" fill="#fff" />
    <Teeth height={9} side={17} middle={20} />
    <path d="M66 70q22-7 44 0c4 14-6 25-22 25S62 84 66 70z" fill="#f29aa2" />
    <path d="M88 73v13" stroke="#d9707a" strokeWidth="2.5" strokeLinecap="round" />
  </Lips>
);

const Lip = () => (
  <Lips>
    <Hole bottom={78} />
    <Teeth height={15} side={23} middle={27} />
    <path d="M36 72q52 14 104 0c-10 22-28 34-52 34S46 94 36 72z" fill="#e58891" />
    <path d="M62 90q26 8 52 0" stroke="#f6b9be" strokeWidth="4" strokeLinecap="round" fill="none" />
  </Lips>
);

/** Lips pushed forward into a small ring, as in "wet". */
const Ring = () => (
  <>
    <path
      d="M50 70C50 44 66 32 78 35q10 5 20 0c12-3 28 9 28 35 0 28-18 40-38 40S50 98 50 70z"
      fill="#d9707a"
    />
    <ellipse cx="88" cy="70" rx="15" ry="13" fill="#4a1722" />
    <path
      d="M64 58q6-10 13-12M112 58q-6-10-13-12M68 90q20 12 40 0"
      stroke="#f6b9be"
      strokeWidth="3.5"
      strokeLinecap="round"
      fill="none"
    />
  </>
);

const MOUTHS = { θ: Tongue, ð: Tongue, v: Lip, f: Lip, w: Ring };

/** Only drawn for the sounds a front view really explains; others show the symbol. */
export const hasMouth = (sound) => Boolean(MOUTHS[sound]);

export function MouthPicture({ sound, label }) {
  const Mouth = MOUTHS[sound];
  return (
    <svg className="rd-mouth" viewBox="14 20 148 98" role="img" aria-label={label}>
      <Mouth />
    </svg>
  );
}
