/**
 * Motifs et illustrations architecturales marocaines inspirées de la maquette :
 * Koutoubia, médina, palmiers, arcs traditionnels et rosaces zellige.
 */

export function ZelligeCorner({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 160 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`zellige-corner ${className}`.trim()}
      aria-hidden="true"
      focusable="false"
    >
      <g stroke="currentColor" strokeWidth="1.2">
        <path d="M80 12l16 32 35 5-25 25 6 35-32-16-32 16 6-35-25-25 35-5 16-32Z" />
        <path d="M80 28l11 22 24 3-17 17 4 24-22-11-22 11 4-24-17-17 24-3 11-22Z" />
        <path d="M80 46l7 14 15 2-11 11 3 15-14-7-14 7 3-15-11-11 15-2 7-14Z" />
        <circle cx="80" cy="70" r="5" />
        <path d="M0 0l26 26M160 0l-26 26M0 160l26-26M160 160l-26-26" strokeOpacity="0.45" />
      </g>
    </svg>
  );
}

/**
 * Silhouette médina + Koutoubia + palmiers pour arrière-plans (Login, Footer).
 */
export function MedinaSkyline({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1200 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="xMidYMax slice"
      className={`medina-skyline ${className}`.trim()}
      aria-hidden="true"
      focusable="false"
    >
      {/* Palmiers à gauche */}
      <g fill="currentColor" opacity="0.88">
        <path d="M74 176c2-34 8-58 14-76-7-5-18-6-28-2 9-7 19-9 26-7-6-8-16-14-27-14 10-4 21-2 29 5-1-10-6-19-13-25 9 4 17 12 20 22 6-8 16-13 26-14-8 6-15 13-18 22 9-3 19-1 27 5-10-1-19 2-26 7 10 1 19 6 24 14-9-4-18-5-26-2-5 19-10 43-12 75H74Z" />
        <path d="M1110 176c-2-30-6-51-11-67 6-4 15-5 24-2-7-6-16-8-22-6 5-7 14-12 23-12-8-3-18-2-25 4 1-8 5-16 11-21-8 3-14 10-17 19-5-7-13-11-22-12 7 5 13 11 15 19-7-3-16-1-23 4 8-1 16 2 22 6-8 1-16 5-20 12 8-3 15-4 22-2 4 17 8 38 10 66h13Z" />
      </g>

      {/* Médina, coupoles, arcs et minaret Koutoubia */}
      <path
        d="M0 176V128h46v-16h24v16h34v-22c0-14 12-24 26-24s26 10 26 24v22h40v-18h54v18h30V96h36v32h28v-20c12-16 32-16 44 0v20h34V70h10V52h18V36h8v16h18v18h10v58h36v-16h44v16h32v-24c0-12 10-22 22-22s22 10 22 22v24h46v-18h36v18h44V86h28v42h30v-22c14-16 34-16 48 0v22h42v-14h48v14h44v-20h36v20h48v48H0Z"
        fill="currentColor"
      />
      {/* Koutoubia détaillée (gauche-centre, x=416) */}
      <rect x="424" y="54" width="28" height="74" fill="currentColor" />
      <rect x="430" y="34" width="16" height="20" fill="currentColor" />
      <circle cx="438" cy="24" r="3.5" fill="currentColor" />
      <circle cx="438" cy="17" r="2.2" fill="currentColor" />
      <rect x="438" y="10" width="1.6" height="24" fill="currentColor" />
    </svg>
  );
}

/**
 * Illustration héroïque inspirée de l'écran d'accueil de la maquette :
 * arche marocaine ouvrant sur la Koutoubia, la médina et les palmiers au soleil couchant.
 */
