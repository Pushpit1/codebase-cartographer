import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EngineeringPanels } from "./EngineeringPanels";
import * as api from "../lib/api";

describe("EngineeringPanels", () => {
  it("runs Feature Lab plan and logs result", async () => {
    const spy = vi.spyOn(api, "planFeatureLab").mockResolvedValue({
      prompt: "Add rate limit",
      repo_path: "/repo",
      autonomy_mode: "APPROVAL_REQUIRED",
      affected_files: [{ path: "app/routes.py", relevance_score: 4, impact: "Direct candidate" }],
      related_tests: ["tests/test_routes.py"],
      approaches: [{ name: "Approach A", pros: "Safe", cons: "None" }],
      plan_steps: ["Step 1"],
      safety_note: "Read-only",
    });
    const onLog = vi.fn();

    render(
      <EngineeringPanels
        mode="feature-lab"
        activeRepoPath="/repo"
        onSelectFile={vi.fn()}
        onLog={onLog}
      />
    );

    fireEvent.change(screen.getByPlaceholderText(/Describe a feature/i), {
      target: { value: "Add rate limit" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Generate Plan/i }));

    await waitFor(() => {
      expect(screen.getByText("app/routes.py")).toBeTruthy();
    });
    expect(spy).toHaveBeenCalledWith("Add rate limit", "/repo");
    expect(onLog).toHaveBeenCalled();
  });

  it("runs Security scan and displays findings", async () => {
    vi.spyOn(api, "runSecurityScan").mockResolvedValue({
      repo_path: "/repo",
      scanned_files: 10,
      total_findings: 1,
      counts: { HIGH: 1, MEDIUM: 0, LOW: 0 },
      findings: [
        {
          id: "SEC-001",
          severity: "HIGH",
          category: "Secrets",
          file: "config.py",
          line: 4,
          title: "Hardcoded Secret Assignment",
          evidence: "API_KEY = '[REDACTED]'",
          remediation: "Use env vars",
          confidence: "90%",
        },
      ],
      coverage_note: "Static scan",
    });

    render(
      <EngineeringPanels
        mode="security"
        activeRepoPath="/repo"
        onSelectFile={vi.fn()}
        onLog={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Run Security Scan/i }));
    await waitFor(() => {
      expect(screen.getByText(/Hardcoded Secret Assignment/i)).toBeTruthy();
    });
  });
});
