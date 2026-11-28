import React from 'react';

// One icon set, one stroke width.
const PATHS = {
  home: 'M3 11.5 12 4l9 7.5M5 10v10h5v-6h4v6h5V10',
  project: 'M9 12h6m-6 4h4m4 5H7a2 2 0 01-2-2V5a2 2 0 012-2h6l6 6v10a2 2 0 01-2 2zM13 3v6h6',
  calendar: 'M8 3v4m8-4v4M4 10h16M6 5h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2z',
  board: 'M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v11h-4z',
  upload: 'M12 16V4m0 0L7 9m5-5 5 5M4 16v3a2 2 0 002 2h12a2 2 0 002-2v-3',
  download: 'M12 4v12m0 0-5-5m5 5 5-5M4 20h16',
  chat: 'M21 12c0 4.4-4 8-9 8-1.5 0-3-.3-4.2-.9L3 20l1.4-3.7C3.5 15 3 13.6 3 12c0-4.4 4-8 9-8s9 3.6 9 8z',
  megaphone: 'M11 6v13a1.8 1.8 0 01-3.4.6L5.4 13.7M18 13a3 3 0 100-6M5.4 13.7A4 4 0 017 6h2c4 0 7.5-1.2 9-3v14c-1.500-1.800-5-3-9-3H7a4 4 0 01-1.600-.3z',
  book: 'M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3V4zm0 13a3 3 0 013-3h11M9 8h6',
  award: 'M12 15a6 6 0 100-12 6 6 0 000 12zm-3.500-1.100L7 21l5-2.500 5 2.500-1.500-7.100',
  users: 'M16 20v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 10a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM22 20v-2a4 4 0 00-3-3.800M16 3.200a3.500 3.500 0 010 6.600',
  user: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM5 21a7 7 0 0114 0',
  shield: 'M9 12l2 2 4-4m5.600-4A12 12 0 0112 3a12 12 0 01-8.600 3A12 12 0 003 9c0 5.600 3.800 10.300 9 11.600 5.200-1.300 9-6 9-11.600 0-1-.1-2-.4-3z',
  clipboard: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 012-2h2a2 2 0 012 2v1H9V5zm0 8 2 2 4-4',
  shuffle: 'M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5',
  flag: 'M5 21V4m0 0h12l-2 4 2 4H5',
  list: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
  bell: 'M18 9a6 6 0 10-12 0c0 7-3 8-3 8h18s-3-1-3-8M13.700 21a2 2 0 01-3.400 0',
  search: 'M21 21l-4.300-4.300M11 18a7 7 0 100-14 7 7 0 000 14z',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 18 18 6M6 6l12 12',
  check: 'M5 13l4 4L19 7',
  plus: 'M12 5v14m-7-7h14',
  alert: 'M12 9v4m0 4h.01M10.300 3.900 1.800 18a2 2 0 001.700 3h17a2 2 0 001.700-3L13.700 3.900a2 2 0 00-3.400 0z',
  info: 'M12 16v-4m0-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  clock: 'M12 7v5l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
  trash: 'M19 7l-.9 12.100A2 2 0 0116.100 21H7.900a2 2 0 01-2-1.900L5 7m5 4v6m4-6v6M9 7V4h6v3M4 7h16',
  edit: 'M16.500 3.500a2.100 2.100 0 013 3L8 18l-4 1 1-4L16.500 3.500z',
  logout: 'M15 17l5-5-5-5M20 12H9M11 21H6a2 2 0 01-2-2V5a2 2 0 012-2h5',
  key: 'M15 7a4 4 0 11-3.500 6L9 15.500H7v2H5v2H3v-3l6.200-6.200A4 4 0 0115 7zm1 3h.01',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  flame: 'M12 3c1 4 6 5.500 6 10.500a6 6 0 11-12 0c0-2.500 1.500-4 2.500-5 .2 2 1 3 2 3.500C10 9 10.500 6 12 3z',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  chevron: 'M9 5l7 7-7 7',
  grip: 'M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01',
  chart: 'M4 20V10m5 10V4m6 16v-7m5 7V8',
};

export default function Icon({ name, className = 'h-4 w-4' }) {
  return (
    <svg className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth={name === 'grip' ? 3 : 1.9} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name] || PATHS.info} />
    </svg>
  );
}
