import { Suspense } from "react";
import { SmartLogClient } from "@/components/logging/smart-log-client";

export default function LogFoodPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading...
        </div>
      }
    >
      <SmartLogClient />
    </Suspense>
  );
}
