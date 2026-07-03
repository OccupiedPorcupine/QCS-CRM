import TeamBoard from "@/components/TeamBoard";

export default function TeamPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Team</h1>
        <p className="text-sm text-black/60 dark:text-white/60">
          Who’s on the committee and who’s in charge of what.
        </p>
      </div>
      <TeamBoard />
    </div>
  );
}
