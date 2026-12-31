import { describe, expect, it } from "vitest";
import { formatMinor, parseMajorToMinor } from "../src/lib/money";

describe("money", () => {
  it("parses naira into kobo", () => {
    expect(parseMajorToMinor("12.50", "NGN")).toBe(1250n);
  });

  it("rejects extra decimals and zero", () => {
    expect(() => parseMajorToMinor("1.001", "NGN")).toThrow();
    expect(() => parseMajorToMinor("0", "NGN")).toThrow();
  });

  it("formats minor units", () => {
    expect(formatMinor(1250n, "NGN")).toBe("12.50");
  });
});
