"use client";

import { ChevronDownIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

// Taller than this, the text starts folded. Matches max-h-72 below.
const FOLDED = 288;

/** The About text, folded to its first part with "Read more" when it is long. */
export function AboutSection({ html }: { html: string }) {
  const id = useId();
  const content = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  // null until measured in the browser.
  const [long, setLong] = useState<boolean | null>(null);

  useEffect(() => {
    const element = content.current!;
    // A little extra, so "Read more" never reveals only a line or two.
    const measure = () => setLong(element.scrollHeight > FOLDED + 48);
    measure();
    // Pictures change the height as they load.
    const observer = new ResizeObserver(measure);
    for (const child of element.children) observer.observe(child);
    return () => observer.disconnect();
  }, []);

  const folded = !open && long !== false;

  return (
    <section className="glass flex flex-col gap-3 rounded-[1.75rem] p-5">
      <h2 className="text-title">About this event</h2>
      <div
        id={id}
        ref={content}
        className={
          folded
            ? `max-h-72 overflow-hidden ${long ? "[mask-image:linear-gradient(to_bottom,black_55%,transparent)]" : ""}`
            : undefined
        }
      >
        <div className="rich-text" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      {long && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className="flex w-fit items-center gap-1 rounded-full py-1 text-[0.9375rem] font-medium text-primary outline-none hover:opacity-75 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {open ? "Show less" : "Read more"}
          <ChevronDownIcon
            className={`size-4 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>
      )}
    </section>
  );
}
