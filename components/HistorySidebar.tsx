import React from 'react';
import { HistoryItem } from '../types';

interface HistorySidebarProps {
  history: HistoryItem[];
  isOpen: boolean;
  onClose: () => void;
  onSelect: (item: HistoryItem) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export const HistorySidebar: React.FC<HistorySidebarProps> = ({
  history,
  isOpen,
  onClose,
  onSelect,
  onDelete,
  onClearAll,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-black/30" onClick={onClose}>
      <aside
        className="w-80 max-w-full h-full bg-white p-4 flex flex-col gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">생성 기록</h2>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            {history.length > 0 && (
              <button type="button" onClick={onClearAll}>전체 삭제</button>
            )}
            <button type="button" onClick={onClose}>닫기</button>
          </div>
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">아직 저장된 기록이 없습니다.</p>
        ) : (
          <ul className="flex flex-col gap-1.5 overflow-y-auto">
            {history.map((item) => (
              <li key={item.id} className="flex items-start gap-2 rounded-lg border border-slate-200 px-3 py-2">
                <button type="button" onClick={() => onSelect(item)} className="min-w-0 flex-1 text-left">
                  <div className="truncate text-xs font-medium">{item.metadata.title}</div>
                  <div className="truncate text-[11px] text-slate-500">{item.verse}</div>
                  <div className="text-[10px] text-slate-400">{new Date(item.timestamp).toLocaleString('ko-KR')}</div>
                </button>
                <button type="button" onClick={() => onDelete(item.id)} className="text-[11px] text-slate-400">삭제</button>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
};

export default HistorySidebar;
