import React from 'react';

export interface HistoryItem {
  id: string;
  title: string;
  subtitle?: string;
  createdAt?: string;
}

interface HistorySidebarProps {
  items?: HistoryItem[];
  selectedId?: string | null;
  onSelect?: (item: HistoryItem) => void;
  onDelete?: (id: string) => void;
  onClear?: () => void;
  isOpen?: boolean;
  onClose?: () => void;
}

export const HistorySidebar: React.FC<HistorySidebarProps> = ({
  items = [],
  selectedId = null,
  onSelect,
  onDelete,
  onClear,
  isOpen = true,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <aside className="w-72 shrink-0 border-r border-slate-200 bg-white p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-800">생성 기록</h2>
        <div className="flex items-center gap-2">
          {onClear && items.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="text-xs text-slate-500 hover:text-red-600"
            >
              전체 삭제
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-xs text-slate-500 hover:text-slate-800"
              aria-label="사이드바 닫기"
            >
              닫기
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-400 py-6 text-center">
          아직 저장된 기록이 없습니다.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5 overflow-y-auto">
          {items.map((item) => {
            const active = item.id === selectedId;
            return (
              <li
                key={item.id}
                className={`group flex items-start justify-between gap-2 rounded-lg border px-3 py-2 text-left transition ${
                  active
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelect?.(item)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate text-xs font-medium text-slate-800">
                    {item.title}
                  </div>
                  {item.subtitle && (
                    <div className="truncate text-[11px] text-slate-500">
                      {item.subtitle}
                    </div>
                  )}
                  {item.createdAt && (
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      {item.createdAt}
                    </div>
                  )}
                </button>

                {onDelete && (
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    className="text-[11px] text-slate-400 hover:text-red-600"
                    aria-label="기록 삭제"
                  >
                    삭제
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
};

export default HistorySidebar;
