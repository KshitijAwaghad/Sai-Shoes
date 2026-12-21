// Geometric letterforms, drawn on a 30-unit cap line with a shared forward slant.
export function Wordmark() {
  const s = "M6 0H33L36 4V9H24V7H12V11H31L36 16V24L30 30H3L0 27V21H12V23H24V19H5L0 14V6Z";
  return (
    <svg viewBox="0 0 301 30" className="wordmark" fill="currentColor" fillRule="evenodd" aria-hidden="true">
      <g transform="translate(13 0) skewX(-23)">
        <path d={s} />
        <path d="M36 30L48 0H69L77 30H64L63 25H51L49 30ZM54 18H62L59 6Z" />
        <path d="M80 0H92V30H80Z" />
        <path transform="translate(102)" d={s} />
        <path d="M141 0H153V11H165V0H177V30H165V19H153V30H141Z" />
        <path d="M186 0H210L216 6V24L210 30H186L180 24V6ZM192 8V22H204V8Z" />
        <path d="M219 0H251V7H231V11H248V18H231V23H251V30H219Z" />
        <path transform="translate(254) scale(.94 1)" d={s} />
      </g>
    </svg>
  );
}

const paths = {
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  zoom: "M16 16l6 6M18.5 10.25a8.25 8.25 0 1 1-16.5 0 8.25 8.25 0 1 1 16.5 0ZM6.5 10h7M10 6.5v7",
  filters: "M2 7h5m4 0h11M2 17h11m4 0h5M7 5h4v4H7zM13 15h4v4h-4z",
  arrow: "M5 19 19 5M5 5h14v14",
  heart: "M12 21C9.4 18.5 2 13.4 2 7.8a5.3 5.3 0 0 1 10-2.1 5.3 5.3 0 0 1 10 2.1C22 13.4 14.6 18.5 12 21Z",
  search: "M16 16l6 6M18.5 10.25a8.25 8.25 0 1 1-16.5 0 8.25 8.25 0 0 1 16.5 0Z",
  menu: "M2 6h20M2 12h20M2 18h20",
  close: "M4 4l16 16M4 20 20 4",
  bag: "M4 7h16l1 14H3L4 7ZM8 9V6a4 4 0 1 1 8 0v3",
  account: "M16.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM3.5 21c0-8.8 17-8.8 17 0",
};

export function Icon({ name, filled = false }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"}
      stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
