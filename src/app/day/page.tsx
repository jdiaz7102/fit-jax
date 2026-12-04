import { Suspense } from "react";
import DayView from "@/components/DayView";

export default function DayPage() {
  return (
    <Suspense fallback={null}>
      <DayView />
    </Suspense>
  );
}
