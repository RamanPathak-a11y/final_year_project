// App icon: green rounded square with scan corners and a leaf (from the design handoff).
export default function AppIcon({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" style={{ flex: 'none' }}>
      <rect width="40" height="40" rx="12" fill="#6CC26E" /><path d="M11 15v-2a2 2 0 0 1 2-2h2M25 11h2a2 2 0 0 1 2 2v2M29 25v2a2 2 0 0 1-2 2h-2M15 29h-2a2 2 0 0 1-2-2v-2" fill="none" stroke="#0B1A0C" strokeWidth="2.2" strokeLinecap="round" /><path d="M20 14c4.5 2 6 5.5 4.5 9.5-1 2.5-3 3.5-4.5 3.5s-3.5-1-4.5-3.5C14 19.5 15.5 16 20 14Z" fill="#0B1A0C" /><path d="M20 17.5v8" stroke="#6CC26E" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}
