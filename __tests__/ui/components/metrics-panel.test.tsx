import { describe, test, expect } from "bun:test";
import { render } from "ink-testing-library";
import { MetricsPanel } from "@/ui/components/metrics-panel";

describe("MetricsPanel", () => {
	test("displays correct story count", () => {
		const { lastFrame } = render(
			<MetricsPanel
				storiesCompleted={2}
				totalStories={5}
				currentPhase="dev-story"
				totalCostUsd={0.0234}
				durationMs={754000}
			/>,
		);

		expect(lastFrame()).toContain("2/5 stories");
	});

	test("formats duration correctly as Xm Ys", () => {
		const { lastFrame } = render(
			<MetricsPanel
				storiesCompleted={1}
				totalStories={3}
				currentPhase="create-story"
				totalCostUsd={0.01}
				durationMs={754000} // 12m 34s
			/>,
		);

		expect(lastFrame()).toContain("12m 34s");
	});

	test("formats cost with 4 decimals as USD", () => {
		const { lastFrame } = render(
			<MetricsPanel
				storiesCompleted={3}
				totalStories={3}
				currentPhase={null}
				totalCostUsd={0.0234}
				durationMs={60000}
			/>,
		);

		expect(lastFrame()).toContain("$0.0234");
	});

	test("shows current phase", () => {
		const { lastFrame } = render(
			<MetricsPanel
				storiesCompleted={1}
				totalStories={5}
				currentPhase="code-review"
				totalCostUsd={0.05}
				durationMs={120000}
			/>,
		);

		expect(lastFrame()).toContain("code-review");
	});

	test("shows idle when currentPhase is null", () => {
		const { lastFrame } = render(
			<MetricsPanel
				storiesCompleted={0}
				totalStories={5}
				currentPhase={null}
				totalCostUsd={0}
				durationMs={0}
			/>,
		);

		expect(lastFrame()).toContain("idle");
	});

	test("handles zero duration", () => {
		const { lastFrame } = render(
			<MetricsPanel
				storiesCompleted={0}
				totalStories={3}
				currentPhase="create-story"
				totalCostUsd={0}
				durationMs={0}
			/>,
		);

		expect(lastFrame()).toContain("0m 0s");
	});
});
