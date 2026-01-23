import { describe, test, expect } from "bun:test";
import { render } from "ink-testing-library";
import App from "@/ui/app";
import type { PipelineState } from "@/ui/hooks/use-pipeline-state";

describe("App", () => {
	const mockOnExit = () => {};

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

	test("renders SingleEpicView when epicNumber is set", () => {
		const state: PipelineState = {
			...baseState,
			epicNumber: 2,
			stories: [
				{ key: "2-1-auth", title: "Auth", status: "done" },
				{ key: "2-2-login", title: "Login", status: "in-progress", currentPhase: "dev-story" },
			],
			totalStories: 3,
		};

		const { lastFrame } = render(
			<App state={state} onExit={mockOnExit} />,
		);

		// Should show epic header
		expect(lastFrame()).toContain("Epic 2");
		// Should show Stories header from StoryList component
		expect(lastFrame()).toContain("Stories");
		// Should show story keys
		expect(lastFrame()).toContain("2-1-auth");
		expect(lastFrame()).toContain("2-2-login");
	});

	test("renders AllEpicsView when epicNumber is null", () => {
		const state: PipelineState = {
			...baseState,
			epicNumber: null,
			epics: [
				{ epicNumber: 1, title: "Setup", storiesTotal: 3, storiesCompleted: 3 },
				{ epicNumber: 2, title: "Auth", storiesTotal: 4, storiesCompleted: 1 },
			],
		};

		const { lastFrame } = render(
			<App state={state} onExit={mockOnExit} />,
		);

		// Should show All Epics header
		expect(lastFrame()).toContain("All Epics");
		// Should show epic progress bars
		expect(lastFrame()).toContain("Epic 1");
		expect(lastFrame()).toContain("Epic 2");
		// Should show progress percentages
		expect(lastFrame()).toContain("100%");
		expect(lastFrame()).toContain("25%");
	});

	test("Dashboard shows correct header for single epic mode", () => {
		const state: PipelineState = {
			...baseState,
			epicNumber: 5,
		};

		const { lastFrame } = render(
			<App state={state} onExit={mockOnExit} />,
		);

		expect(lastFrame()).toContain("BMAD Orchestrator - Epic 5");
	});

	test("Dashboard shows correct header for all epics mode", () => {
		const state: PipelineState = {
			...baseState,
			epicNumber: null,
		};

		const { lastFrame } = render(
			<App state={state} onExit={mockOnExit} />,
		);

		expect(lastFrame()).toContain("BMAD Orchestrator - All Epics");
	});

	test("StatusBar is shown for both modes", () => {
		const singleEpicState: PipelineState = {
			...baseState,
			epicNumber: 1,
			isPaused: false,
		};

		const { lastFrame: singleEpicFrame } = render(
			<App state={singleEpicState} onExit={mockOnExit} />,
		);

		expect(singleEpicFrame()).toContain("[P]");
		expect(singleEpicFrame()).toContain("[Q]");

		const allEpicsState: PipelineState = {
			...baseState,
			epicNumber: null,
			isPaused: true,
		};

		const { lastFrame: allEpicsFrame } = render(
			<App state={allEpicsState} onExit={mockOnExit} />,
		);

		expect(allEpicsFrame()).toContain("[R]");
	});
});
