import { desc, eq } from "drizzle-orm";
import { Download, FileText } from "lucide-react";
import { db } from "@/db";
import { certificateFiles } from "@/db/schema";
import { removeCertificate } from "@/app/actions/certificates";
import { CertificateUpload } from "../certificate-upload";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { deleteRegistration } from "@/app/actions/registrations";
import { RecordHistory } from "@/components/activity-list";
import { DeleteButton } from "@/components/delete-button";
import { BackLink, PageHeader } from "@/components/ui";
import { todayInKenya } from "@/lib/dates";
import { REGISTRATION_ROLES, type RegistrationRole } from "@/lib/dpa";
import { getRegistration } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";
import { isUuid } from "@/lib/uuid";
import { RegistrationForm } from "../registration-form";

export const metadata: Metadata = { title: "Edit registration" };

export default async function EditRegistrationPage({ params, searchParams }: PageProps<"/registrations/[id]">) {
  const { id } = await params;
  const { org } = await requireOrgContext();
  const registration = isUuid(id) ? await getRegistration(org.id, id) : null;
  if (!registration) notFound();
  const files = await db.select().from(certificateFiles)
    .where(eq(certificateFiles.registrationId, registration.id)).orderBy(desc(certificateFiles.createdAt));
  const today = todayInKenya();
  const role = REGISTRATION_ROLES[registration.role as RegistrationRole];

  return (
    <>
      <BackLink href="/registrations">Registrations</BackLink>
      <PageHeader
        title={role}
        description="When you renew, enter the new application date. Once the new certificate is issued, update the issue and expiry dates."
      />
      <RegistrationForm registration={registration} today={today} />
      <section id="certificates" className="my-6 max-w-2xl rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="font-semibold">Certificate files</h2>
        <p className="mt-1 text-sm text-stone-600">Upload your ODPC certificate as a PDF up to 5 MB. Your team can download earlier versions here.</p>
        {(await searchParams).upload === "failed" && (
          <p role="alert" className="mt-3 text-sm text-red-700">Registration saved, but the certificate upload failed. Check the PDF and try again below.</p>
        )}
        <CertificateUpload id={id} />
        {files.map(file => (
          <div key={file.id} className="mt-4 border-t border-stone-100 pt-4 text-sm">
            <div className="flex items-start gap-3">
              <FileText size={18} className="mt-0.5 shrink-0 text-stone-500" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">ODPC certificate</p>
                <p className="text-xs text-stone-500">{file.createdAt.toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" })} · {Math.ceil(file.bytes / 1024)} KB</p>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-4 pl-7">
              <a className="flex items-center gap-1 font-medium text-teal-800 hover:underline" href={`/registrations/${id}/certificate/${file.id}`}><Download size={16} /> Download</a>
              <DeleteButton label="Remove" action={removeCertificate.bind(null, id, file.id)} />
            </div>
          </div>
        ))}
      </section>
      <div className="mb-6 max-w-2xl">
        <DeleteButton action={deleteRegistration.bind(null, registration.id)} label={`Delete ${role.toLowerCase()} registration`} />
      </div>
      <RecordHistory orgId={org.id} subjectId={registration.id} />
    </>
  );
}
