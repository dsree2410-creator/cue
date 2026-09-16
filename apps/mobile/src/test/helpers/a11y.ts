// Shared accessibility assertions (Section 12: "Put these in a shared
// helper so each screen test uses them"). Operates on RNTL query results.
import type { ReactTestInstance } from "react-test-renderer";

const MIN_TOUCH_TARGET = 44; // handoff §10 floor; most Cue controls use 56.

export function expectMinimumTouchTarget(node: ReactTestInstance, minSize = MIN_TOUCH_TARGET): void {
  const style = flattenStyle(node.props.style);
  const height = typeof style?.height === "number" ? style.height : (style?.minHeight as number | undefined);
  if (height !== undefined) {
    expect(height).toBeGreaterThanOrEqual(minSize);
  }
}

export function expectAccessibleLabel(node: ReactTestInstance): void {
  const label = node.props.accessibilityLabel;
  expect(typeof label === "string" && label.trim().length > 0).toBe(true);
}

export function expectNoTextBelow13(fontSize: number): void {
  expect(fontSize).toBeGreaterThanOrEqual(13);
}

export function expectNoInteractiveTextBelow15(fontSize: number): void {
  expect(fontSize).toBeGreaterThanOrEqual(15);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function flattenStyle(style: any): Record<string, unknown> | undefined {
  if (!style) return undefined;
  if (Array.isArray(style)) {
    return style.filter(Boolean).reduce((acc, s) => ({ ...acc, ...flattenStyle(s) }), {});
  }
  return style;
}
