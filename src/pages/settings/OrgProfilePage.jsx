import OrgProfileSections from '../../components/settings/OrgProfileSections.jsx';

/* Organization Profile — the editable company details (Sembark-style).
   Everything saved here feeds documents like the Proforma Invoice (seller block + bank
   details), so updates apply without a code change.

   The cards themselves live in components/settings/OrgProfileSections.jsx because the
   Quotation template editor renders the same ones: an agent laying out a quotation needs the
   letterhead, the banner images and the bank block to hand, and a field that existed on both
   screens separately was a field that could disagree with itself. */
export default function OrgProfilePage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-6">
      <h1 className="text-xl font-bold text-gray-900">Organization Profile</h1>
      <OrgProfileSections />
    </div>
  );
}
