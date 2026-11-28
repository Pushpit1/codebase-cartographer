import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { JobsDrawer } from "./JobsDrawer";

describe("JobsDrawer", () => {
  it("renders entries when open and triggers toggle and clear callbacks", () => {
    const onToggle = vi.fn();
    const onClear = vi.fn();

    render(
      <JobsDrawer
        isOpen={true}
        onToggle={onToggle}
        onClear={onClear}
        entries={[
          {
            id: "1",
            timestamp: "12:00:00",
            kind: "scan",
            message: "POST /api/scan",
            detail: "/repo",
          },
        ]}
      />
    );

    expect(screen.getByText(/POST \/api\/scan/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /JOBS & LOGS/i }));
    expect(onToggle).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Clear/i }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
