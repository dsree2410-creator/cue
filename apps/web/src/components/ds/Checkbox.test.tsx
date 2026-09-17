import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Checkbox } from "./Checkbox";

describe("Checkbox", () => {
  it("renders unchecked by default with its label", () => {
    render(<Checkbox label="I accept the terms and privacy notice" />);
    expect(screen.getByRole("checkbox", { name: "I accept the terms and privacy notice" })).not.toBeChecked();
  });

  it("renders checked when checked=true", () => {
    render(<Checkbox label="Accept" checked onChange={() => {}} />);
    expect(screen.getByRole("checkbox")).toBeChecked();
  });

  it("calls onChange with the new boolean value when toggled", async () => {
    const onChange = vi.fn();
    render(<Checkbox label="Accept" checked={false} onChange={onChange} />);
    await userEvent.click(screen.getByRole("checkbox"));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("renders an optional description", () => {
    render(<Checkbox label="Accept" description="Required to continue" />);
    expect(screen.getByText("Required to continue")).toBeInTheDocument();
  });

  it("is disabled when disabled is set", () => {
    render(<Checkbox label="Accept" disabled />);
    expect(screen.getByRole("checkbox")).toBeDisabled();
  });
});
