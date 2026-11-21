type Chip = { label: string; filled: boolean };

type PostCard = {
  title: string;
  format: "Reel" | "Post" | "Story";
  chip?: Chip;
};

type BoardColumn = {
  label: string;
  cards: readonly PostCard[];
};

const COLUMNS: readonly BoardColumn[] = [
  {
    label: "Ideas",
    cards: [{ title: "Fees and timings", format: "Post" }],
  },
  {
    label: "Chosen",
    cards: [{ title: "Clinic tour", format: "Story" }],
  },
  {
    label: "Making",
    cards: [
      {
        title: "Post-op care",
        format: "Reel",
        chip: { label: "With your editor", filled: true },
      },
    ],
  },
  {
    label: "Ready",
    cards: [
      {
        title: "Acne reel",
        format: "Reel",
        chip: { label: "Mon, 7:00 PM", filled: false },
      },
    ],
  },
];

/** Drawn content board. Column names match the product. */
export function BoardMock() {
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-[13px] font-semibold text-[hsl(var(--halo-navy))]">
          Content
        </p>
        <span className="rounded-full bg-[hsl(var(--halo-blue))] px-2.5 py-1 text-[11px] font-semibold text-white">
          + Add idea
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {COLUMNS.map((column) => (
          <div
            key={column.label}
            className="flex min-w-0 flex-col rounded-xl bg-[hsl(var(--halo-mist))] p-2.5"
          >
            <div className="mb-2 flex items-center justify-between gap-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[hsl(var(--halo-ink))]/50">
                {column.label}
              </p>
              <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[hsl(var(--halo-ink))]/50">
                {column.cards.length}
              </span>
            </div>
            <div className="flex flex-col gap-2">
              {column.cards.map((card) => (
                <PostCardView key={card.title} card={card} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PostCardView({ card }: { card: PostCard }) {
  return (
    <div
      className={
        card.chip
          ? "rounded-lg border-2 border-[hsl(var(--halo-blue))]/30 bg-white p-2.5 shadow-sm"
          : "rounded-lg border border-[hsl(var(--halo-navy))]/10 bg-white p-2.5 shadow-sm"
      }
    >
      <p className="text-[12px] font-semibold leading-4 text-[hsl(var(--halo-navy))]">
        {card.title}
      </p>
      <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-[hsl(var(--halo-ink))]/45">
        {card.format}
      </p>
      {card.chip ? (
        <p
          className={
            card.chip.filled
              ? "mt-2 inline-flex rounded-full bg-[hsl(var(--halo-blue))] px-2 py-0.5 text-[10px] font-semibold text-white"
              : "mt-2 inline-flex rounded-full border border-[hsl(var(--halo-blue))]/30 px-2 py-0.5 text-[10px] font-semibold text-[hsl(var(--halo-blue))]"
          }
        >
          {card.chip.label}
        </p>
      ) : null}
    </div>
  );
}
