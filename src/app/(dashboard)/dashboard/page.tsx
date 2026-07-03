import Link from "next/link";
import PlanningCalendar from "@/components/PlanningCalendar";

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-black/60 dark:text-white/60">
          The central planning calendar. Track who’s in charge of what on
          the{" "}
          <Link href="/team" className="underline">
            Team
          </Link>{" "}
          page.
        </p>
      </div>
      <PlanningCalendar />
    </div>
  );
}
