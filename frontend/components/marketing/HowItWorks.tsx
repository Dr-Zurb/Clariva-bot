import { HowItWorksTabs } from "./HowItWorksTabs";

/** The five hero steps, each with its own screen. The tabs are the client piece. */
export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <HowItWorksTabs />
      </div>
    </section>
  );
}
