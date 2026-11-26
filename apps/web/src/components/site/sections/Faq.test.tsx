import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Faq } from "./Faq";

describe("Faq", () => {
  it("starts with the first row open (W8 — matches the template's state = { open: 0 })", () => {
    render(<Faq />);
    const firstButton = screen.getByRole("button", { name: "What is CUE?" });
    expect(firstButton).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/A camera reads the space in front of you/)).toBeInTheDocument();
  });

  it("closes the open row and opens the clicked one (faqSingleOpen)", async () => {
    const user = userEvent.setup();
    render(<Faq />);
    const firstButton = screen.getByRole("button", { name: "What is CUE?" });
    const secondButton = screen.getByRole("button", { name: "How does CUE help users?" });

    await user.click(secondButton);

    expect(secondButton).toHaveAttribute("aria-expanded", "true");
    expect(firstButton).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(/A camera reads the space in front of you/)).not.toBeInTheDocument();
  });

  it("closes a row when its own question is clicked again", async () => {
    const user = userEvent.setup();
    render(<Faq />);
    const firstButton = screen.getByRole("button", { name: "What is CUE?" });

    await user.click(firstButton);

    expect(firstButton).toHaveAttribute("aria-expanded", "false");
  });
});
