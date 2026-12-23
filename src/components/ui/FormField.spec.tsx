import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FormField } from "./FormField.tsx";

describe("FormField", () => {
  it("wraps a single field in a label by default", () => {
    render(
      <FormField label="Account number">
        <input />
      </FormField>,
    );
    expect(screen.getByLabelText(/Account number/)).toBeInTheDocument();
  });

  it('as="div" does not nest interactive controls inside a label', async () => {
    const onSelect = vi.fn();
    const { container } = render(
      <FormField label="Bank" as="div">
        <input aria-label="Search banks" />
        <button type="button" onClick={onSelect}>
          Access Bank
        </button>
      </FormField>,
    );
    // Regression: buttons inside a <label> forward tap activation to the
    // first labelable descendant on mobile, dismissing the transfer modal.
    expect(container.querySelector("label")).toBeNull();
    expect(screen.getByRole("group", { name: "Bank" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Access Bank" }));
    expect(onSelect).toHaveBeenCalledOnce();
  });
});
