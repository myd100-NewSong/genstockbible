import React from 'react';

interface LoadingSpinnerProps {
  message?: string;
  compact?: boolean;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ message, compact = false }) => (
  <div className={`flex flex-col items-center justify-center ${compact ? 'py-6' : 'py-12'}`}>
    <div
      className={`animate-spin rounded-full border-2 border-[#E5E5E0] border-t-[#1D4ED8] ${
        compact ? 'h-6 w-6 mb-2.5' : 'h-9 w-9 mb-4'
      }`}
      role="status"
      aria-label="처리 중"
    />
    {message && (
      <p className={`${compact ? 'text-xs' : 'text-sm'} text-[#52525B] font-medium`}>
        {message}
      </p>
    )}
  </div>
);
