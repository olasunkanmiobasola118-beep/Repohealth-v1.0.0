interface RepoHealthLogoProps {
  inverted?: boolean;
  showWordmark?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: {
    squircle: 'h-7 w-7',
    mark: 'h-6 w-7',
    text: 'text-[16px]',
  },
  md: {
    squircle: 'h-8 w-8',
    mark: 'h-7 w-8',
    text: 'text-[18px]',
  },
  lg: {
    squircle: 'h-10 w-10',
    mark: 'h-9 w-10',
    text: 'text-[21px]',
  },
} as const;

export function RepoHealthLogo({
  inverted = false,
  showWordmark = true,
  size = 'md',
}: RepoHealthLogoProps) {
  const styles = SIZE_CLASSES[size];
  const base = import.meta.env.BASE_URL;
  const iconSrc = inverted
    ? `${base}assets/aistudio/Code_Generated_Image__5__96e341fc.png`
    : `${base}assets/aistudio/Code_Generated_Image__4__a1836f1d.png`;

  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
      <img
        src={iconSrc}
        alt=""
        aria-hidden="true"
        className={`${inverted ? styles.squircle : styles.mark} shrink-0 object-contain select-none`}
      />
      {showWordmark ? (
        <span
          className={`font-display font-semibold ${styles.text} tracking-tight inline-flex items-baseline gap-0.5`}
        >
          <span className={inverted ? 'text-[#F5F5FA]' : 'text-[#0B1320]'}>Repo</span>
          <span className={inverted ? 'text-[#34A876]' : 'text-[#164E3B]'}>Health</span>
        </span>
      ) : null}
    </span>
  );
}
