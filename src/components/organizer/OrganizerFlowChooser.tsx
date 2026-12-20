import Link from "next/link";

/**
 * One entry point explaining the two organizer flows, shown on both
 * /submit-opportunity and /organize-hackathon so organizers pick correctly
 * instead of guessing which form they need.
 */
export default function OrganizerFlowChooser({
  active,
}: {
  active: "listing" | "hackathon";
}) {
  const options = [
    {
      key: "listing" as const,
      href: "/submit-opportunity",
      title: "Post a listing",
      body: "Internship, job, scholarship, workshop or competition that students apply to on your official link. Reviewed by NIMBLUX before it goes live.",
    },
    {
      key: "hackathon" as const,
      href: "/organize-hackathon",
      title: "Run a hackathon on NIMBLUX",
      body: "Full event setup: tracks, team registration, judging, prizes and certificates managed inside NIMBLUX.",
    },
  ];
  return (
    <section
      aria-label="Choose how you want to publish"
      className="mx-auto w-full max-w-7xl px-4 pt-8 sm:px-6 lg:px-8"
    >
      <h2 className="text-sm font-semibold text-[#F5F1E8]">
        What are you publishing?
      </h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {options.map((option) => {
          const isActive = option.key === active;
          return (
            <Link
              key={option.key}
              href={option.href}
              aria-current={isActive ? "page" : undefined}
              className={`rounded-[14px] border p-4 transition-colors ${
                isActive
                  ? "border-[#D8B77A]/50 bg-[#D8B77A]/10"
                  : "border-white/[0.08] bg-[#111615] hover:border-[#D8B77A]/35"
              }`}
            >
              <span className="text-[13px] font-semibold text-[#F5F1E8]">
                {option.title}
                {isActive && (
                  <span className="ml-2 text-[11px] font-medium text-[#D8B77A]">
                    You are here
                  </span>
                )}
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-[#A9AAA5]">
                {option.body}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
