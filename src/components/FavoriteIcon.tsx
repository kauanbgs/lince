import { useEffect, useRef } from "react";
import { Heart } from "lucide-react";
import { motionEnabled } from "../utils/motion";

/** The favorite heart, which beats once when the game becomes a favorite. */
export function FavoriteIcon({ on, size }: { on: boolean; size: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const was = useRef(on);
  useEffect(() => {
    if (on && !was.current && motionEnabled())
      ref.current?.animate(
        [{ scale: 1 }, { scale: 1.3, offset: 0.4 }, { scale: 1 }],
        { duration: 280, easing: "ease-out" },
      );
    was.current = on;
  }, [on]);
  return <Heart ref={ref} size={size} fill={on ? "currentColor" : "none"} />;
}
