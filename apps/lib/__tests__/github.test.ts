import { afterEach, describe, expect, it, vi } from "vitest";

import { getContributors } from "@/lib/github";

vi.mock("next/cache", () => ({
  unstable_cache: (callback: () => unknown) => callback,
}));

describe("GitHub API requests", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("uses a finite timeout for contributor requests", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetch = vi.fn().mockResolvedValue(Response.json([]));
    vi.stubGlobal("fetch", fetch);

    await expect(getContributors()).resolves.toEqual([]);

    expect(timeout).toHaveBeenCalledWith(10_000);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("api.github.com"),
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });
});
