import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Switch } from "./Switch";

describe("Switch", () => {
  it("has role=switch and is off by default", () => {
    render(<Switch label="Send invite email now" />);
    expect(screen.getByRole("switch", { name: "Send invite email now" })).not.toBeChecked();
  });

  it("renders on when checked=true", () => {
    render(<Switch label="Mandatory update" checked onChange={() => {}} />);
    expect(screen.getByRole("switch")).toBeChecked();
  });

  it("calls onChange with the new boolean value when toggled", async () => {
    const onChange = vi.fn();
    render(<Switch label="Mandatory update" checked={false} onChange={onChange} />);
    await userEvent.click(screen.getByRole("switch"));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("renders an optional description", () => {
    render(<Switch label="Mandatory update" description="Users must install this before continuing" />);
    expect(screen.getByText("Users must install this before continuing")).toBeInTheDocument();
  });
});
