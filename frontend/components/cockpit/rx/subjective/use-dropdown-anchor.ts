"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";

/** Above sticky SOAP section headers (sticky-stack caps at ~40). */
const LIST_Z_INDEX = 50;
const GAP_PX = 2;

interface Place {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
}

function findPlace(input: HTMLInputElement, listHeight: number): Place {
  const { left, width, top, bottom } = input.getBoundingClientRect();
  const opensUp = bottom + listHeight > window.innerHeight && top > listHeight;
  return opensUp
    ? { left, width, bottom: window.innerHeight - top + GAP_PX }
    : { left, width, top: bottom + GAP_PX };
}

/**
 * Where to draw the list of a text box, or null while it is closed. The list
 * goes in a portal: a card or section cuts off whatever hangs out of it.
 * Given the height the list needs, it opens upwards when there is no room below.
 */
export function useDropdownAnchor(
  inputRef: RefObject<HTMLInputElement | null>,
  open: boolean,
  listHeight = 0
): CSSProperties | null {
  const [place, setPlace] = useState<Place | null>(null);

  const measure = useCallback(() => {
    const input = inputRef.current;
    if (!input) return;
    const next = findPlace(input, listHeight);
    setPlace((last) =>
      last &&
      last.left === next.left &&
      last.width === next.width &&
      last.top === next.top &&
      last.bottom === next.bottom
        ? last
        : next
    );
  }, [inputRef, listHeight]);

  // After every render: what is typed can add or remove lines above the box.
  useLayoutEffect(() => {
    if (open) measure();
  });

  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, measure]);

  return open && place ? { position: "fixed", zIndex: LIST_Z_INDEX, ...place } : null;
}
