import { describe, test, expect } from "bun:test";
import { render } from "ink-testing-library";
import { EpicProgress } from "@/ui/components/epic-progress";

describe("EpicProgress", () => {
	test("displays epic number and title", () => {
		const { lastFrame } = render(
			<EpicProgress
				epicNumber={2}
				title="Authentication"
				storiesCompleted={3}
				storiesTotal={6}
			/>,
		);

		expect(lastFrame()).toContain("Epic 2");
		expect(lastFrame()).toContain("Authentication");
	});

	test("calculates correct percentage for partial completion", () => {
		const { lastFrame } = render(
			<EpicProgress
				epicNumber={1}
				title="Setup"
				storiesCompleted={3}
				storiesTotal={6}
			/>,
		);

		expect(lastFrame()).toContain("50%");
	});

	test("shows 100% for fully completed epic", () => {
		const { lastFrame } = render(
			<EpicProgress
				epicNumber={1}
				title="Project Setup"
				storiesCompleted={4}
				storiesTotal={4}
			/>,
		);

		expect(lastFrame()).toContain("100%");
	});

	test("shows 0% for epic with no completed stories", () => {
		const { lastFrame } = render(
			<EpicProgress
				epicNumber={3}
				title="Dashboard"
				storiesCompleted={0}
				storiesTotal={5}
			/>,
		);

		expect(lastFrame()).toContain("0%");
	});

	test("handles zero stories gracefully", () => {
		const { lastFrame } = render(
			<EpicProgress
				epicNumber={4}
				title="Empty Epic"
				storiesCompleted={0}
				storiesTotal={0}
			/>,
		);

		expect(lastFrame()).toContain("0%");
		expect(lastFrame()).toContain("Epic 4");
	});

	test("displays progress bar with filled and empty sections", () => {
		const { lastFrame } = render(
			<EpicProgress
				epicNumber={2}
				title="Auth"
				storiesCompleted={5}
				storiesTotal={10}
			/>,
		);

		// 50% completion should show filled and empty characters
		expect(lastFrame()).toContain("[");
		expect(lastFrame()).toContain("]");
		expect(lastFrame()).toContain("█"); // filled
		expect(lastFrame()).toContain("░"); // empty
	});

	test("truncates long titles", () => {
		const { lastFrame } = render(
			<EpicProgress
				epicNumber={1}
				title="This is a very long epic title that should be truncated"
				storiesCompleted={2}
				storiesTotal={4}
			/>,
		);

		// Should contain truncated version with ellipsis
		expect(lastFrame()).toContain("Epic 1");
		expect(lastFrame()).toContain("…");
	});
});
