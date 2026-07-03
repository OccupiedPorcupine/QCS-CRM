import ContactsBoard from "@/components/ContactsBoard";

export default function ContactsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Contacts</h1>
        <p className="text-sm text-black/60 dark:text-white/60">
          The people we deal with at each organization.
        </p>
      </div>
      <ContactsBoard />
    </div>
  );
}
