// Gobi the cabbage, the app's mascot. Paths copied from the design handoff (food-label-scanner-design).
// Decorative by default; pass a label to expose it to screen readers.

const POSES = {
  calm: (
    <>
      <ellipse cx="46" cy="108" rx="9" ry="5" fill="#2F6E37" /><ellipse cx="74" cy="108" rx="9" ry="5" fill="#2F6E37" />
      <ellipse cx="27" cy="70" rx="15" ry="22" fill="#3E8A45" transform="rotate(-20 27 70)" /><ellipse cx="93" cy="70" rx="15" ry="22" fill="#3E8A45" transform="rotate(20 93 70)" />
      <circle cx="60" cy="66" r="40" fill="#6CC26E" />
      <path d="M34 40 Q60 14 86 40 Q60 30 34 40Z" fill="#8FD98C" />
      <path d="M60 28 q3 -12 15 -15" fill="none" stroke="#3E8A45" strokeWidth="3" strokeLinecap="round" />
      <path d="M29 52 Q37 72 33 92 M91 52 Q83 72 87 92 M60 34 Q57 40 60 46" fill="none" stroke="#A8E6A3" strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
      <path d="M43 62 q5 -5 10 0 M67 62 q5 -5 10 0" fill="none" stroke="#0B0F0B" strokeWidth="3.2" strokeLinecap="round" />
      <ellipse cx="40" cy="74" rx="5" ry="3" fill="#FF8A75" opacity="0.7" /><ellipse cx="80" cy="74" rx="5" ry="3" fill="#FF8A75" opacity="0.7" />
      <path d="M52 76 q8 7 16 0" fill="none" stroke="#0B0F0B" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  wave: (
    <>
      <ellipse cx="46" cy="108" rx="9" ry="5" fill="#2F6E37" /><ellipse cx="74" cy="108" rx="9" ry="5" fill="#2F6E37" />
      <ellipse cx="27" cy="70" rx="15" ry="22" fill="#3E8A45" transform="rotate(-20 27 70)" /><ellipse cx="93" cy="70" rx="15" ry="22" fill="#3E8A45" transform="rotate(20 93 70)" />
      <path d="M94 62 L 106 46" stroke="#3E8A45" strokeWidth="7" strokeLinecap="round" /><circle cx="107" cy="43" r="6" fill="#6CC26E" />
      <circle cx="60" cy="66" r="40" fill="#6CC26E" />
      <path d="M34 40 Q60 14 86 40 Q60 30 34 40Z" fill="#8FD98C" />
      <path d="M60 28 q3 -12 15 -15" fill="none" stroke="#3E8A45" strokeWidth="3" strokeLinecap="round" />
      <path d="M29 52 Q37 72 33 92 M91 52 Q83 72 87 92 M60 34 Q57 40 60 46" fill="none" stroke="#A8E6A3" strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
      <circle cx="48" cy="62" r="5.5" fill="#0B0F0B" /><circle cx="72" cy="62" r="5.5" fill="#0B0F0B" /><circle cx="49.8" cy="60.2" r="1.8" fill="#FFFFFF" /><circle cx="73.8" cy="60.2" r="1.8" fill="#FFFFFF" />
      <ellipse cx="40" cy="74" rx="5" ry="3" fill="#FF8A75" opacity="0.7" /><ellipse cx="80" cy="74" rx="5" ry="3" fill="#FF8A75" opacity="0.7" />
      <path d="M52 76 q8 7 16 0" fill="none" stroke="#0B0F0B" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  read: (
    <>
      <ellipse cx="46" cy="108" rx="9" ry="5" fill="#2F6E37" /><ellipse cx="74" cy="108" rx="9" ry="5" fill="#2F6E37" />
      <ellipse cx="27" cy="70" rx="15" ry="22" fill="#3E8A45" transform="rotate(-20 27 70)" /><ellipse cx="93" cy="70" rx="15" ry="22" fill="#3E8A45" transform="rotate(20 93 70)" />
      <path d="M96 80 L 104 70" stroke="#3E8A45" strokeWidth="6" strokeLinecap="round" />
      <circle cx="60" cy="66" r="40" fill="#6CC26E" />
      <path d="M34 40 Q60 14 86 40 Q60 30 34 40Z" fill="#8FD98C" />
      <path d="M60 28 q3 -12 15 -15" fill="none" stroke="#3E8A45" strokeWidth="3" strokeLinecap="round" />
      <path d="M29 52 Q37 72 33 92 M91 52 Q83 72 87 92 M60 34 Q57 40 60 46" fill="none" stroke="#A8E6A3" strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
      <circle cx="48" cy="62" r="5.5" fill="#0B0F0B" /><circle cx="72" cy="62" r="5.5" fill="#0B0F0B" /><circle cx="49.8" cy="60.2" r="1.8" fill="#FFFFFF" /><circle cx="73.8" cy="60.2" r="1.8" fill="#FFFFFF" />
      <ellipse cx="40" cy="74" rx="5" ry="3" fill="#FF8A75" opacity="0.7" /><ellipse cx="80" cy="74" rx="5" ry="3" fill="#FF8A75" opacity="0.7" />
      <path d="M52 76 q8 7 16 0" fill="none" stroke="#0B0F0B" strokeWidth="3" strokeLinecap="round" />
      <circle cx="108" cy="62" r="9" fill="rgba(237,237,237,0.18)" stroke="#F2EFE4" strokeWidth="4" />
    </>
  ),
  joy: (
    <>
      <ellipse cx="46" cy="108" rx="9" ry="5" fill="#2F6E37" /><ellipse cx="74" cy="108" rx="9" ry="5" fill="#2F6E37" />
      <ellipse cx="27" cy="70" rx="15" ry="22" fill="#3E8A45" transform="rotate(-20 27 70)" /><ellipse cx="93" cy="70" rx="15" ry="22" fill="#3E8A45" transform="rotate(20 93 70)" />
      <circle cx="60" cy="66" r="40" fill="#6CC26E" />
      <path d="M34 40 Q60 14 86 40 Q60 30 34 40Z" fill="#8FD98C" />
      <path d="M60 28 q3 -12 15 -15" fill="none" stroke="#3E8A45" strokeWidth="3" strokeLinecap="round" />
      <path d="M29 52 Q37 72 33 92 M91 52 Q83 72 87 92 M60 34 Q57 40 60 46" fill="none" stroke="#A8E6A3" strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
      <path d="M43 62 q5 -5 10 0 M67 62 q5 -5 10 0" fill="none" stroke="#0B0F0B" strokeWidth="3.2" strokeLinecap="round" />
      <ellipse cx="40" cy="74" rx="5" ry="3" fill="#FF8A75" opacity="0.7" /><ellipse cx="80" cy="74" rx="5" ry="3" fill="#FF8A75" opacity="0.7" />
      <path d="M50 74 q10 11 20 0Z" fill="#0B0F0B" stroke="#0B0F0B" strokeWidth="2" strokeLinejoin="round" />
    </>
  ),
  worried: (
    <>
      <ellipse cx="46" cy="108" rx="9" ry="5" fill="#2F6E37" /><ellipse cx="74" cy="108" rx="9" ry="5" fill="#2F6E37" />
      <ellipse cx="27" cy="70" rx="15" ry="22" fill="#3E8A45" transform="rotate(-20 27 70)" /><ellipse cx="93" cy="70" rx="15" ry="22" fill="#3E8A45" transform="rotate(20 93 70)" />
      <circle cx="60" cy="66" r="40" fill="#6CC26E" />
      <path d="M34 40 Q60 14 86 40 Q60 30 34 40Z" fill="#8FD98C" />
      <path d="M60 28 q3 -12 15 -15" fill="none" stroke="#3E8A45" strokeWidth="3" strokeLinecap="round" />
      <path d="M29 52 Q37 72 33 92 M91 52 Q83 72 87 92 M60 34 Q57 40 60 46" fill="none" stroke="#A8E6A3" strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
      <circle cx="48" cy="62" r="5.5" fill="#0B0F0B" /><circle cx="72" cy="62" r="5.5" fill="#0B0F0B" /><circle cx="49.8" cy="60.2" r="1.8" fill="#FFFFFF" /><circle cx="73.8" cy="60.2" r="1.8" fill="#FFFFFF" />
      <ellipse cx="40" cy="74" rx="5" ry="3" fill="#FF8A75" opacity="0.7" /><ellipse cx="80" cy="74" rx="5" ry="3" fill="#FF8A75" opacity="0.7" />
      <path d="M52 80 q8 -6 16 0" fill="none" stroke="#0B0F0B" strokeWidth="3" strokeLinecap="round" />
      <path d="M42 52 l9 3 M78 52 l-9 3" stroke="#0B0F0B" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  surprised: (
    <>
      <ellipse cx="46" cy="108" rx="9" ry="5" fill="#2F6E37" /><ellipse cx="74" cy="108" rx="9" ry="5" fill="#2F6E37" />
      <ellipse cx="27" cy="70" rx="15" ry="22" fill="#3E8A45" transform="rotate(-20 27 70)" /><ellipse cx="93" cy="70" rx="15" ry="22" fill="#3E8A45" transform="rotate(20 93 70)" />
      <circle cx="60" cy="66" r="40" fill="#6CC26E" />
      <path d="M34 40 Q60 14 86 40 Q60 30 34 40Z" fill="#8FD98C" />
      <path d="M60 28 q3 -12 15 -15" fill="none" stroke="#3E8A45" strokeWidth="3" strokeLinecap="round" />
      <path d="M29 52 Q37 72 33 92 M91 52 Q83 72 87 92 M60 34 Q57 40 60 46" fill="none" stroke="#A8E6A3" strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
      <circle cx="48" cy="62" r="5.5" fill="#0B0F0B" /><circle cx="72" cy="62" r="5.5" fill="#0B0F0B" /><circle cx="49.8" cy="60.2" r="1.8" fill="#FFFFFF" /><circle cx="73.8" cy="60.2" r="1.8" fill="#FFFFFF" />
      <ellipse cx="40" cy="74" rx="5" ry="3" fill="#FF8A75" opacity="0.7" /><ellipse cx="80" cy="74" rx="5" ry="3" fill="#FF8A75" opacity="0.7" />
      <ellipse cx="60" cy="79" rx="4" ry="5" fill="#0B0F0B" />
    </>
  ),
  hero: (
    <>
      <ellipse cx="46" cy="108" rx="9" ry="5" fill="#2F6E37" /><ellipse cx="74" cy="108" rx="9" ry="5" fill="#2F6E37" />
      <ellipse cx="27" cy="70" rx="15" ry="22" fill="#3E8A45" transform="rotate(-20 27 70)" /><ellipse cx="93" cy="70" rx="15" ry="22" fill="#3E8A45" transform="rotate(20 93 70)" />
      <path d="M96 80 L 104 70" stroke="#3E8A45" strokeWidth="6" strokeLinecap="round" />
      <circle cx="60" cy="66" r="40" fill="#6CC26E" />
      <path d="M34 40 Q60 14 86 40 Q60 30 34 40Z" fill="#8FD98C" />
      <path d="M60 28 q3 -12 15 -15" fill="none" stroke="#3E8A45" strokeWidth="3" strokeLinecap="round" />
      <path d="M29 52 Q37 72 33 92 M91 52 Q83 72 87 92 M60 34 Q57 40 60 46" fill="none" stroke="#A8E6A3" strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
      <circle cx="48" cy="62" r="5.5" fill="#0B0F0B" /><circle cx="72" cy="62" r="5.5" fill="#0B0F0B" /><circle cx="49.8" cy="60.2" r="1.8" fill="#FFFFFF" /><circle cx="73.8" cy="60.2" r="1.8" fill="#FFFFFF" />
      <ellipse cx="40" cy="74" rx="5" ry="3" fill="#FF8A75" opacity="0.7" /><ellipse cx="80" cy="74" rx="5" ry="3" fill="#FF8A75" opacity="0.7" />
      <path d="M52 76 q8 7 16 0" fill="none" stroke="#0B0F0B" strokeWidth="3" strokeLinecap="round" />
      <circle cx="108" cy="62" r="9" fill="rgba(242,239,228,0.18)" stroke="#F2EFE4" strokeWidth="4" />
    </>
  ),
}

export default function Gobi({ pose = 'calm', size = 72, label, className, style }) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className={className} style={style} {...a11y}>
      {POSES[pose] || POSES.calm}
    </svg>
  )
}