export function MedinaArchBanner({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 640 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`medina-arch-banner ${className}`.trim()}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="hq-sky" x1="320" y1="0" x2="320" y2="240" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6D9DC5" />
          <stop offset="48%" stopColor="#D8B384" />
          <stop offset="100%" stopColor="#E6B980" />
        </linearGradient>
        <clipPath id="hq-arch-clip">
          <path d="M120 240V128C120 62 212 18 320 18s200 44 200 110v112H120Z" />
        </clipPath>
      </defs>

      {/* Fond extérieur beige-vert subtil avec arcs latéraux */}
      <rect width="640" height="240" rx="22" fill="#EFE4D1" />
      <path d="M0 240V150c0-42 36-74 78-74 16 0 30 5 42 13v151H0Z" fill="#DFCFBA" />
      <path d="M640 240V150c0-42-36-74-78-74-16 0-30 5-42 13v151h120Z" fill="#DFCFBA" />

      {/* Scène à l'intérieur de l'arche marocaine */}
      <g clipPath="url(#hq-arch-clip)">
        <rect x="115" y="14" width="410" height="230" fill="url(#hq-sky)" />
        {/* Soleil doux derrière la Koutoubia */}
        <circle cx="320" cy="112" r="56" fill="#FCE5B8" opacity="0.55" />

        {/* Bâtiments lointains de la médina */}
        <path
          d="M115 240v-68h48v-14h34v14h42v-22h36v22h88v-18h44v18h48v-16h66v84H115Z"
          fill="#BA8B67"
          opacity="0.72"
        />

        {/* Koutoubia au centre */}
        <rect x="294" y="84" width="38" height="120" fill="#B5754C" />
        <rect x="294" y="84" width="38" height="14" fill="#9A5C38" />
        <rect x="303" y="60" width="20" height="24" fill="#B5754C" />
        <path d="M303 60c0-8 10-14 10-14s10 6 10 14H303Z" fill="#C6A15B" />
        <line x1="313" y1="32" x2="313" y2="48" stroke="#9A5C38" strokeWidth="2.4" />
        <circle cx="313" cy="37" r="2.6" fill="#C6A15B" />
        <circle cx="313" cy="43" r="3.4" fill="#C6A15B" />
        {/* Fenêtres géminées du minaret */}
        <rect x="304" y="108" width="6" height="13" rx="3" fill="#5A331C" opacity="0.55" />
        <rect x="316" y="108" width="6" height="13" rx="3" fill="#5A331C" opacity="0.55" />
        <rect x="304" y="132" width="6" height="13" rx="3" fill="#5A331C" opacity="0.45" />
        <rect x="316" y="132" width="6" height="13" rx="3" fill="#5A331C" opacity="0.45" />

        {/* Médina premier plan */}
        <path
          d="M115 240v-50h58v-20h44v20h48v-26c14-14 34-14 48 0v26h56v-18h50v18h46v-24h60v74H115Z"
          fill="#8E5B3E"
        />

        {/* Palmiers encadrant la Koutoubia */}
        <g fill="#1F513B">
          <path d="M168 240c2-36 9-62 16-82-8-6-20-7-31-2 10-8 22-10 30-8-7-9-18-16-30-16 11-5 24-2 33 6-1-11-7-22-15-28 10 4 19 13 23 24 7-9 18-15 29-16-9 7-17 15-20 25 10-3 22-1 30 6-11-1-22 2-30 8 11 1 22 7 27 16-10-5-20-6-29-2-6 21-12 48-14 82h-11Z" />
          <path d="M462 240c-2-34-8-58-15-76 7-5 18-6 28-2-9-7-20-9-27-7 6-8 16-14 27-14-10-4-21-2-29 5 1-10 6-19 13-25-9 4-17 12-20 22-6-8-16-13-26-14 8 6 15 13 18 22-9-3-19-1-27 5 10-1 19 2 26 7-10 1-19 6-24 14 9-4 18-5 26-2 5 19 10 43 12 75h12Z" />
        </g>

        {/* Bordure verte basse de l'arche */}
        <rect x="115" y="218" width="410" height="24" fill="#064E3B" opacity="0.92" />
      </g>

      {/* Cadre doré & vert de l'arche */}
      <path
        d="M120 240V128C120 62 212 18 320 18s200 44 200 110v112"
        stroke="#C6A15B"
        strokeWidth="5"
        fill="none"
      />
      <path
        d="M113 240V126C113 56 208 10 320 10s207 46 207 116v114"
        stroke="#087A52"
        strokeWidth="3"
        strokeOpacity="0.45"
        fill="none"
      />
    </svg>
  );
}
