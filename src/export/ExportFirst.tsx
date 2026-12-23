// The ways into the export: the row of a page of Settings, and "Export first" of a question that
// deletes or deactivates, whose window goes back to the question. The question then names the copy,
// says to check it, and offers it again; it never says that the file is there, which the app cannot
// see. The question closed forgets the copy.
import { type ReactNode, useState } from "react";
import type { AskAction } from "../adults/AskDialog.tsx";
import { ActionRow, Group } from "../adults/rows.tsx";
import type { Failure } from "../api/failure.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { type Exported, ExportWindow } from "./ExportWindow.tsx";

/** "Export …" of a page of Settings, with what the file is for under it. */
export function ExportRow({
  of,
  onFailed,
}: {
  readonly of: Exported;
  readonly onFailed: (failure: Failure) => void;
}) {
  const { words } = useLanguage();
  const [open, setOpen] = useState(false);
  const account = of.what === "account";
  let note = words.text("export.note");
  if (account) note = words.text("export.note-account");
  else if (of.profile.owner) note = words.text("export.note-own");
  return (
    <>
      <Group note={<p>{note}</p>}>
        <ActionRow
          label={words.text(account ? "export.row-account" : "export.row")}
          onPress={() => setOpen(true)}
        />
      </Group>
      {open ? (
        <ExportWindow
          of={of}
          onFailed={onFailed}
          onSaved={() => setOpen(false)}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

/** What a question takes of the export: its button, and its line with the copy named. */
export interface First {
  readonly button: AskAction;
  /** The question's line: `first`, the words that ask to export, only while there is no copy. */
  readonly line: (line: string, first?: string) => string;
  /** The copy handed to the downloads, for a question that follows this one. */
  readonly copy: string | undefined;
}

/** A question with "Export first" among its buttons; the export's window stands in its place. */
export function ExportFirst({
  of,
  label,
  tone = "link",
  copy: before,
  onFailed,
  children,
}: {
  readonly of: Exported;
  /** The button's words where it is no "Export first". */
  readonly label?: string;
  readonly tone?: AskAction["tone"];
  /** The copy a question before this one was given. */
  readonly copy?: string | undefined;
  readonly onFailed: (failure: Failure) => void;
  readonly children: (first: First) => ReactNode;
}) {
  const { words } = useLanguage();
  const [open, setOpen] = useState(false);
  const [copy, setCopy] = useState(before);
  if (open) {
    return (
      <ExportWindow
        of={of}
        question
        onFailed={onFailed}
        onSaved={(file) => {
          setCopy(file);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    );
  }
  return children({
    button: {
      label: label ?? words.text(copy === undefined ? "export.first" : "export.again"),
      tone,
      onPress: () => setOpen(true),
    },
    line: (line, first) => {
      if (copy !== undefined) return `${words.text("export.copy", { file: copy })} ${line}`;
      return first === undefined ? line : `${line} ${first}`;
    },
    copy,
  });
}
