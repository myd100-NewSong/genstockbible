import React from 'react';

const FLOW_URL = 'https://labs.google/fx/tools/flow';

export const FlowPanel: React.FC = () => {
  return (
    <a
      href={FLOW_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
    >
      Flow 열기 ↗
    </a>
  );
};
