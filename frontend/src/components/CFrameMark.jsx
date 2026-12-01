export default function CFrameMark({ className, size = 24 }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="6" y="2" width="16" height="6" rx="2.5" fill="#0A0A0A" />
      <rect x="2" y="8" width="6" height="12" rx="2.5" fill="#0A0A0A" />
      <rect x="6" y="20" width="16" height="6" rx="2.5" fill="#0A0A0A" />
    </svg>
  );
}
