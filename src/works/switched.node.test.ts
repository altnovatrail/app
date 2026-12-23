// What the device does once the storage of a profile's works was switched, in Node: on, every work it
// keeps goes; off, the marks of what the server kept go, and nothing is sent; and nothing at all on a
// device that keeps nothing.
import { ProfileSchema } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  type PutWorkRequest,
  WorkService,
} from "@altnovatrail/contracts/novatrail/api/v1/work_pb.js";
import type { SheetSubmission } from "@altnovatrail/spec/canvas";
import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";
import { addProfile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { routedApi } from "../test/api.ts";
import { memoryDevice } from "../test/device.ts";
import { WorksServer } from "../test/works.ts";
import { createFollower } from "./switched.ts";

const draw = async () =>
  new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], {
    type: "image/png",
  });
const CONTEXT = { crop: { sheetBox: [1, 2, 3, 4] }, digest: "abc" } as unknown as SheetSubmission;
const switched = (workStorage: boolean) => create(ProfileSchema, { profileId: "p1", workStorage });

describe("the storage of a profile's works, switched", () => {
  it("sends again what did not go before, while the profile's storage is on", async () => {
    const { device } = memoryDevice();
    await setAccount(device, "account-1");
    const profile = await addProfile(device, "p1");
    await profile?.beginAttempt({ attemptId: "a1", digest: "d1" });
    await profile?.addSubmission("a1", CONTEXT, 0);
    await profile?.markUnsent("a1", "offline");
    const server = new WorksServer();
    const api = routedApi(server.routes);
    const { resume } = createFollower({
      api,
      device,
      profileId: "p1",
      draw,
      onProfile: () => {},
    });
    await resume(switched(false));
    expect(server.asked).toEqual([]);
    await resume(switched(true));
    expect(server.asked).toEqual(["list", "put"]);
    expect((await profile?.mark("a1"))?.unsent).toBeUndefined();
    // Nothing waits: api is asked nothing.
    await resume(switched(true));
    expect(server.asked).toEqual(["list", "put"]);
  });

  it("sends every work once on, each again after an off, and nothing where the device keeps none", async () => {
    const { device } = memoryDevice();
    await setAccount(device, "account-1");
    const profile = await addProfile(device, "p1");
    await profile?.beginAttempt({ attemptId: "a1", digest: "d1" });
    await profile?.replaceHistory("a1", [
      {
        kind: "write",
        t: 100,
        stroke: { id: 1, kind: "pen", points: [{ x: 1, y: 1, t: 0, p: 0.5 }] },
      },
    ]);
    await profile?.addSubmission("a1", CONTEXT, 1);
    const sent: PutWorkRequest[] = [];
    const api = routedApi((router) =>
      router.service(WorkService, {
        putWork: (request) => {
          sent.push(request);
          return { work: { attemptId: request.work?.attemptId ?? "" } };
        },
      }),
    );
    const onProfile = () => {};
    const { follow, heard } = createFollower({ api, device, profileId: "p1", draw, onProfile });
    await follow(switched(true));
    expect(sent.map((each) => each.work?.attemptId)).toEqual(["a1"]);
    await follow(switched(false));
    expect(sent).toHaveLength(1);
    await follow(switched(true));
    expect(sent).toHaveLength(2);
    // Switched off elsewhere while the works go: none goes after it is heard, another profile's aside.
    heard(create(ProfileSchema, { profileId: "p2" }));
    const going = follow(switched(true));
    heard(switched(false));
    await going;
    expect(sent).toHaveLength(2);
    const none = createFollower({
      api,
      device: memoryDevice().device,
      profileId: "p1",
      draw,
      onProfile,
    });
    await none.follow(switched(true));
    expect(sent).toHaveLength(2);
  });
});
