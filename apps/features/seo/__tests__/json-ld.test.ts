import { describe, expect, it } from "vitest";

import { serializeJsonLd } from "../json-ld";

describe("serializeJsonLd", () => {
  it("escapes script-closing characters while preserving JSON data", () => {
    const data = { name: "</script><script>unexpected</script>" };
    const serialized = serializeJsonLd(data);

    expect(serialized).not.toContain("<");
    expect(JSON.parse(serialized)).toEqual(data);
  });
});
