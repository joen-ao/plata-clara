/** El panel oculto solo existe con este valor exacto; cualquier otro deja el gesto sin efecto. */
export const isDemoMode = (mode: string | undefined): boolean => mode === 'seed';
export const openIfDemo = (demo: boolean, open: () => void): (() => void) | undefined => (demo ? open : undefined);
