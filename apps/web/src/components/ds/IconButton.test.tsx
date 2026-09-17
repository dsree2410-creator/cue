import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { IconButton, type IconButtonTone } from "./IconButton";

const TONES: IconButtonTone[] = ["plain", "soft", "solid", "teal", "inverse"];

describe("IconButton", () => {
  it.each(TONES)("renders the %s tone with an accessible name from label", (tone) => {
    render(<IconButton tone={tone} icon="menu" label="Open menu" />);
    expect(screen.getByRole("button", { name: "Open menu" })).toBeInTheDocument();
  });

  it("fires onClick when pressed", async () => {
    const onClick = vi.fn();
    render(<IconButton icon="menu" label="Open menu" onClick={onClick} />);
    await userEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("carries the label as a native title tooltip too", () => {
    render(<IconButton icon="x" label="Close" />);
    expect(screen.getByRole("button")).toHaveAttribute("title", "Close");
  });
});
