"use client";
import { useEffect, useState } from "react";

/** Typewriter effect cycling through words. Screen readers get the full phrase via sr-only text. */
export default function Typed({ words }) {
  const [text, setText] = useState(words[0]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let w = 0, i = words[0].length, deleting = true, timer;
    const loop = () => {
      const word = words[w];
      i += deleting ? -1 : 1;
      setText(word.slice(0, i));
      let delay = deleting ? 45 : 90;
      if (!deleting && i === word.length) { deleting = true; delay = 2000; }
      else if (deleting && i === 0) { deleting = false; w = (w + 1) % words.length; delay = 300; }
      timer = setTimeout(loop, delay);
    };
    timer = setTimeout(loop, 2600);
    return () => clearTimeout(timer);
  }, [words]);

  return (
    <span className="typed-line">
      <span className="sr-only">{words.join(", ")}</span>
      <span className="typed" aria-hidden="true">{text}</span>
      <span className="caret" aria-hidden="true" />
    </span>
  );
}
