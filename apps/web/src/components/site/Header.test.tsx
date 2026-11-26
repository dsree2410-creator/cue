import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Header } from "./Header";

// The menu button is only `display`-visible under a max-width media query
// (mobile); jsdom never evaluates @media rules for computed style, so the
// unconditional `display: none` base rule always applies here. Per the
// accname spec, a hidden element's accessible name computes as empty
// regardless of its aria-label, so `hidden: true` alone isn't enough —
// this queries by role only (Header renders exactly one button). Real
// visibility and its accessible name were already verified against actual
// Chromium (see the Playwright check in docs/phase-3-report.md); this
// test exists to cover the open/close/focus logic itself.
function getMenuButton() {
  return screen.getByRole("button", { hidden: true });
}

describe("Header", () => {
  it("renders the wordmark and nav links", () => {
    render(<Header />);
    expect(screen.getByText("Cue")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "About" })).toHaveAttribute("href", "#about");
    expect(screen.getByRole("link", { name: "Features" })).toHaveAttribute("href", "#features");
    expect(screen.getByRole("link", { name: "How it works" })).toHaveAttribute("href", "#how");
    expect(screen.getByRole("link", { name: "FAQ" })).toHaveAttribute("href", "#faq");
  });

  it("toggles the mobile nav open and closed via the menu button", async () => {
    const user = userEvent.setup();
    render(<Header />);
    const menuButton = getMenuButton();
    expect(menuButton).toHaveAttribute("aria-expanded", "false");

    await user.click(menuButton);
    expect(menuButton).toHaveAttribute("aria-expanded", "true");

    await user.click(menuButton);
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
  });

  it("closes the nav and returns focus to the menu button on Escape", async () => {
    const user = userEvent.setup();
    render(<Header />);
    const menuButton = getMenuButton();

    await user.click(menuButton);
    expect(menuButton).toHaveAttribute("aria-expanded", "true");

    await user.keyboard("{Escape}");
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
    expect(menuButton).toHaveFocus();
  });

  it("closes the nav when a link is clicked", async () => {
    const user = userEvent.setup();
    render(<Header />);
    const menuButton = getMenuButton();

    await user.click(menuButton);
    await user.click(screen.getByRole("link", { name: "About" }));
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
  });
});
