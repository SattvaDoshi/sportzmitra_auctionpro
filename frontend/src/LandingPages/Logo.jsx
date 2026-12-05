export const LogoMark = ({ className = "h-9 w-auto" }) => (
    <img
        src="/sportzmitra-logo.png"
        alt="SportzMitra"
        draggable="false"
        className={`object-contain mix-blend-multiply ${className}`}
    />
);

const Logo = ({ className = "" }) => (
    <span className={`inline-flex items-center ${className}`}>
        <img
            src="/sportzmitra-logo.png"
            alt="SportzMitra"
            draggable="false"
            className="h-9 w-auto object-contain mix-blend-multiply sm:h-10"
        />
    </span>
);

export default Logo;
