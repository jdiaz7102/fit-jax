"use client";
import WeeklyWeighIn from "@/components/WeeklyWeighIn";

/** Bookmarks to /measures/ still get the weekly weigh-in. Other body-measurement UI lives only in stored data, not on this page. */
export default function MeasuresPage() {
  return (
    <div className="space-y-4">
      <WeeklyWeighIn />
    </div>
  );
}
