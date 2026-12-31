/** Two tops before sunrise. The first light has reached them. */
export function Peak({ className = "size-[1.875rem]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden>
      <rect width="36" height="36" rx="10.5" fill="#2b4bf2" />
      <path d="M7.5 27 16.3 11.4l3.9 6.6L24.1 10 32 27z" fill="#fff" transform="translate(-1.7 0)" />
      <path d="M14.6 11.4 18.5 18l-1.7 2.9-2.4-2.4-2.7 2z" fill="#ff8a6b" />
      <path d="M22.4 10 26.2 18.3l-2.7 1.7-2.3-2.4-1.2 1.9-1.5-1.5z" fill="#ff8a6b" />
    </svg>
  );
}

export const Logo = () => (
  <span className="flex items-center gap-2.5 text-base font-semibold tracking-[-0.02em]">
    <Peak />
    Alpenglow
  </span>
);
