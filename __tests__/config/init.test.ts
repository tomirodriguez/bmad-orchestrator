import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import path from "node:path";
import { initConfig } from "@/config/init";
import { CONFIG_FILE_NAME } from "@/config/loader";
import { DEFAULT_CONFIG_FILE } from "@/config/schema";
import { OrchestratorError } from "@/errors";
import { log } from "@/logger";

describe("initConfig", () => {
  let infoSpy: ReturnType<typeof spyOn>;
  const testDir = path.join(import.meta.dir, "..", "fixtures", "init-test");

  beforeEach(async () => {
    infoSpy = spyOn(log, "info");
    // Ensure test directory exists and is clean
    await Bun.$`rm -rf ${testDir}`.quiet();
    await Bun.$`mkdir -p ${testDir}`.quiet();
  });

  afterEach(async () => {
    infoSpy.mockRestore();
    // Clean up test directory
    await Bun.$`rm -rf ${testDir}`.quiet();
  });

  describe("when config file does not exist (AC: 1, 2, 4, 5, 6)", () => {
    test("creates config file in current directory", async () => {
      const result = await initConfig({ cwd: () => testDir });

      expect(result.created).toBe(true);
      expect(result.path).toBe(path.join(testDir, CONFIG_FILE_NAME));
      expect(result.skipped).toBeUndefined();

      // Verify file exists
      const file = Bun.file(result.path);
      const exists = await file.exists();
      expect(exists).toBe(true);
    });

    test("creates file with all default values (AC: 2)", async () => {
      const result = await initConfig({ cwd: () => testDir });

      const file = Bun.file(result.path);
      const content = await file.text();
      const parsed = JSON.parse(content);

      expect(parsed).toEqual(DEFAULT_CONFIG_FILE);
    });

    test("creates file with 2-space indentation and trailing newline (AC: 2)", async () => {
      const result = await initConfig({ cwd: () => testDir });

      const file = Bun.file(result.path);
      const content = await file.text();

      // JSON.stringify with null, 2 produces 2-space indentation, plus trailing newline
      const expected = `${JSON.stringify(DEFAULT_CONFIG_FILE, null, 2)}\n`;
      expect(content).toBe(expected);
    });

    test("logs 'Created bmad-orchestrator.config.json' on success (AC: 4)", async () => {
      await initConfig({ cwd: () => testDir });

      expect(infoSpy).toHaveBeenCalledWith("Created bmad-orchestrator.config.json");
    });

    test("logs absolute path to created file (AC: 5)", async () => {
      const result = await initConfig({ cwd: () => testDir });

      expect(infoSpy).toHaveBeenCalledWith(result.path);
    });

    test("returns created: true for success (AC: 6)", async () => {
      const result = await initConfig({ cwd: () => testDir });

      expect(result.created).toBe(true);
    });
  });

  describe("when config file already exists (AC: 3, 7)", () => {
    test("with force=true, overwrites without confirmation", async () => {
      // Create existing file with different content
      const existingPath = path.join(testDir, CONFIG_FILE_NAME);
      await Bun.write(existingPath, JSON.stringify({ epic: 999 }));

      const result = await initConfig({ cwd: () => testDir, force: true });

      expect(result.created).toBe(true);
      expect(result.skipped).toBeUndefined();

      // Verify file was overwritten with defaults
      const file = Bun.file(existingPath);
      const content = await file.text();
      const parsed = JSON.parse(content);
      expect(parsed).toEqual(DEFAULT_CONFIG_FILE);
    });

    test("with force=true, does NOT call confirmOverwrite function (AC: 3)", async () => {
      const existingPath = path.join(testDir, CONFIG_FILE_NAME);
      await Bun.write(existingPath, JSON.stringify({ epic: 999 }));

      let confirmCalled = false;
      const mockConfirm = async () => {
        confirmCalled = true;
        return true;
      };

      await initConfig({
        cwd: () => testDir,
        force: true,
        confirmOverwrite: mockConfirm,
      });

      // Confirmation should NOT have been called when force=true
      expect(confirmCalled).toBe(false);
    });

    test("with force=false and user confirms, overwrites file", async () => {
      const existingPath = path.join(testDir, CONFIG_FILE_NAME);
      await Bun.write(existingPath, JSON.stringify({ epic: 888 }));

      // Mock confirmation to return true
      const result = await initConfig({
        cwd: () => testDir,
        force: false,
        confirmOverwrite: async () => true,
      });

      expect(result.created).toBe(true);
      expect(result.skipped).toBeUndefined();

      // Verify file was overwritten
      const file = Bun.file(existingPath);
      const content = await file.text();
      const parsed = JSON.parse(content);
      expect(parsed).toEqual(DEFAULT_CONFIG_FILE);
    });

    test("with force=false and user declines, does not overwrite file (AC: 7)", async () => {
      const existingPath = path.join(testDir, CONFIG_FILE_NAME);
      const originalContent = JSON.stringify({ epic: 777 });
      await Bun.write(existingPath, originalContent);

      // Mock confirmation to return false
      const result = await initConfig({
        cwd: () => testDir,
        force: false,
        confirmOverwrite: async () => false,
      });

      expect(result.created).toBe(false);
      expect(result.skipped).toBe(true);

      // Verify file was NOT modified
      const file = Bun.file(existingPath);
      const content = await file.text();
      expect(content).toBe(originalContent);
    });

    test("returns skipped: true when user declines overwrite (AC: 7)", async () => {
      const existingPath = path.join(testDir, CONFIG_FILE_NAME);
      await Bun.write(existingPath, JSON.stringify({ epic: 666 }));

      const result = await initConfig({
        cwd: () => testDir,
        confirmOverwrite: async () => false,
      });

      expect(result.skipped).toBe(true);
      expect(result.created).toBe(false);
    });
  });

  describe("path handling", () => {
    test("uses process.cwd by default", async () => {
      const originalCwd = process.cwd;
      process.cwd = () => testDir;

      try {
        const result = await initConfig({ force: true });
        expect(result.path).toBe(path.join(testDir, CONFIG_FILE_NAME));
      } finally {
        process.cwd = originalCwd;
      }
    });

    test("returns absolute path in result", async () => {
      const result = await initConfig({ cwd: () => testDir });

      expect(path.isAbsolute(result.path)).toBe(true);
    });
  });

  describe("log output", () => {
    test("logs both creation message and path", async () => {
      const result = await initConfig({ cwd: () => testDir });

      expect(infoSpy).toHaveBeenCalledTimes(2);
      expect(infoSpy).toHaveBeenNthCalledWith(1, "Created bmad-orchestrator.config.json");
      expect(infoSpy).toHaveBeenNthCalledWith(2, result.path);
    });

    test("does not log when user skips overwrite", async () => {
      const existingPath = path.join(testDir, CONFIG_FILE_NAME);
      await Bun.write(existingPath, JSON.stringify({ epic: 555 }));

      await initConfig({
        cwd: () => testDir,
        confirmOverwrite: async () => false,
      });

      // Should not log success messages when skipped
      expect(infoSpy).not.toHaveBeenCalledWith("Created bmad-orchestrator.config.json");
    });
  });

  describe("error handling", () => {
    test("throws OrchestratorError with FILE_WRITE_ERROR when write fails", async () => {
      // Create a read-only directory
      const readOnlyDir = path.join(testDir, "readonly");
      await Bun.$`mkdir -p ${readOnlyDir}`.quiet();
      await Bun.$`chmod 444 ${readOnlyDir}`.quiet();

      try {
        await initConfig({ cwd: () => readOnlyDir });
        // If we get here, the test should fail
        expect(true).toBe(false);
      } catch (error) {
        expect(error).toBeInstanceOf(OrchestratorError);
        const orchestratorError = error as OrchestratorError;
        expect(orchestratorError.code).toBe("FILE_WRITE_ERROR");
        expect(orchestratorError.message).toContain("Failed to write config file");
      } finally {
        // Restore permissions for cleanup
        await Bun.$`chmod 755 ${readOnlyDir}`.quiet();
      }
    });
  });
});
