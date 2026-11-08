export const LogoMark = ({ className = "h-9 w-9" }) => (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <circle cx="19" cy="28" r="13.5" fill="#8CC63E" />
        <path
            d="M11.5 17.5c5.5 6.5 5.5 14.5 0 21"
            stroke="#2B2F38"
            strokeWidth="2"
            strokeLinecap="round"
        />
        <path
            d="M7.2 21c3.4 4.5 3.4 9.5 0 14"
            stroke="#2B2F38"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.5"
        />
        <path
            d="M26 37c5.5-1.5 10.2-6 11.8-12"
            stroke="#E9245E"
            strokeWidth="6.5"
            strokeLinecap="round"
        />
        <circle cx="39.5" cy="15.5" r="5" fill="#E9245E" />
        <path
            d="M19.5 37c4.5-.5 8.2-2 10.7-4.6"
            stroke="#7EC136"
            strokeWidth="5.5"
            strokeLinecap="round"
        />
        <circle cx="28.5" cy="12.5" r="5" fill="#8CC63E" />
    </svg>
);

const Logo = ({ className = "" }) => (
    <span className={`flex items-center gap-2.5 ${className}`}>
        <LogoMark className="h-9 w-9" />
        <span className="font-display font-extrabold text-xl tracking-tight text-ink">
            sportz<span className="text-brand">mitra</span>
        </span>
    </span>
);

export default Logo;
