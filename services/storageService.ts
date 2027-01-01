import { HistoryItem, PromptOptions, StockMetadata } from '../types';

const STORAGE_KEY = 'bible_stock_history';

export const getHistory = (): HistoryItem[] => {
  try {
    const json = localStorage.getItem(STORAGE_KEY);
    if (!json) return [];
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('Failed to load history', e);
    return [];
  }
};

export const saveHistoryItem = (
  verse: string,
  metadata: StockMetadata,
  options?: PromptOptions
): HistoryItem[] => {
  const newItem: HistoryItem = {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    verse,
    options,
    metadata,
  };

  const currentHistory = getHistory();
  const newHistory = [newItem, ...currentHistory].slice(0, 50);

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newHistory));
  } catch (e) {
    console.error('Failed to save history', e);
    if (newHistory.length > 1) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newHistory.slice(0, 10)));
      } catch {
        // Ignore storage quota overflow silently
      }
    }
  }
  return newHistory;
};

export const deleteHistoryItem = (id: string): HistoryItem[] => {
  const currentHistory = getHistory();
  const newHistory = currentHistory.filter((item) => item.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newHistory));
  } catch {
    // Ignore storage errors
  }
  return newHistory;
};

export const clearHistory = (): HistoryItem[] => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return [];
};
