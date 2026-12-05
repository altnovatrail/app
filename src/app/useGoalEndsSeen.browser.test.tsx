// What the bell has shown of the goal's ends, by profile: kept in the profile's database on the
// device, read before the dot is known, beside what was shown while it was read; with no device, or
// one whose database fails, the bell's own.
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Device } from "../storage/device.ts";
import { openProfile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { memoryDevice } from "../test/device.ts";
import { useGoalEndsSeen } from "./useGoalEndsSeen.ts";

const END = "numbers|1|2026-11-30T12:00:00.000Z";
const OTHER = "logic|3|2026-11-27T12:00:00.000Z";

describe("the goal's ends the bell has shown", () => {
  it("are the bell's own with no device, each profile its own", () => {
    const { result, rerender } = renderHook(({ id }) => useGoalEndsSeen(id, undefined), {
      initialProps: { id: "p1" },
    });
    expect(result.current).toMatchObject({ seen: [], ready: true });
    act(() => result.current.see([END]));
    act(() => result.current.see([]));
    expect(result.current.seen).toEqual([END]);
    rerender({ id: "p2" });
    expect(result.current).toMatchObject({ seen: [], ready: true });
  });

  it("are kept in the profile's database, made for them, and read anew beside what was shown meanwhile", async () => {
    const { backend, device } = memoryDevice();
    await setAccount(device, "account-1");
    const first = renderHook(() => useGoalEndsSeen("p1", device));
    expect(first.result.current.ready).toBe(false);
    await waitFor(() => expect(first.result.current.ready).toBe(true));
    act(() => first.result.current.see([END]));
    await waitFor(async () =>
      expect(await (await openProfile(device, "p1"))?.goalEndsSeen()).toEqual([END]),
    );
    first.unmount();

    // Shown again before the database answers: both stand once it has.
    const again = renderHook(() => useGoalEndsSeen("p1", memoryDevice(backend).device));
    act(() => again.result.current.see([OTHER]));
    expect(again.result.current).toMatchObject({ seen: [OTHER], ready: false });
    await waitFor(() => expect(again.result.current.ready).toBe(true));
    expect([...again.result.current.seen].sort()).toEqual([OTHER, END].sort());
  });

  it("forgets a profile left before its database answered", async () => {
    const { device } = memoryDevice();
    await setAccount(device, "account-1");
    const { result, rerender } = renderHook(({ id }) => useGoalEndsSeen(id, device), {
      initialProps: { id: "p1" },
    });
    rerender({ id: "p2" });
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.seen).toEqual([]);
  });

  it("are the bell's own where the database fails", async () => {
    const { result } = renderHook(() => useGoalEndsSeen("p1", {} as Device));
    await waitFor(() => expect(result.current.ready).toBe(true));
    act(() => result.current.see([END]));
    expect(result.current.seen).toEqual([END]);
  });
});
