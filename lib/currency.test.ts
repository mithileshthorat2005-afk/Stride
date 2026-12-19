import { describe, expect, it } from "vitest";

import { formatINR } from "@/lib/currency";

describe("formatINR", () => {
  it("formats whole rupees with the INR symbol", () => {
    expect(formatINR(899)).toBe("₹899");
    expect(formatINR(4499)).toBe("₹4,499");
  });

  it("uses Indian digit grouping", () => {
    expect(formatINR(124999)).toBe("₹1,24,999");
  });

  it("formats zero", () => {
    expect(formatINR(0)).toBe("₹0");
  });
});
