import OrganizationsBoard from "@/components/OrganizationsBoard";

export default function OrganizationsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Organizations</h1>
        <p className="text-sm text-black/60 dark:text-white/60">
          The clubs, societies, and bodies QCS works with. Duplicates are
          fine — add freely, merge later.
        </p>
      </div>
      <OrganizationsBoard />
    </div>
  );
}
