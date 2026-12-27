"use client";

import React, { useState } from "react";
import { LayoutGrid, List } from "lucide-react";

export default function ListingView() {
  const [list, setList] = useState(false);
  return (
    <div className="listing-view" role="group" aria-label="Listing layout">
      <button type="button" aria-pressed={!list} onClick={() => setList(false)}>
        <LayoutGrid size={16} aria-hidden="true" /> Grid
      </button>
      <button type="button" data-view="list" aria-pressed={list} onClick={() => setList(true)}>
        <List size={17} aria-hidden="true" /> List
      </button>
    </div>
  );
}
