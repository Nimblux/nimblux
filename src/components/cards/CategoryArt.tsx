import React from "react";

const artwork = new Map([
  ["internships", "internship"], ["jobs", "internship"],
  ["hackathons", "hackathon"], ["competitions", "competition"],
  ["scholarships", "scholarship"], ["fellowships", "scholarship"],
  ["courses", "scholarship"], ["workshops", "hackathon"],
]);

export default function CategoryArt({ category }: { category: string }) {
  const art = artwork.get(category) ?? "campus";
  return <img alt="" width={44} height={44} className="listing-art" src={`/discover/${art}.svg`} />;
}
