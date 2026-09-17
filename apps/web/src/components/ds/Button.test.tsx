import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button, type ButtonTone, type ButtonSize } from "./Button";

const TONES: ButtonTone[] = ["primary", "secondary", "accent", "danger", "outline", "ghost"];
const SIZES: ButtonSize[] = ["sm", "md", "lg"];

describe("Button", () => {
  it.each(TONES)("renders the %s tone with its visible text", (tone) => {
    render(<Button tone={tone}>Continue</Button>);
    expect(screen.getByRole("button", { name: "Continue" })).toBeInTheDocument();
  });

  it.each(SIZES)("applies the %s size class", (size) => {
    render(<Button size={size}>Continue</Button>);
    expect(screen.getByRole("button").className).toMatch(new RegExp(`size-${size}`));
  });

  it("calls onPress equivalent onClick when pressed", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Continue</Button>);
    await userEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("is disabled and does not fire onClick when disabled", async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Continue
      </Button>,
    );
    const button = screen.getByRole("button");
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("spans full width when fullWidth is set", () => {
    render(<Button fullWidth>Continue</Button>);
    expect(screen.getByRole("button").className).toMatch(/full-width/);
  });

  it("renders a leading and trailing icon when given", () => {
    const { container } = render(
      <Button icon="download" iconAfter="check">
        Continue
      </Button>,
    );
    expect(container.querySelectorAll("svg")).toHaveLength(2);
  });
});
