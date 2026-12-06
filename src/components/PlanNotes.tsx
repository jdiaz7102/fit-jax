import { DELOAD_NOTE, PROGRESSION_NOTE } from "@/lib/defaults";

/** Double progression + deload guidance, shown wherever the plan or a workout is shown. */
export default function PlanNotes({ className = "" }: { className?: string }) {
  return (
    <div className={`space-y-1 text-sm text-muted ${className}`} data-testid="plan-notes">
      <p>
        <span className="font-semibold text-fg">Progression:</span> {PROGRESSION_NOTE}
      </p>
      <p>
        <span className="font-semibold text-fg">Deload:</span> {DELOAD_NOTE}
      </p>
    </div>
  );
}
