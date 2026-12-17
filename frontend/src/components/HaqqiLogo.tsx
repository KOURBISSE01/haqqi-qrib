type Variant = 'emblem' | 'compact' | 'full' | 'inline';

const EMBLEM_SRC = '/assets/embleme-bilingue.webp';

type Props = {
  variant?: Variant;
  inverted?: boolean;
  className?: string;
  size?: number;
};

/**
 * Emblème officiel Haqqi Qrib fidèle à la maquette :
 * arche marocaine verte et dorée, étoile rouge à 5 branches,
 * trois silhouettes humaines solidaires, nom et slogan « الحق ديالك قريب ».
 */
export function HaqqiEmblem({ size = 44, className }: { size?: number; className?: string }) {
  // Source officielle : emblème communautaire bilingue fourni avec la maquette.
  // Le SVG reste un fallback de sécurité pour les très petites tailles où le
  // redimensionnement bitmap pourrait s'avérer insuffisant.
  return (
    <img
      src={EMBLEM_SRC}
      alt=""
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      style={{ display: 'block', width: size, height: size, objectFit: 'contain' }}
      loading="eager"
      decoding="async"
    />
  );
}

export default function HaqqiLogo({ variant = 'compact', inverted = false, className = '', size }: Props) {
  const emblemSize = size ?? (variant === 'full' ? 88 : variant === 'inline' ? 34 : 46);
  const rootClass = `hq-logo hq-logo-${variant} ${inverted ? 'hq-logo-inverted' : ''} ${className}`.trim();

  if (variant === 'emblem') {
    return <HaqqiEmblem size={emblemSize} className={className} />;
  }

  return (
    <div className={rootClass}>
      <HaqqiEmblem size={emblemSize} className="hq-logo-emblem" />
      <div className="hq-logo-text">
        <strong className="hq-logo-name">Haqqi Qrib</strong>
        <span className="hq-logo-slogan" lang="ar" dir="rtl">الحق ديالك قريب</span>
      </div>
    </div>
  );
}
