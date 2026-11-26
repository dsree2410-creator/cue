import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { StatusAlert, type StatusAlertTone } from "./StatusAlert";

const TONES: StatusAlertTone[] = ["danger", "warning", "safe", "info"];

describe("StatusAlert", () => {
  it.each(TONES)("renders the %s tone with title and detail text", (tone) => {
    render(<StatusAlert tone={tone} title="Obstacle Ahead" detail="Chair, 2 meters." />);
    expect(screen.getByText("Obstacle Ahead")).toBeInTheDocument();
    expect(screen.getByText("Chair, 2 meters.")).toBeInTheDocument();
  });

  it("uses role=alert for the danger tone and role=status otherwise", () => {
    const { rerender } = render(<StatusAlert tone="danger" title="Obstacle Ahead" />);
    expect(screen.getByRole("alert")).toBeInTheDocument();

    rerender(<StatusAlert tone="info" title="All clear" />);
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders as a real button and fires onClick when interactive", async () => {
    const onClick = vi.fn();
    render(<StatusAlert title="Tap me" onClick={onClick} />);
    const button = screen.getByRole("button", { name: /Tap me/ });
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("hides both the tone icon and the chevron from the accessibility tree", () => {
    const { container } = render(<StatusAlert title="Row" onClick={() => {}} />);
    const hiddenIcons = container.querySelectorAll('svg[aria-hidden="true"]');
    expect(hiddenIcons).toHaveLength(2);
  });

  it("omits the chevron entirely when chevron is false", () => {
    const { container } = render(<StatusAlert title="Row" chevron={false} />);
    expect(container.querySelectorAll("svg")).toHaveLength(1);
  });
});
