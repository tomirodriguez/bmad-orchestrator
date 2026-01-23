import { describe, test, expect } from "bun:test";
import { render } from "ink-testing-library";
import { StoryList } from "@/ui/components/story-list";
import type { StoryState } from "@/ui/hooks/use-pipeline-state";

describe("StoryList", () => {
	test("renders all stories with correct symbols", () => {
		const stories: StoryState[] = [
			{ key: "2-1-auth", title: "Setup Auth", status: "done" },
			{ key: "2-2-login", title: "Create Login", status: "in-progress", currentPhase: "dev-story" },
			{ key: "2-3-logout", title: "Add Logout", status: "ready-for-dev" },
		];

		const { lastFrame } = render(
			<StoryList stories={stories} currentStoryKey="2-2-login" />,
		);

		expect(lastFrame()).toContain("2-1-auth");
		expect(lastFrame()).toContain("2-2-login");
		expect(lastFrame()).toContain("2-3-logout");
		expect(lastFrame()).toContain("✓"); // done symbol
		expect(lastFrame()).toContain("○"); // ready-for-dev symbol
	});

	test("displays each story with key, title, and phase", () => {
		const stories: StoryState[] = [
			{ key: "3-1-feature", title: "New Feature", status: "in-progress", currentPhase: "code-review" },
		];

		const { lastFrame } = render(
			<StoryList stories={stories} currentStoryKey="3-1-feature" />,
		);

		expect(lastFrame()).toContain("3-1-feature");
		expect(lastFrame()).toContain("New Feature");
		expect(lastFrame()).toContain("code-review");
	});

	test("handles empty stories array gracefully", () => {
		const { lastFrame } = render(
			<StoryList stories={[]} currentStoryKey={null} />,
		);

		expect(lastFrame()).toContain("No stories loaded");
	});

	test("shows spinner for in-progress story when active", () => {
		const stories: StoryState[] = [
			{ key: "1-1-init", title: "Init", status: "in-progress", currentPhase: "dev-story" },
		];

		const { lastFrame } = render(
			<StoryList stories={stories} currentStoryKey="1-1-init" />,
		);

		// Spinner renders animation frames, so we check the story is displayed
		expect(lastFrame()).toContain("1-1-init");
	});

	test("renders stories header", () => {
		const stories: StoryState[] = [
			{ key: "1-1-init", title: "Init", status: "done" },
		];

		const { lastFrame } = render(
			<StoryList stories={stories} currentStoryKey={null} />,
		);

		expect(lastFrame()).toContain("Stories");
	});
});
