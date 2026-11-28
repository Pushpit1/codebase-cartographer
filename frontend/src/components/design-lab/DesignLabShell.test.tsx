import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DesignLabShell } from "./DesignLabShell";
import { DESIGN_PRESETS_30 } from "./presets30";

describe("DesignLabShell", () => {
  it("renders all 30 presets in the gallery and opens a live 3D workspace preview", () => {
    render(<DesignLabShell />);

    expect(DESIGN_PRESETS_30.length).toBe(30);
    expect(screen.getByText(/30 Interactive 3D & Animated Previews/i)).toBeTruthy();
    expect(screen.getByText("Neuroform Halftone HUD")).toBeTruthy();
    expect(screen.getByText("Titanium Aerospace")).toBeTruthy();

    // Open preset #01 Neuroform Halftone HUD -> lands on Public 3D Website first
    fireEvent.click(screen.getByText("Neuroform Halftone HUD"));
    expect(screen.getByText(/CODEBASE LAYERED INTELLIGENCE/i)).toBeTruthy();

    // Launch Worklab from the public 3D website
    fireEvent.click(screen.getAllByRole("button", { name: /Launch Worklab/i })[0]);
    expect(screen.getByText(/3D Architecture & Dependency Canvas/i)).toBeTruthy();

    // Navigate to Feature Lab inside the Worklab
    fireEvent.click(screen.getByRole("button", { name: /Feature Lab/i }));
    expect(screen.getByText(/Feature Lab — Change Planner/i)).toBeTruthy();
  });
});
