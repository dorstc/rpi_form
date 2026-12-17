export default function CollegeCrest({ className = 'h-11 w-11' }) {
  return (
    <img
      src="/santhome_rpi.png"
      alt="Santhome Research Awards Emblem"
      className={`${className} rounded-xl object-cover ring-1 ring-gold-400/50`}
    />
  );
}
