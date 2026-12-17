export default function CollegeCrest({ className = 'h-10 w-10' }) {
  return (
    <img
      src="/santhome_rpi.png"
      alt="St. Thomas College (Autonomous) Research Emblem"
      className={`${className} rounded-md object-cover`}
    />
  );
}
