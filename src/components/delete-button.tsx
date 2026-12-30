import { SubmitButton } from "./submit-button";

/**
 * Two-step delete without a browser confirm(): the first click reveals the real button.
 * On phones the confirmation sits at the foot of the screen, so it's never cut off.
 * On wider screens it lines up with the side of the button given by `align`.
 */
export function DeleteButton({ action, label = "Delete", align = "right" }: { action: () => Promise<void>; label?: string; align?: "left" | "right" }) {
  return (
    <details className="group relative">
      <summary className="cursor-pointer list-none text-sm font-medium text-red-700 hover:underline">{label}</summary>
      <form action={action} className={`fixed inset-x-4 bottom-4 z-30 rounded-md sm:absolute sm:inset-x-auto sm:bottom-auto sm:mt-2 sm:w-64 ${align === "left" ? "sm:left-0" : "sm:right-0"} border border-stone-200 bg-white p-3 shadow-lg`}>
        <p className="mb-3 text-sm text-stone-700">This can&apos;t be undone.</p>
        <SubmitButton variant="danger" pendingText="Deleting…">
          Yes, delete
        </SubmitButton>
      </form>
    </details>
  );
}
