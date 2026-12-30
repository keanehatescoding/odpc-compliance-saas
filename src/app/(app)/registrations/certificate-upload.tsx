"use client";

import { useActionState, useEffect } from "react";
import { Upload } from "lucide-react";
import { uploadCertificate } from "@/app/actions/certificates";
import { SubmitButton } from "@/components/submit-button";

/** `failed` is set when the certificate sent with a new registration couldn't be saved. */
export function CertificateUpload({ id, failed }: { id: string; failed: boolean }) {
  const [{ ok, message }, action] = useActionState(uploadCertificate.bind(null, id), {
    ok: false,
    message: failed ? "Registration saved, but the certificate upload failed. Check the PDF and try again." : "",
  });
  useEffect(() => {
    // So reloading the page doesn't bring the first failure back.
    if (ok && failed) window.history.replaceState(null, "", window.location.pathname + window.location.hash);
  }, [ok, failed]);
  return (
    <form action={action} className="mt-4">
      <label className="block rounded-xl border border-dashed border-stone-300 bg-stone-50 p-4 text-sm">
        <span className="font-medium">Upload new certificate</span>
        <span className="mb-3 mt-1 block text-stone-600">Choose a PDF up to 5 MB.</span>
        <CertificateInput required />
        <div className="mt-3">
          <SubmitButton pendingText="Uploading…"><Upload size={16} /> Upload PDF</SubmitButton>
        </div>
      </label>
      {message && <p role={ok ? "status" : "alert"} className={ok ? "mt-2 text-sm" : "mt-2 text-sm text-red-700"}>{message}</p>}
    </form>
  );
}


export function CertificateInput({ required = false }: { required?: boolean }) {
  return (
    <input aria-label="Certificate PDF" type="file" name="certificate" required={required} accept=".pdf,application/pdf"
      className="w-full min-w-0 flex-1 text-sm file:mr-3 file:rounded-lg file:bg-stone-100 file:px-3 file:py-2 file:font-medium"
      onChange={event => {
        const input = event.currentTarget;
        input.setCustomValidity((input.files?.[0]?.size ?? 0) > 5242880 ? "Choose a PDF up to 5 MB." : "");
        input.reportValidity();
      }} />
  );
}
