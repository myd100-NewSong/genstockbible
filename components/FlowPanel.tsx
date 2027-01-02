import React from 'react';

const FLOW_URL = 'https://labs.google/fx/tools/flow';

export const FlowPanel: React.FC = () => {
  return (
    <div className="bg-white border border-[#E5E5E0] rounded-2xl p-5">
      <a
        href={FLOW_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
      >
        Flow 열기 ↗
      </a>
    </div>
  );
};
