import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NeuroformLanding } from "./NeuroformLanding";

describe("NeuroformLanding", () => {
  it("renders Neuroform-style opening page, switches modules & tutor modes, and links to /workbench", () => {
    render(<NeuroformLanding />);

    expect(screen.getByText(/CODEBASE CARTOGRAPHER/i)).toBeTruthy();
    expect(screen.getAllByText(/YOUR CODEBASE/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/SYMBOL COVERAGE: 99.4%/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /002 \/\/ DIFF/i }));
    expect(screen.getByText(/WORKTREE SANDBOX/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /ADVANCED/i }));
    expect(screen.getByText(/Architecture Tradeoffs & Security/i)).toBeTruthy();

    const launchLinks = screen.getAllByRole("link", { name: /ENTER WORKBENCH/i });
    expect(launchLinks[0].getAttribute("href")).toBe("/workbench");
  });
});
