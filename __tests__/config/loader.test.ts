import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import path from "node:path";
import { loadConfig, loadConfigFile, CONFIG_FILE_NAME } from "@/config/loader";
import { OrchestratorError } from "@/errors";
import { log } from "@/logger";
import { DEFAULT_CONFIG_FILE } from "@/config/schema";

const fixturesDir = path.join(import.meta.dir, "..", "fixtures");

describe("loadConfig", () => {
	let debugSpy: ReturnType<typeof spyOn>;

	beforeEach(() => {
		debugSpy = spyOn(log, "debug");
	});

	afterEach(() => {
		debugSpy.mockRestore();
	});

	describe("with no path provided", () => {
		test("returns defaults when no path provided", async () => {
			const config = await loadConfig();
			expect(config.epicNumber).toBe(1);
			expect(config.verbose).toBe(false);
			expect(config.onError).toBe("abort");
			expect(config.fromStory).toBeUndefined();
			expect(config.withEpicPrep).toBeUndefined();
		});

		test("logs debug message about using defaults", async () => {
			await loadConfig(undefined, true);
			expect(debugSpy).toHaveBeenCalledWith(
				"Using default configuration",
				true,
			);
		});
	});

	describe("with valid config file", () => {
		test("loads config from YAML file", async () => {
			const configPath = path.join(fixturesDir, "test-config.yaml");
			const config = await loadConfig(configPath);

			expect(config.epicNumber).toBe(3);
			expect(config.verbose).toBe(true);
			expect(config.onError).toBe("retry");
			expect(config.fromStory).toBe("1-2");
			expect(config.withEpicPrep).toBe(false);
		});

		test("logs debug messages when loading from file", async () => {
			const configPath = path.join(fixturesDir, "test-config.yaml");
			await loadConfig(configPath, true);

			expect(debugSpy).toHaveBeenCalledWith(
				expect.stringContaining("Loading config from"),
				true,
			);
			expect(debugSpy).toHaveBeenCalledWith(
				expect.stringContaining("Config loaded successfully"),
				true,
			);
		});
	});

	describe("with invalid config file", () => {
		test("throws CONFIG_INVALID for non-existent file", async () => {
			const configPath = "/non/existent/path/config.yaml";

			try {
				await loadConfig(configPath);
				throw new Error("Expected loadConfig to throw but it did not");
			} catch (err) {
				if (!(err instanceof OrchestratorError)) throw err;
				expect(err.code).toBe("CONFIG_INVALID");
				expect(err.message).toContain("Config file not found");
				expect(err.context?.path).toBe(configPath);
			}
		});

		test("throws CONFIG_INVALID for invalid schema", async () => {
			const configPath = path.join(fixturesDir, "invalid-config.yaml");

			try {
				await loadConfig(configPath);
				throw new Error("Expected loadConfig to throw but it did not");
			} catch (err) {
				if (!(err instanceof OrchestratorError)) throw err;
				expect(err.code).toBe("CONFIG_INVALID");
				expect(err.message).toBe("Config validation failed");
				expect(err.context?.path).toBe(configPath);
				expect(err.context?.issues).toBeDefined();
			}
		});

		test("throws CONFIG_INVALID for malformed YAML", async () => {
			const configPath = path.join(fixturesDir, "malformed-config.yaml");

			try {
				await loadConfig(configPath);
				throw new Error("Expected loadConfig to throw but it did not");
			} catch (err) {
				if (!(err instanceof OrchestratorError)) throw err;
				expect(err.code).toBe("CONFIG_INVALID");
				expect(err.context?.path).toBe(configPath);
			}
		});
	});

	describe("verbose parameter", () => {
		test("passes verbose=false to debug by default", async () => {
			await loadConfig();
			expect(debugSpy).toHaveBeenCalledWith(
				"Using default configuration",
				false,
			);
		});

		test("passes verbose=true when specified", async () => {
			await loadConfig(undefined, true);
			expect(debugSpy).toHaveBeenCalledWith(
				"Using default configuration",
				true,
			);
		});
	});
});

