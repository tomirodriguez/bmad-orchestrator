import { describe, test, expect } from "bun:test";
import { render } from "ink-testing-library";
import { SingleEpicView } from "@/ui/components/single-epic-view";
import type { PipelineState } from "@/ui/hooks/use-pipeline-state";

describe("SingleEpicView", () => {
	const baseState: PipelineState = {
		epicNumber: 2,
		stories: [],
		storiesCompleted: 0,
		totalStories: 3,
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

	test("renders StoryList with stories", () => {
		const state: PipelineState = {
			...baseState,
			stories: [
				{ key: "2-1-auth", title: "Auth", status: "done" },
				{ key: "2-2-login", title: "Login", status: "in-progress", currentPhase: "dev-story" },
			],
			currentStoryKey: "2-2-login",
		};

		const { lastFrame } = render(<SingleEpicView state={state} />);

		expect(lastFrame()).toContain("2-1-auth");
		expect(lastFrame()).toContain("2-2-login");
		expect(lastFrame()).toContain("Stories");
	});

	test("renders MetricsPanel with correct data", () => {
		const state: PipelineState = {
			...baseState,
			storiesCompleted: 2,
			totalStories: 5,
			currentPhase: "dev-story",
			totalCostUsd: 0.0234,
			durationMs: 754000, // legacy accumulated duration
			elapsedMs: 754000, // 754000ms = 12m 34s (used for display)
		};

		const { lastFrame } = render(<SingleEpicView state={state} />);

		expect(lastFrame()).toContain("2/5 stories");
		expect(lastFrame()).toContain("dev-story");
		expect(lastFrame()).toContain("$0.0234");
		expect(lastFrame()).toContain("12m 34s");
	});

	test("handles empty stories array", () => {
		const { lastFrame } = render(<SingleEpicView state={baseState} />);

		expect(lastFrame()).toContain("No stories loaded");
	});

	test("passes currentStoryKey to StoryList", () => {
		const state: PipelineState = {
			...baseState,
			stories: [
				{ key: "2-1-feature", title: "Feature", status: "in-progress", currentPhase: "create-story" },
			],
			currentStoryKey: "2-1-feature",
			currentPhase: "create-story",
		};

		const { lastFrame } = render(<SingleEpicView state={state} />);

		expect(lastFrame()).toContain("2-1-feature");
		expect(lastFrame()).toContain("create-story");
	});
});
