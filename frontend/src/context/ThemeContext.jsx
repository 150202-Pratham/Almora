import { createContext, useCallback, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'almora:theme';

export const ThemeContext = createContext(null);

const getSystemTheme = () => {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const readStoredMode = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
  } catch (error) {
    return 'system';
  }
};

/**
 * Theme source of truth: "light" | "dark" | "system", persisted in
 * localStorage. The inline script in index.html applies the same value before
 * first paint, so there is no flash of the wrong theme.
 */
export const ThemeProvider = ({ children }) => {
  const [mode, setMode] = useState(readStoredMode);
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);

  const resolvedTheme = mode === 'system' ? systemTheme : mode;
  const isDark = resolvedTheme === 'dark';

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event) => setSystemTheme(event.matches ? 'dark' : 'light');

    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.style.colorScheme = isDark ? 'dark' : 'light';

    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch (error) {
      /* storage can be unavailable in private mode - theme still applies */
    }
  }, [isDark, mode]);

  const setTheme = useCallback((next) => {
    setMode(next === 'light' || next === 'dark' ? next : 'system');
  }, []);

  const toggleTheme = useCallback(() => {
    setMode((current) => {
      const currentlyDark = current === 'system' ? getSystemTheme() === 'dark' : current === 'dark';
      return currentlyDark ? 'light' : 'dark';
    });
  }, []);

  const value = useMemo(
    () => ({ mode, setTheme, toggleTheme, isDark, resolvedTheme }),
    [mode, setTheme, toggleTheme, isDark, resolvedTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export default ThemeProvider;
