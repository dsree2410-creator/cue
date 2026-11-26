import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { formatBytes } from "@cue/shared";

function Hello() {
  return <p>Hello Cue</p>;
}

describe("test harness smoke test", () => {
  it("renders with React Testing Library", () => {
    render(<Hello />);
    expect(screen.getByText("Hello Cue")).toBeInTheDocument();
  });

  it("resolves @cue/shared through the workspace alias", () => {
    expect(formatBytes(1024)).toBe("1.0 KB");
  });
});
