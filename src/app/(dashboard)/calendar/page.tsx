import PlanningCalendar from "@/components/PlanningCalendar";

export default function CalendarPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Planning calendar</h1>
        <p className="text-sm text-black/60 dark:text-white/60">
          The shared view of what’s happening — meetings, events, and
          anything worth the team seeing.
        </p>
      </div>
      <PlanningCalendar />
    </div>
  );
}
