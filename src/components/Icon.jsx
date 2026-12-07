const shapes = {
  brand: <><path d="m3 11 9-8 9 8M6 10v10h12V10"/><path d="M10 20v-6h4v6"/></>,
  heart: <path d="M20.8 9c0 4.3-8.8 9.2-8.8 9.2S3.2 13.3 3.2 9a4.5 4.5 0 0 1 8.8-1.3A4.5 4.5 0 0 1 20.8 9Z"/>,
  pin: <><path d="M19 10c0 5-7 10-7 10s-7-5-7-10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  compare: <><rect x="3.5" y="5" width="6" height="14" rx="1"/><rect x="14.5" y="5" width="6" height="14" rx="1"/></>,
  bed: <><path d="M3 18V9m18 9V9M3 15h18M5 12V6h14v6M5 12h14a2 2 0 0 1 2 2v1M3 15v-1a2 2 0 0 1 2-2m7 0V9"/></>,
  bath: <><path d="M3 12h18v2a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Zm3 0V6a2 2 0 0 1 4 0v1M7 18l-1 2m11-2 1 2"/></>,
  size: <><rect x="4" y="4" width="16" height="16" rx="2"/><path d="m8 16 8-8m-4 0h4v4"/></>,
  key: <><circle cx="8" cy="10" r="4"/><path d="m11 13 7 7m-3-3 2-2m0 4 2-2"/></>,
  eye: <><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/></>,
  eyeOff: <path d="M3 3l18 18m-3.2-5.1A15 15 0 0 0 22 12s-3.6-6-10-6c-.8 0-1.6.1-2.3.3m6.6 10.8c-1.3.6-2.7.9-4.3.9-6.4 0-10-6-10-6a15 15 0 0 1 4.2-4.4"/>,
  chevron: <path d="m6 9 6 6 6-6"/>,
  share: <><path d="M12 15V3m-4 4 4-4 4 4M6 11H4v9h16v-9h-2"/></>
};

export default function Icon({ name, className }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {shapes[name]}
    </svg>
  );
}
