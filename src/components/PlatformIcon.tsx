import { siBluesky, siFacebook, siInstagram, siPinterest, siReddit, siSubstack, siThreads, siTiktok, siX, siYoutube, type SimpleIcon } from "simple-icons";

const ICONS: Record<string, SimpleIcon> = {
  youtube: siYoutube,
  instagram: siInstagram,
  facebook: siFacebook,
  tiktok: siTiktok,
  reddit: siReddit,
  pinterest: siPinterest,
  bluesky: siBluesky,
  substack: siSubstack,
  x: siX,
  threads: siThreads,
};

/** Brand logo for a platform. Black logos use the text colour so they stay visible in dark mode. */
export function PlatformIcon({ platform, name, className = "h-8 w-8" }: { platform: string; name: string; className?: string }) {
  const icon = ICONS[platform];
  if (!icon) return null;
  const isBlack = icon.hex === "000000";
  return (
    <svg
      role="img"
      aria-label={`${name} logo`}
      viewBox="0 0 24 24"
      className={`shrink-0 ${className} ${isBlack ? "text-slate-900 dark:text-white" : ""}`}
      fill={isBlack ? "currentColor" : `#${icon.hex}`}
    >
      <path d={icon.path} />
    </svg>
  );
}
