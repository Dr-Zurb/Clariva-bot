"use client";

import { useMemo, useState } from "react";
import type { VisitHandouts } from "@/components/cockpit/rx/plan/useVisitHandouts";
import { ChartCatalogCombobox } from "@/components/ehr/chart/ChartCatalogCombobox";
import { useHandoutLibrary } from "@/hooks/queries/useHandoutQueries";
import { handoutKindLine } from "@/lib/handouts";
import { buildHandoutTree, pathText, quickMatches } from "@/lib/handout-tree";
import type { DoctorHandout } from "@/types/handout";

/** Enough to scroll through. More text narrows it down. */
const ROWS_MAX = 20;
const NO_CATALOG: [] = [];

interface VisitHandoutSearchProps {
  visit: VisitHandouts;
  /** Picked just now and still being saved. */
  adding: readonly DoctorHandout[];
  onPick: (handout: DoctorHandout) => void;
}

/** Finds a guide in the doctor's library and gives it, without opening the window. */
export function VisitHandoutSearch({ visit, adding, onPick }: VisitHandoutSearchProps) {
  const library = useHandoutLibrary(visit.token);
  const tree = useMemo(() => buildHandoutTree(library.data), [library.data]);
  const [query, setQuery] = useState("");

  const taken = new Set([
    ...visit.guides.map((guide) => guide.handoutId),
    ...adding.map((handout) => handout.id),
  ]);
  const found = quickMatches(tree, query);
  const offered = found.filter((handout) => !taken.has(handout.id)).slice(0, ROWS_MAX);
  const isFull = visit.guidesRoom <= adding.length;

  function noMatchText(): string {
    if (library.isPending) return "Loading your library…";
    if (library.isError && !library.data) return "Your library could not be loaded.";
    if (tree.handouts.length === 0) return "Your library is empty. Use Add handout to fill it.";
    if (found.length > 0) return "Already given at this visit.";
    return `Nothing in your library matches “${query.trim()}”.`;
  }

  return (
    <ChartCatalogCombobox
      inputId="visit-handout-search"
      testId="advice-handouts-search"
      ariaLabel="Search your handouts"
      placeholder={isFull ? "This visit has the most guides it can hold" : "Search your handouts…"}
      disabled={!visit.canChange || isFull}
      catalogOptions={NO_CATALOG}
      filterCatalog={() => NO_CATALOG}
      resolveCatalog={() => undefined}
      onCommit={() => undefined}
      noMatchText={noMatchText()}
      onQueryChange={setQuery}
      extraOptions={offered.map((handout) => ({
        id: handout.id,
        label: handout.title,
        detail: handout.folderId ? pathText(tree, handout.folderId) : undefined,
        badge: handoutKindLine(handout),
      }))}
      onSelectExtra={(id) => {
        const picked = offered.find((handout) => handout.id === id);
        if (picked) onPick(picked);
      }}
    />
  );
}
