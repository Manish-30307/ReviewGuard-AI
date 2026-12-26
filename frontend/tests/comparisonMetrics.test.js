import test from "node:test";
import assert from "node:assert/strict";
import { calculateCoverage, canCompareProducts, clampPercentage, formatPercentage } from "../src/utils/comparisonMetrics.js";

test("coverage handles an empty review set", () => {
  assert.equal(calculateCoverage(0, 0), 0);
});

test("coverage is based on analyzed reviews only", () => {
  assert.equal(calculateCoverage(25, 100), 25);
});

test("percentages are clamped to the valid range", () => {
  assert.equal(clampPercentage(120), 100);
  assert.equal(clampPercentage(-4), 0);
  assert.equal(clampPercentage("invalid"), 0);
});

test("percentage labels use one decimal place", () => {
  assert.equal(formatPercentage(45.678), "45.7%");
});

test("comparison accepts two to four unique product IDs", () => {
  assert.equal(canCompareProducts([1, 2]), true);
  assert.equal(canCompareProducts([1, 2, 3, 4]), true);
  assert.equal(canCompareProducts([1]), false);
  assert.equal(canCompareProducts([1, 2, 3, 4, 5]), false);
  assert.equal(canCompareProducts([1, 1]), false);
});
