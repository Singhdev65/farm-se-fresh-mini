import { useEffect, useState } from "react";

const format = (endTime) => {
  const distance = new Date(endTime).getTime() - Date.now();
  if (distance <= 0) return "EXPIRED";
  const hours = Math.floor(distance / 3_600_000);
  const minutes = Math.floor((distance % 3_600_000) / 60_000);
  const seconds = Math.floor((distance % 60_000) / 1000);
  return `${hours}h ${minutes}m ${seconds}s`;
};

/** Ticks once a second. Lives in its own component so only this text re-renders, not the page. */
export default function CountdownTimer({ endTime }) {
  const [timeLeft, setTimeLeft] = useState(() => format(endTime));
  useEffect(() => {
    const timer = setInterval(() => {
      const next = format(endTime);
      setTimeLeft(next);
      if (next === "EXPIRED") clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [endTime]);
  return <span className="font-mono font-black" aria-live="off">{timeLeft}</span>;
}
