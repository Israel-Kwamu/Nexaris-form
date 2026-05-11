import React from 'react';

interface SkeletonProps {
  className?: string;
  theme?: 'dark' | 'light';
}

export const Skeleton: React.FC<SkeletonProps> = ({ className, theme = 'dark' }) => {
  return (
    <div className={`animate-pulse rounded-sm ${theme === 'dark' ? 'bg-[#111]' : 'bg-[#eee]'} ${className}`} />
  );
};
