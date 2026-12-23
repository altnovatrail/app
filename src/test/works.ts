// api's works of one profile, in memory: `PutWork` with the work it takes the place of, as api
// judges it, each time later than the one before; `ListWorks`, `GetWork` and `DeleteWork`. A test
// holds it as the one server of two devices.
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  type PutWorkRequest,
  type StoredWork,
  StoredWorkInfoSchema,
  StoredWorkSchema,
  WorkService,
} from "@altnovatrail/contracts/novatrail/api/v1/work_pb.js";
import { create } from "@bufbuild/protobuf";
import { TimestampSchema } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, type ConnectRouter } from "@connectrpc/connect";
import { instantOf } from "../works/kept.ts";

export function refusal(cause: Cause, code = Code.FailedPrecondition): ConnectError {
  return new ConnectError("refused", code, undefined, [
    { desc: RefusalSchema, value: create(RefusalSchema, { cause }) },
  ]);
}

const decoder = new TextDecoder();

export class WorksServer {
  readonly works = new Map<string, StoredWork>();
  readonly asked: string[] = [];
  /** Thrown by every call while it is set: no connection, or a refusal. */
  failing: ConnectError | undefined;
  /** Runs before each call is judged: a wait, or what another device does meanwhile. */
  before: (call: string) => Promise<void> | void = () => {};
  /** The titles of the modules by attempt; an api from before them gives none. */
  readonly titles = new Map<string, string>();
  private time = 1_800_000_000n;

  private async called(call: string) {
    this.asked.push(call);
    await this.before(call);
    if (this.failing !== undefined) throw this.failing;
  }

  /** The strokes the server holds of an attempt, by their ids. */
  history(attemptId: string): unknown[] {
    const work = this.works.get(attemptId);
    return work === undefined ? [] : (JSON.parse(decoder.decode(work.history)) as unknown[]);
  }

  at(attemptId: string): string | undefined {
    return instantOf(this.works.get(attemptId)?.storedAt);
  }

  /** A work put by a device of no test: the bytes of a history and of a picture as given. */
  keep(
    attemptId: string,
    {
      history = [],
      picture = new Uint8Array(),
      statementWidth = 0,
      submissions = [],
    }: {
      readonly history?: readonly unknown[];
      readonly picture?: Uint8Array<ArrayBuffer>;
      readonly statementWidth?: number;
      readonly submissions?: readonly {
        readonly context: object;
        readonly historyLength: number;
      }[];
    } = {},
  ): void {
    const json = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
    this.time += 60n;
    const work = create(StoredWorkSchema, {
      attemptId,
      history: json(history),
      submissions: submissions.map((each) => ({ ...each, context: json(each.context) })),
      picture,
      statementWidth,
      storedAt: create(TimestampSchema, { seconds: this.time, nanos: 0 }),
    });
    this.works.delete(attemptId);
    this.works.set(attemptId, work);
  }

  private readonly info = (work: StoredWork) => {
    const size = [work.history, work.picture, ...work.submissions.map((each) => each.context)];
    return create(StoredWorkInfoSchema, {
      attemptId: work.attemptId,
      storedAt: work.storedAt,
      sizeBytes: BigInt(size.reduce((sum, bytes) => sum + bytes.length, 0)),
      moduleTitle: this.titles.get(work.attemptId) ?? "",
    });
  };

  private put(request: PutWorkRequest) {
    const work = request.work;
    if (work === undefined) throw new ConnectError("no work", Code.InvalidArgument);
    const now = this.at(work.attemptId);
    const { replaces } = request;
    const named =
      replaces.case === "replacesStoredAt"
        ? instantOf(replaces.value)
        : replaces.case === "replacesNone"
          ? undefined
          : now;
    if (named !== now) throw refusal(Cause.WORK_CHANGED);
    this.time += 1n;
    const kept = create(StoredWorkSchema, {
      ...work,
      storedAt: create(TimestampSchema, { seconds: this.time, nanos: 123_000 }),
    });
    this.works.set(work.attemptId, kept);
    return { work: this.info(kept) };
  }

  readonly routes = (router: ConnectRouter): void => {
    router.service(WorkService, {
      putWork: async (request) => {
        await this.called("put");
        return this.put(request);
      },
      listWorks: async () => {
        await this.called("list");
        const works = [...this.works.values()].reverse().map((work) => this.info(work));
        return { works };
      },
      getWork: async ({ attemptId }) => {
        await this.called("get");
        const work = this.works.get(attemptId);
        if (work === undefined) throw refusal(Cause.NOT_FOUND, Code.NotFound);
        return { work };
      },
      deleteWork: async ({ attemptId }) => {
        await this.called("delete");
        if (!this.works.delete(attemptId)) throw refusal(Cause.NOT_FOUND, Code.NotFound);
        return {};
      },
    });
  };
}
