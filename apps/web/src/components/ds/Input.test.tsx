import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Input } from "./Input";

describe("Input", () => {
  it("associates the label with the input via htmlFor/id", () => {
    render(<Input label="Email" />);
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });

  it("shows the hint when there's no error", () => {
    render(<Input label="Destination" hint="Say or type a place" />);
    expect(screen.getByText("Say or type a place")).toBeInTheDocument();
    expect(screen.getByLabelText("Destination")).toHaveAttribute("aria-invalid", "false");
  });

  it("shows the error instead of the hint, and marks aria-invalid", () => {
    render(<Input label="Email" hint="you@example.com" error="Enter a valid email address." />);
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.queryByText("you@example.com")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  });

  it("renders a leading icon when given", () => {
    const { container } = render(<Input label="Destination" icon="search" />);
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("forwards typing to onChange", async () => {
    const onChange = vi.fn();
    render(<Input label="Your name" onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("Your name"), "Asha");
    expect(onChange).toHaveBeenCalledTimes(4);
  });
});
