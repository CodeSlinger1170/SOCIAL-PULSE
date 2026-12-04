/** localStorage key for an explicit light or dark choice. Absent means follow the operating system. */
export const THEME_KEY = "social-pulse-theme";

/**
 * Runs before the first paint (see layout.tsx). Applies the saved choice, or the OS setting
 * when nothing is saved, by toggling the "dark" class on <html>.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");var dark=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",dark);}catch(e){}})();`;
