// The file of a page from paper in the profile's export, `paper/<profile>/<page>.json`: the page of
// the history as the device keeps it — its photo, its frames in the order of the page, and each
// task begun on it with its crop, its history, where its tracing paper lay and the context of each
// Check answered —, by `@altnovatrail/spec/exportv14`. The rest of the
// export is src/export/'s. No DOM.
import type { Image, Paper, Task, TaskFrame } from "@altnovatrail/spec/exportv14";
import {
  type KeptFrame,
  type KeptPage,
  type KeptPaperTask,
  type KeptPhoto,
  TRACING_BEFORE,
} from "../storage/profile.ts";
import { type Frame, pageOrder, sameFrame } from "./frame.ts";

/** The version of the part export/ this file is of: that of the types it is written by. */
export const PAPER_FORMAT = 14;

/** Bytes in base64 (RFC 4648), a chunk at a time, so that no call takes too many arguments. */
export function base64(bytes: Uint8Array): string {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(text);
}

const boxOf = ({ ymin, xmin, ymax, xmax }: Frame): TaskFrame["box"] => [ymin, xmin, ymax, xmax];

function frameOf({ frame, instruction, drawn }: KeptFrame): TaskFrame {
  return {
    box: boxOf(frame),
    ...(instruction === undefined ? {} : { instruction: boxOf(instruction) }),
    by: drawn ? "learner" : "ai",
  };
}

async function pngOf(picture: Blob): Promise<Image> {
  return { media_type: "image/png", data: base64(new Uint8Array(await picture.arrayBuffer())) };
}

/**
 * A page of the history as its file: the frames of the page, in its order, and after them the
 * frame of a task begun before the learner resized it or removed it, so that each task names its
 * own; the tasks in the order of their attempts.
 */
export async function paperFile(
  profileId: string,
  kept: {
    readonly page: KeptPage;
    readonly photo: KeptPhoto;
    readonly tasks: readonly KeptPaperTask[];
  },
): Promise<Paper> {
  const { page, photo, tasks } = kept;
  const frames: KeptFrame[] = [...page.frames].sort((a, b) => pageOrder(a.frame, b.frame));
  const placeOf = (task: KeptPaperTask): number => {
    const at = frames.findIndex(
      (each) => each.id === task.taskId && sameFrame(each.frame, task.frame),
    );
    if (at >= 0) return at + 1;
    // The instruction is the page's, whatever the learner did with the frame under it.
    const above = page.frames.find((each) => each.id === task.taskId)?.instruction;
    const { taskId: id, frame, drawn } = task;
    frames.push({ id, frame, ...(above === undefined ? {} : { instruction: above }), drawn });
    return frames.length;
  };
  const written: Task[] = [];
  for (const task of tasks) {
    written.push({
      attempt_id: task.attemptId,
      frame: placeOf(task),
      statement: await pngOf(task.crop),
      ...(task.instruction === undefined ? {} : { instruction: await pngOf(task.instruction) }),
      history: task.history,
      tracing: task.tracing ?? TRACING_BEFORE,
      submissions: task.sent.map(({ context, historyLength }) => ({
        context,
        history_length: historyLength,
      })),
      ...(task.over ? { over: true } : {}),
      ...(task.solved === true ? { solved: true } : {}),
    });
  }
  return {
    format: PAPER_FORMAT,
    profile_id: profileId,
    page_id: page.pageId,
    taken_at: new Date(page.takenAt).toISOString(),
    photo: { media_type: "image/jpeg", data: base64(photo.bytes) },
    frames: frames.map(frameOf),
    tasks: written,
  };
}
