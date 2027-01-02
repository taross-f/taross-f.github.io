// 24x24・線幅 1.8 でそろえたアイコン。色は文字色(currentColor)に従う。
function Icon({ size = 20, children }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

const MIC = (
  <>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
  </>
);

export function MicIcon({ muted, size }) {
  return (
    <Icon size={size}>
      {MIC}
      {/* 小さくても斜線が読めるように、マイクとの間に隙間をあける */}
      {muted && <path d="M4.5 3.5 20.5 20" stroke="var(--cut)" strokeWidth="6" />}
      {muted && <path d="M3.5 3.5 20 20.5" strokeWidth="2.4" />}
    </Icon>
  );
}

export const CameraIcon = ({ size }) => (
  <Icon size={size}>
    <rect x="2.8" y="6" width="12.7" height="12" rx="2.6" />
    <path d="m15.5 10.8 5.7-3.3v9l-5.7-3.3" />
  </Icon>
);

export const PeopleIcon = ({ size }) => (
  <Icon size={size}>
    <circle cx="9" cy="8.2" r="3.4" />
    <path d="M2.8 19.5c.4-3.7 2.9-5.7 6.2-5.7s5.8 2 6.2 5.7M15.6 5.2a3.3 3.3 0 0 1 0 6M17.4 14.2c2.2.7 3.6 2.5 3.8 5.3" />
  </Icon>
);

export const SoundIcon = ({ on, size }) => (
  <Icon size={size}>
    <path d="M3.5 9.5v5h3.6l4.9 4v-13l-4.9 4z" />
    {on ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a8 8 0 0 1 0 11" /> : <path d="m16 9.8 4.6 4.6M20.6 9.8 16 14.4" />}
  </Icon>
);

export const BackIcon = ({ size }) => (
  <Icon size={size}><path d="M14.5 5.5 8 12l6.5 6.5" strokeWidth="2.2" /></Icon>
);

export const CheckIcon = ({ size }) => (
  <Icon size={size}><path d="m5 12.6 4.6 4.6L19 7.2" strokeWidth="3" /></Icon>
);

// カメラを切っている参加者
export const PersonIcon = () => (
  <svg viewBox="0 0 48 48" className="person-icon" aria-hidden="true">
    <circle cx="24" cy="17.5" r="8" fill="currentColor" />
    <path d="M8.5 41c1-9.4 7.2-13.6 15.5-13.6S38.5 31.6 39.5 41z" fill="currentColor" />
  </svg>
);

export const XIcon = ({ size = 14 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231zm-1.161 17.52h1.833L7.084 4.126H5.117l11.966 15.644z" />
  </svg>
);
