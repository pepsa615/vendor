import type { ReactNode } from "react";
export function FormField({
  label,
  error,
  as = "label",
  children,
}: {
  label: string;
  error?: string;
  /**
   * Use "div" when the children are interactive controls that are not a
   * single labelable field (bank pickers, choice buttons, search lists).
   * Nesting buttons/inputs inside a <label> is invalid HTML: on mobile
   * browsers a tap forwards label activation to the first labelable
   * descendant, which can dismiss an enclosing modal and wipe the form.
   */
  as?: "label" | "div";
  children: ReactNode;
}) {
  const content = (
    <>
      {label}
      <span className="mt-1 block">{children}</span>
      {error && (
        <span className="mt-1 block text-xs text-red-700" role="alert">
          {error}
        </span>
      )}
    </>
  );
  if (as === "div")
    return (
      <div
        className="block text-sm font-medium"
        role="group"
        aria-label={label}
      >
        {content}
      </div>
    );
  return <label className="block text-sm font-medium">{content}</label>;
}
