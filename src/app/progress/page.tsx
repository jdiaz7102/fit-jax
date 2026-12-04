"use client";
import BodyProgress from "@/components/BodyProgress";
import { PageHeader } from "@/components/ui";
import { todayKey } from "@/lib/dates";
import { useAppData } from "@/lib/store";

export default function ProgressPage() {
  const s = useAppData()!.settings;
  return (
    <div>
      <PageHeader title="Body Progress" sub={`${s.startWeightLb} → ${s.goalWeightLb} lb. One weigh-in at a time.`} />
      <BodyProgress date={todayKey()} />
    </div>
  );
}
