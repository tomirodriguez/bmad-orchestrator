import { describe, test, expect } from "bun:test";
import { render } from "ink-testing-library";
import { Text } from "ink";
import { Dashboard } from "@/ui/components/dashboard";

describe("Dashboard", () => {
	test("renders epic number in header when provided", () => {
		const { lastFrame } = render(
			<Dashboard epicNumber={2}>
				<Text>Child content</Text>
			</Dashboard>,
		);

		expect(lastFrame()).toContain("BMAD Orchestrator");
		expect(lastFrame()).toContain("Epic 2");
	});

	test("renders 'All Epics' when epicNumber is null", () => {
		const { lastFrame } = render(
			<Dashboard epicNumber={null}>
				<Text>Child content</Text>
			</Dashboard>,
		);

		expect(lastFrame()).toContain("BMAD Orchestrator");
		expect(lastFrame()).toContain("All Epics");
	});

	test("renders children components", () => {
		const { lastFrame } = render(
			<Dashboard epicNumber={1}>
				<Text>Test child content</Text>
			</Dashboard>,
		);

		expect(lastFrame()).toContain("Test child content");
	});
});
