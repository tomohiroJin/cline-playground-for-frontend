import React from 'react';

const PATHS = {
  key: 'M8 3a5 5 0 1 0 4.6 7H15v2.5h2.5V10H21V7.5h-8.4A5 5 0 0 0 8 3Zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z',
  heart: 'M12 20.5S3.5 15.4 3.5 9.3A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 2.5c0 6.1-8.5 11.2-8.5 11.2Z',
  stamina: 'M14.5 3.2a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8ZM8 8l4.6-1.4 2.6 3.5 3.3.9-.5 1.9-4-1-1-1.3-1.2 3.3 2.9 2.3.6 4.8-2 .3-.6-4.2-3.4-2.4-1.4 3.4-4.4 1.4-.6-1.9 3.4-1.2L8.6 9.8l-1.9.7-.9 2.3L4 12l1.3-3.3Z',
  stone: 'M4 15.5 6.2 9l5-3 5.8 1.8L20.5 14l-3 4.2H7Z',
  bolt: 'M13.5 2.5 5 13.5h5.4L9.5 21.5 19 10h-5.8Z',
  eye: 'M12 5.5c5 0 8.4 4.1 9.5 6.5-1.1 2.4-4.5 6.5-9.5 6.5S3.6 14.4 2.5 12C3.6 9.6 7 5.5 12 5.5Zm0 2.8a3.7 3.7 0 1 0 0 7.4 3.7 3.7 0 0 0 0-7.4Z',
  hidden: 'm3.6 2.6 17.8 17.8-1.4 1.4-3.6-3.6a10 10 0 0 1-4.4 1c-5 0-8.4-4.2-9.5-6.6.6-1.300 1.800-3 3.500-4.400L2.200 4ZM12 6c5 0 8.400 4.200 9.500 6.600-.4.900-1.200 2.100-2.300 3.200L9.200 6.400A9 9 0 0 1 12 6Z',
  danger: 'M12 3 22 20.500H2ZM11 9.500v5h2v-5Zm0 6.300v2h2v-2Z',
} as const;

/** HUD の小さな絵。文字の絵より暗い画面になじませる */
export const HudIcon: React.FC<{ name: keyof typeof PATHS; color: string; size?: number; label?: string }> = ({
  name, color, size = 20, label,
}) => (
  <svg
    width={size} height={size} viewBox="0 0 24 24" fill={color} fillRule="evenodd"
    style={{ flexShrink: 0, display: 'block' }}
    {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
  >
    <path d={PATHS[name]} />
  </svg>
);
