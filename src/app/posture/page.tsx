import { PageHeader } from "@/components/ui";

/** Empty Posture tab: header only. No items, copy, placeholder, or empty state. */
export default function PosturePage() {
  return (
    <div data-testid="posture-page">
      <PageHeader title="Posture" />
    </div>
  );
}
