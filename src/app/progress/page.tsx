"use client";
import { ProgressPhotos } from "@/components/BodyProgress";
import { PageHeader } from "@/components/ui";
import { todayKey } from "@/lib/dates";

export default function ProgressPage() {
  return (
    <div>
      <PageHeader title="Progress photos and charts" />
      <div className="space-y-4">
        <ProgressPhotos date={todayKey()} />
      </div>
    </div>
  );
}
