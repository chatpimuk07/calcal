import { AnalyticsClient } from "@/components/analytics/analytics-client";
import { WeightTracker } from "@/components/analytics/weight-tracker";

export default function AnalyticsPage() {
  return (
    <div className="flex flex-col gap-5">
      <AnalyticsClient />
      <WeightTracker />
    </div>
  );
}
