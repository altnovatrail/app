// Connect of a grade of a course not connected, which asks first: its pop-over names the grade and
// the course, what the grade teaches, that AI writes its tasks where the course is evolving, and the
// version, authors and license of the grade's module, then Connect and Not now. A grade's tile in
// Subjects shows it as "Connect"; the skill map of a grade not connected, as "Connect grade N".
import { Icon } from "../app/Icon.tsx";
import { PopOver } from "../app/PopOver.tsx";
import { listFormat } from "../i18n/intl.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { CourseInfo, GradeCard } from "./courses.ts";
import { Sparkle } from "./HomeCard.tsx";

export function ConnectGrade({
  course,
  grade,
  pending,
  describedBy,
  named = false,
  onConnect,
}: {
  readonly course: CourseInfo;
  readonly grade: GradeCard;
  readonly pending: boolean;
  /** The ID of what describes the button: the grade's name on its tile. */
  readonly describedBy?: string;
  /** The button says "Connect grade N", where nothing beside it names the grade: the skill map. */
  readonly named?: boolean;
  readonly onConnect: (moduleId: string) => void;
}) {
  const { language, words } = useLanguage();
  const name = words.text("subjects.connect-grade", { grade: grade.grade });
  const list = grade.card?.skillList;
  const about = grade.card?.about;
  return (
    <PopOver
      label={name}
      describedBy={describedBy}
      caption={
        <>
          <Icon value="add" />
          {named ? name : words.text("subjects.connect")}
        </>
      }
      className="nt-icon-text nt-course-connect"
      buttonData={{ "data-module": grade.moduleId, "data-action": "connect" }}
      popClassName="nt-kind-pop nt-connect-pop"
    >
      {(close) => (
        <>
          <div className="nt-kind-top">
            <span className="nt-course-num" aria-hidden="true">
              {grade.grade}
            </span>
            <div>
              <h2 className="nt-kind-name">
                {words.text("subjects.grade", { grade: grade.grade })}
              </h2>
              <p className="nt-kind-sub">
                {words.text("subjects.connect-sub", { course: course.title })}
              </p>
            </div>
          </div>
          <ul className="nt-kind-lines">
            <li>
              <span className="nt-kind-sign" aria-hidden="true">
                <Icon value="grade-teaches" />
              </span>
              {list === undefined || list.count === 0
                ? words.text("subjects.connect-lessons", { grade: grade.grade })
                : words.text("subjects.connect-teaches", { count: list.count, grade: grade.grade })}
            </li>
            {course.evolving ? (
              <li>
                <span className="nt-kind-sign" data-kind="evolving" aria-hidden="true">
                  <Sparkle />
                </span>
                {words.text("subjects.connect-ai")}
              </li>
            ) : null}
            {about === undefined ? null : (
              <li>
                <span className="nt-kind-sign" aria-hidden="true">
                  <Icon value="about-course" />
                </span>
                {words.text("subjects.connect-made", {
                  version: about.version,
                  authors: listFormat(language, { type: "conjunction" }).format(about.authors),
                  license: about.license,
                })}
              </li>
            )}
          </ul>
          <div className="nt-connect-acts">
            {/* Not disabled while a press is under way: a disabled button would drop the focus. */}
            <button
              type="button"
              className="nt-icon-text"
              aria-disabled={pending}
              onClick={() => {
                if (pending) return;
                close();
                onConnect(grade.moduleId);
              }}
            >
              <Icon value="add" />
              {words.text("subjects.connect")}
            </button>
            <button type="button" className="nt-link" onClick={close}>
              {words.text("subjects.not-now")}
            </button>
          </div>
        </>
      )}
    </PopOver>
  );
}
