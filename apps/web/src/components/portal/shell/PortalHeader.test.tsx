import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PortalHeader } from "./PortalHeader";

describe("PortalHeader", () => {
  it("renders the title and subtitle", () => {
    render(<PortalHeader title="Dashboard" subtitle="Adoption and release health at a glance." />);
    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByText("Adoption and release health at a glance.")).toBeInTheDocument();
  });

  it("renders a page's own primary action when given one", () => {
    render(<PortalHeader title="Admins" subtitle="Who can sign in." action={<button type="button">Invite admin</button>} />);
    expect(screen.getByRole("button", { name: "Invite admin" })).toBeInTheDocument();
  });

  it("renders no action slot when none is given", () => {
    const { container } = render(<PortalHeader title="Dashboard" subtitle="x" />);
    expect(container.querySelector("button")).not.toBeInTheDocument();
  });
});