describe("loadConfig error handling", () => {
	test("OrchestratorError is catchable and inspectable", async () => {
		let caughtError: OrchestratorError | null = null;

		try {
			await loadConfig("/non/existent/path.yaml");
		} catch (err) {
			if (err instanceof OrchestratorError) {
				caughtError = err;
			}
		}

		expect(caughtError).not.toBeNull();
		expect(caughtError?.code).toBe("CONFIG_INVALID");
		expect(caughtError?.name).toBe("OrchestratorError");
	});
});

// Tests for loadConfigFile (Story 9.2)
describe("loadConfigFile", () => {
	let debugSpy: ReturnType<typeof spyOn>;
	const testDir = path.join(import.meta.dir, "..", "fixtures", "config-file-test");

	beforeEach(async () => {
		debugSpy = spyOn(log, "debug");
		// Ensure test directory exists
		await Bun.$`mkdir -p ${testDir}`.quiet();
	});

	afterEach(async () => {
		debugSpy.mockRestore();
		// Clean up test config files
		await Bun.$`rm -rf ${testDir}`.quiet();
	});

	describe("CONFIG_FILE_NAME constant", () => {
		test("constant equals bmad-orchestrator.config.json", () => {
			expect(CONFIG_FILE_NAME).toBe("bmad-orchestrator.config.json");
		});
	});

	describe("when config file does not exist (AC: 2)", () => {
		test("returns DEFAULT_CONFIG_FILE when file doesn't exist", async () => {
			const config = await loadConfigFile(false, () => testDir);

			expect(config).toEqual(DEFAULT_CONFIG_FILE);
		});

		test("logs debug message about using defaults", async () => {
			await loadConfigFile(true, () => testDir);

			expect(debugSpy).toHaveBeenCalledWith(
				"No config file found, using defaults",
				true,
			);
		});
	});

	describe("when config file exists with valid JSON (AC: 4)", () => {
		test("returns parsed config merged with defaults", async () => {
			const configPath = path.join(testDir, CONFIG_FILE_NAME);
			await Bun.write(configPath, JSON.stringify({ epic: 5, verbose: true }));

			const config = await loadConfigFile(false, () => testDir);

			expect(config.epic).toBe(5);
			expect(config.verbose).toBe(true);
			// Defaults should be applied for missing fields
			expect(config.onError).toBe("abort");
			expect(config.autoCommit).toBe(true);
			expect(config.resume).toBe(false);
			expect(config.fromStory).toBeNull();
		});

		test("logs debug message about loading from file", async () => {
			const configPath = path.join(testDir, CONFIG_FILE_NAME);
			await Bun.write(configPath, JSON.stringify({ epic: 3 }));

			await loadConfigFile(true, () => testDir);

			expect(debugSpy).toHaveBeenCalledWith(
				"Loading config from bmad-orchestrator.config.json",
				true,
			);
		});
	});

	describe("when config file contains invalid JSON (AC: 3)", () => {
		test("throws CONFIG_PARSE_ERROR for malformed JSON", async () => {
			const configPath = path.join(testDir, CONFIG_FILE_NAME);
			await Bun.write(configPath, "{ invalid json :");

			try {
				await loadConfigFile(false, () => testDir);
				throw new Error("Expected loadConfigFile to throw but it did not");
			} catch (err) {
				if (!(err instanceof OrchestratorError)) throw err;
				expect(err.code).toBe("CONFIG_PARSE_ERROR");
				expect(err.message).toContain("Failed to parse config file");
			}
		});
	});

	describe("when config file contains valid JSON but invalid schema", () => {
		test("throws CONFIG_INVALID for invalid schema values", async () => {
			const configPath = path.join(testDir, CONFIG_FILE_NAME);
			await Bun.write(configPath, JSON.stringify({ epic: "not-a-number" }));

			try {
				await loadConfigFile(false, () => testDir);
				throw new Error("Expected loadConfigFile to throw but it did not");
			} catch (err) {
				if (!(err instanceof OrchestratorError)) throw err;
				expect(err.code).toBe("CONFIG_INVALID");
			}
		});

		test("throws CONFIG_INVALID for invalid onError value", async () => {
			const configPath = path.join(testDir, CONFIG_FILE_NAME);
			await Bun.write(configPath, JSON.stringify({ onError: "invalid-mode" }));

			try {
				await loadConfigFile(false, () => testDir);
				throw new Error("Expected loadConfigFile to throw but it did not");
			} catch (err) {
				if (!(err instanceof OrchestratorError)) throw err;
				expect(err.code).toBe("CONFIG_INVALID");
			}
		});
	});

	describe("when config file has partial config (AC: 5)", () => {
		test("merges partial config with defaults correctly", async () => {
			const configPath = path.join(testDir, CONFIG_FILE_NAME);
			await Bun.write(configPath, JSON.stringify({ autoCommit: false }));

			const config = await loadConfigFile(false, () => testDir);

			expect(config.autoCommit).toBe(false);
			// All other fields should use defaults
			expect(config.epic).toBeNull();
			expect(config.fromStory).toBeNull();
			expect(config.verbose).toBe(false);
			expect(config.onError).toBe("abort");
			expect(config.resume).toBe(false);
		});

		test("handles empty object config file", async () => {
			const configPath = path.join(testDir, CONFIG_FILE_NAME);
			await Bun.write(configPath, JSON.stringify({}));

			const config = await loadConfigFile(false, () => testDir);

			expect(config).toEqual(DEFAULT_CONFIG_FILE);
		});
	});

	describe("verbose logging (AC: 6, 7)", () => {
		test("logs final config values when verbose is true", async () => {
			const configPath = path.join(testDir, CONFIG_FILE_NAME);
			await Bun.write(configPath, JSON.stringify({ epic: 2, verbose: true }));

			await loadConfigFile(true, () => testDir);

			// Should log the final resolved config
			expect(debugSpy).toHaveBeenCalledWith(
				expect.stringContaining("epic=2"),
				true,
			);
			expect(debugSpy).toHaveBeenCalledWith(
				expect.stringContaining("verbose=true"),
				true,
			);
		});

		test("does not log when verbose is false", async () => {
			const configPath = path.join(testDir, CONFIG_FILE_NAME);
			await Bun.write(configPath, JSON.stringify({ epic: 1 }));

			await loadConfigFile(false, () => testDir);

			// debug should be called with verbose=false
			for (const call of debugSpy.mock.calls) {
				expect(call[1]).toBe(false);
			}
		});
	});

	describe("uses process.cwd() for file path (AC: 1)", () => {
		test("uses provided cwd function for file path", async () => {
			const customDir = testDir;
			const configPath = path.join(customDir, CONFIG_FILE_NAME);
			await Bun.write(configPath, JSON.stringify({ epic: 7 }));

			const config = await loadConfigFile(false, () => customDir);

			expect(config.epic).toBe(7);
		});

		test("defaults to process.cwd when cwd parameter not provided", async () => {
			// This test verifies the default parameter behavior
			// We spy on process.cwd to verify it's called
			const originalCwd = process.cwd;
			let cwdCalled = false;
			process.cwd = () => {
				cwdCalled = true;
				return testDir;
			};

			try {
				// No config file exists, so should return defaults, but process.cwd should be called
				await loadConfigFile(false);
				expect(cwdCalled).toBe(true);
			} finally {
				process.cwd = originalCwd;
			}
		});
	});

	describe("fromStory field parsing", () => {
		test("parses fromStory string value correctly", async () => {
			const configPath = path.join(testDir, CONFIG_FILE_NAME);
			await Bun.write(configPath, JSON.stringify({ epic: 1, fromStory: "1-2-user-auth" }));

			const config = await loadConfigFile(false, () => testDir);

			expect(config.fromStory).toBe("1-2-user-auth");
			expect(config.epic).toBe(1);
		});
	});
});
