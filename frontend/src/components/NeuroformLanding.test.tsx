import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NeuroformLanding } from "./NeuroformLanding";

describe("NeuroformLanding", () => {
  it("renders Neuroform-style opening page, switches modules, and links to /workbench", () => {
    render(<NeuroformLanding />);

    // Brand text is split across two elements (CARTOGRAPHER + ® superscript)
    expect(screen.getByText(/CARTOGRAPHER/i)).toBeTruthy();
    expect(screen.getByText(/CODEBASE LAYERED/i)).toBeTruthy();
    expect(screen.getByText(/STRUCTURAL GRAPH/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /LAB/i }));
    expect(screen.getByText(/FEATURE LAB/i)).toBeTruthy();

    const launchLink = screen.getByRole("link", { name: /LAUNCH WORKBENCH/i });
    expect(launchLink.getAttribute("href")).toBe("/workbench");
  });
});
