import { useEffect, useState } from "react";

export function useLoginCountdown() {
  const [deadline, setDeadline] = useState(0);
  const [remaining, setRemaining] = useState(0);

  // Recalculăm din timpul absolut pentru a evita decalajele din filele inactive.
  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);

  function start(seconds: number) {
    setRemaining(seconds);
    setDeadline(Date.now() + seconds * 1000);
  }

  const label = [Math.floor(remaining / 60), remaining % 60]
    .map((value) => String(value).padStart(2, "0")).join(":");
  return { start, label, blocked: remaining > 0 };
}
