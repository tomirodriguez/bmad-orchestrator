import { describe, test, expect } from "bun:test";
import { render } from "ink-testing-library";
import { AllEpicsView } from "@/ui/components/all-epics-view";
import type { PipelineState, EpicState } from "@/ui/hooks/use-pipeline-state";

describe("AllEpicsView", () => {
	const baseState: PipelineState = {
		epicNumber: null,
		stories: [],
		storiesCompleted: 0,
		totalStories: 0,
		currentStoryKey: null,
		currentPhase: null,
		isPaused: false,
		totalCostUsd: 0,
		durationMs: 0,
		epics: [],
		startedAt: null,
		isComplete: false,
		elapsedMs: 0,
	};

	test("renders EpicProgress for each epic", () => {
		const epics: EpicState[] = [
			{ epicNumber: 1, title: "Project Setup", storiesTotal: 4, storiesCompleted: 4 },
			{ epicNumber: 2, title: "Authentication", storiesTotal: 5, storiesCompleted: 2 },
			{ epicNumber: 3, title: "Dashboard", storiesTotal: 6, storiesCompleted: 0 },
		];

		const state: PipelineState = {
			...baseState,
			epics,
		};

		const { lastFrame } = render(<AllEpicsView state={state} />);

		expect(lastFrame()).toContain("Epic 1");
		expect(lastFrame()).toContain("Epic 2");
		expect(lastFrame()).toContain("Epic 3");
		expect(lastFrame()).toContain("Project Setup");
		expect(lastFrame()).toContain("Authentication");
		expect(lastFrame()).toContain("Dashboard");
	});

	test("shows 'No epics loaded' when empty", () => {
		const { lastFrame } = render(<AllEpicsView state={baseState} />);

		expect(lastFrame()).toContain("No epics loaded");
	});

	test("calculates total stories across all epics", () => {
		const epics: EpicState[] = [
			{ epicNumber: 1, title: "Epic 1", storiesTotal: 4, storiesCompleted: 4 },
			{ epicNumber: 2, title: "Epic 2", storiesTotal: 5, storiesCompleted: 2 },
		];

		const state: PipelineState = {
			...baseState,
			epics,
		};

		const { lastFrame } = render(<AllEpicsView state={state} />);

		// Total: 6 completed out of 9 total
		expect(lastFrame()).toContain("6/9 stories");
	});

	test("shows current story info when active", () => {
		const state: PipelineState = {
			...baseState,
			epics: [
				{ epicNumber: 2, title: "Auth", storiesTotal: 5, storiesCompleted: 1 },
			],
			currentStoryKey: "2-3-session",
			currentPhase: "dev-story",
		};

		const { lastFrame } = render(<AllEpicsView state={state} />);

		expect(lastFrame()).toContain("Current:");
		expect(lastFrame()).toContain("Epic 2");
		expect(lastFrame()).toContain("2-3-session");
		expect(lastFrame()).toContain("dev-story");
	});

	test("does not show current line when no active story", () => {
		const state: PipelineState = {
			...baseState,
			epics: [
				{ epicNumber: 1, title: "Setup", storiesTotal: 3, storiesCompleted: 3 },
			],
			currentStoryKey: null,
		};

		const { lastFrame } = render(<AllEpicsView state={state} />);

		expect(lastFrame()).not.toContain("Current:");
	});

	test("MetricsPanel shows aggregated totals", () => {
		const epics: EpicState[] = [
			{ epicNumber: 1, title: "Epic 1", storiesTotal: 3, storiesCompleted: 3 },
			{ epicNumber: 2, title: "Epic 2", storiesTotal: 4, storiesCompleted: 1 },
		];

		const state: PipelineState = {
			...baseState,
			epics,
			totalCostUsd: 0.1234,
			durationMs: 120000,
			elapsedMs: 120000, // used for display
			currentPhase: "code-review",
		};

		const { lastFrame } = render(<AllEpicsView state={state} />);

		expect(lastFrame()).toContain("$0.1234");
		expect(lastFrame()).toContain("2m 0s");
		expect(lastFrame()).toContain("code-review");
	});

	test("handles malformed currentStoryKey gracefully (no epic number)", () => {
		const state: PipelineState = {
			...baseState,
			epics: [
				{ epicNumber: 1, title: "Setup", storiesTotal: 3, storiesCompleted: 1 },
			],
			currentStoryKey: "invalid-key-format",
			currentPhase: "dev-story",
		};

		const { lastFrame } = render(<AllEpicsView state={state} />);

		// Should still show current story info but with null epic (displays as "Epic null")
		// After the fix, it should handle this gracefully without showing NaN
		expect(lastFrame()).toContain("Current:");
		expect(lastFrame()).toContain("invalid-key-format");
		expect(lastFrame()).not.toContain("NaN");
	});

	test("handles empty currentStoryKey split gracefully", () => {
		const state: PipelineState = {
			...baseState,
			epics: [
				{ epicNumber: 1, title: "Setup", storiesTotal: 2, storiesCompleted: 0 },
			],
			currentStoryKey: "-missing-epic-number",
			currentPhase: "create-story",
		};

		const { lastFrame } = render(<AllEpicsView state={state} />);

		expect(lastFrame()).toContain("Current:");
		expect(lastFrame()).not.toContain("NaN");
	});
});
