import { memo } from 'react';
export const LondonSkyline = memo(function LondonSkyline() {
  return (
    <svg
      className="sky"
      viewBox="0 0 1440 620"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <defs>
        <g id="auth-tower" fill="var(--auth-soft)">
          <path d="M0 410v-185l6 -10v-27l12 21h33l12 -21v27l6 10v185z" />
          <path d="M13 409V260q21 -37 43 0v149M0 226h69M0 239h69M18 209v-22l16 -49 17 49v22M34 138v-21M18 187h33M25 185l9 -38 10 38M12 282H0M57 282h12M6 248v26m57 -26v26" />
        </g>
        <path
          id="auth-cloud"
          d="M0 0h103c-1 -9 -8 -12 -19 -10 -6 -23 -43 -27 -50 -4 -17 -5 -23 1 -24 9z"
        />
      </defs>
      <g opacity=".48">
        <g className="day" stroke="none">
          <circle cx="1135" cy="155" r="66" fill="#ffda9f" opacity=".26" />
          <circle cx="1135" cy="155" r="46" fill="#ffcf87" opacity=".83" />
        </g>
        <g className="night" fill="#ffe8b6" stroke="none">
          <path d="M1065 92l3 10 10 3 -10 3 -3 10 -3 -10 -10 -3 10 -3z M1196 206l2 7 7 2 -7 2 -2 7 -2 -7 -7 -2 7 -2z M315 174l3 9 9 3 -9 3 -3 9 -3 -9 -9 -3 9 -3z" />
          <circle cx="1178" cy="72" r="3" />
          <circle cx="1085" cy="243" r="3" />
          <circle cx="227" cy="70" r="3" />
          <path style={{ animation: 'none' }} d="M1140 110a44 44 0 1 0 38 68 48 48 0 0 1 -38 -68" />
        </g>
        <path className="trail" d="M-15 328Q107 354 192 209T387 89" strokeDasharray="6 8" />
        <g className="plane" fill="var(--auth-tint)">
          <path d="M366 77l67 -11 -42 47 -4 -22zM387 91l46 -25 -33 31 -9 16M400 97l-13 -6" />
        </g>
        <g opacity=".65">
          <use className="cloud" href="#auth-cloud" x="29" y="119" />
          <use className="cloud" href="#auth-cloud" x="330" y="272" />
          <use className="cloud" href="#auth-cloud" x="1040" y="189" />
          <use className="cloud" href="#auth-cloud" x="1300" y="67" />
        </g>
        <g transform="translate(-56 67)">
          <path d="M0 270Q120 265 182 374Q257 286 300 270Q422 378 560 383M0 295Q110 291 182 386Q262 311 300 295Q422 390 560 393M0 398H565v14H0M0 425H565" />
          <path d="M0 373H560v9H0M35 275v98m18 -95v95m18 -89v89m18 -81v81m18 -69v69m18 -54v54m18 -35v35M210 343v30m18 -47v47m18 -62v62m18 -75v75m92 -61v61m19 -49v49m19 -40v40m19 -33v33m19 -24v24m19 -18v18m19 -12v12" />
          <g className="bus">
            <g transform="translate(0 360)" fill="#767fe9" stroke="#535dd1">
              <rect width="64" height="33" rx="6" />
              <path fill="var(--paper)" d="M5 5h54v9H5zM5 18h36v9H5zM46 18h13v14H46z" />
              <path d="M16 5v9m11 -9v9m11 -9v9m11 -9v9M16 18v9m11 -9v9" />
              <circle cx="12" cy="33" r="5" />
              <circle cx="49" cy="33" r="5" />
            </g>
          </g>
          <use href="#auth-tower" x="60" />
          <use href="#auth-tower" x="268" />
          <path d="M44 406h98v43H44zM252 406h98v43h-98zM60 429h82m110 0h98M128 222h140v13H128zM128 235l14 -13 14 13 14 -13 14 13 14 -13 14 13 14 -13 14 13 14 -13 14 13" />
        </g>
        <g transform="translate(1250 45)">
          <path d="M-150 480V367l15 -10v-56l10 21 10 -21v56h92v-73h11V185L0 167l23 -77 23 77 12 18v99h11v196zM23 90V42M18 81h10M0 167h46M-12 185h70m-70 10h70m-70 77h70M-12 284h70m-80 14h90m-90 142h90M-135 357l40 -44 44 44M-150 370H-23M0 304v129m11 -129v129m12 -129v129m12 -129v129m12 -129v129M5 163l18 -68 18 68" />
          <circle cx="23" cy="233" r="28" />
          <circle cx="23" cy="233" r="24" />
          <path d="M11 227l12 6 7 -16M69 335h97v145M80 335v-22h76v22M80 368h86M86 380v35m18 -35v35m18 -35v35m18 -35v35M-127 389v42m18 -42v42m18 -42v42m18 -42v42m18 -42v42" />
        </g>
        <path d="M0 521h428M1047 525h393" />
        <g className="waves">
          <path d="M29 543h211m32 0h100m-312 24h122m40 15h185M1139 542h191m-81 23h167m-293 15h112M-25 599h151M1364 599h92" />
        </g>
        <g className="boat">
          <g transform="translate(0 558)" fill="var(--auth-soft)">
            <path d="M13 0l15 -19h49l8 19z" />
            <path fill="var(--auth-tint)" d="M0 0h97L86 14H14z" />
            <path d="M35 -18v-10h24v10M47 -28v-9M28 -10h7m7 0h7m7 0h7m7 0h5M100 12h20m-12 -6h28" />
          </g>
        </g>
        <path d="M989 322q15 -7 24 6 3 -15 22 -16m20 -29q10 -3 17 6 4 -11 14 -11" />
      </g>
    </svg>
  );
});
