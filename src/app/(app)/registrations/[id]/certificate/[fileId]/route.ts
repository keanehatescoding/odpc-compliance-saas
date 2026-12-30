import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { certificateFiles as files, registrations } from "@/db/schema";
import { certificateStore } from "@/lib/certificates";
import { requireOrgContext } from "@/lib/session";
import { isUuid } from "@/lib/uuid";

export async function GET(_request: Request, { params }: RouteContext<"/registrations/[id]/certificate/[fileId]">) {
  const { org } = await requireOrgContext();
  const { id, fileId } = await params;
  if (!isUuid(id) || !isUuid(fileId)) return new Response(null, { status: 404 });
  const [file] = await db.select({ id: files.id, role: registrations.role, certNo: registrations.certificateNumber }).from(files)
    .innerJoin(registrations, eq(files.registrationId, registrations.id))
    .where(and(eq(registrations.orgId, org.id), eq(registrations.id, id), eq(files.id, fileId)));
  if (!file) return new Response(null, { status: 404 });
  try {
    const result = await certificateStore()?.get(file.id);
    const label = file.certNo ? file.certNo.replace(/[^a-zA-Z0-9_-]/g, "_") : file.role ?? "certificate";
    if (result?.Body) return new Response(result.Body.transformToWebStream(), { headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="ODPC-${label}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch {
    console.error("Certificate download failed");
  }
  return new Response("Certificate unavailable. Please try again later.", { status: 503 });
}
