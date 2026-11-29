// Connect of a grade of a course not connected: it connects the grade at once, as Connect of a
// module's card does — a step that asked first said nothing a learner acts on. A grade's tile in
// Subjects shows it as "Connect", described by the grade; the skill map of a grade not connected, as
// "Connect grade N".
import { Icon } from "../app/Icon.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { GradeCard } from "./courses.ts";

export function ConnectGrade({
  grade,
  pending,
  describedBy,
  named = false,
  onConnect,
}: {
  readonly grade: GradeCard;
  readonly pending: boolean;
  /** The ID of what describes the button: the grade's name on its tile. */
  readonly describedBy?: string;
  /** The button says "Connect grade N", where nothing beside it names the grade: the skill map. */
  readonly named?: boolean;
  readonly onConnect: (moduleId: string) => void;
}) {
  const { words } = useLanguage();
  return (
    // Not disabled while a press is under way: a disabled button would drop the focus.
    <button
      type="button"
      className="nt-icon-text nt-course-connect"
      aria-describedby={describedBy}
      aria-disabled={pending}
      data-module={grade.moduleId}
      data-action="connect"
      onClick={() => {
        if (!pending) onConnect(grade.moduleId);
      }}
    >
      <Icon value="add" />
      {named
        ? words.text("subjects.connect-grade", { grade: grade.grade })
        : words.text("subjects.connect")}
    </button>
  );
}
