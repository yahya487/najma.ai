interface NajmaMarkProps {
  size?: number;
  spinning?: boolean;
  className?: string;
}

/**
 * 8-pointed Moroccan khatam ("najma") star emblem in Fez blue,
 * Majorelle blue, emerald zellige green, and antique gold.
 */
export function NajmaMark({ size = 24, spinning = false, className = "" }: NajmaMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={`${spinning ? "animate-najma-spin" : ""} ${className}`}
    >
      {/* First square in rich Fez blue */}
      <rect
        x="8"
        y="8"
        width="20"
        height="20"
        rx="1.5"
        fill="#0F3D68"
        fillOpacity="0.96"
        stroke="#D4AF37"
        strokeWidth="1.25"
      />
      {/* Second square rotated 45 deg in Majorelle blue forming the 8-point khatam star */}
      <rect
        x="8"
        y="8"
        width="20"
        height="20"
        rx="1.5"
        transform="rotate(45 18 18)"
        fill="#6050DC"
        fillOpacity="0.88"
        stroke="#E8CF72"
        strokeWidth="1.25"
      />
      {/* Inner ivory-gold octagonal rosette */}
      <polygon
        points="18,10.5 23.3,12.7 25.5,18 23.3,23.3 18,25.5 12.7,23.3 10.5,18 12.7,12.7"
        fill="#FDFBF7"
        fillOpacity="0.96"
        stroke="#D4AF37"
        strokeWidth="0.95"
      />
      {/* Emerald zellige center jewel */}
      <circle cx="18" cy="18" r="2.8" fill="#0B6E4F" />
    </svg>
  );
}
