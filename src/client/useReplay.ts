import { useCallback, useEffect, useRef, useState } from "react";
import type { RaidFrame, RaidSimulation } from "../shared/types";

export function useReplay(speed: number) {
  const [frame, setFrame] = useState<RaidFrame>();
  const [playing, setPlaying] = useState(false);
  const animation = useRef(0);
  const speedRef = useRef(speed); speedRef.current = speed;
  const cancel = useCallback(() => { cancelAnimationFrame(animation.current); setPlaying(false); setFrame(undefined); }, []);
  useEffect(() => () => cancelAnimationFrame(animation.current), []);
  const play = useCallback((simulation: RaidSimulation, onComplete: () => void) => {
    cancelAnimationFrame(animation.current);
    setPlaying(true); setFrame(simulation.replay[0]);
    let previousTime = 0, progress = 0, shown = 0;
    const animate = (time: number) => {
      if (!previousTime) previousTime = time;
      progress += Math.min(time - previousTime, 100) * speedRef.current; previousTime = time;
      const index = Math.min(simulation.replay.length - 1, Math.floor(progress / 360));
      if (index !== shown) { shown = index; setFrame(simulation.replay[index]); }
      if (progress >= simulation.replay.length * 360) { setPlaying(false); onComplete(); return; }
      animation.current = requestAnimationFrame(animate);
    };
    animation.current = requestAnimationFrame(animate);
  }, []);
  return { frame, playing, play, cancel };
}
