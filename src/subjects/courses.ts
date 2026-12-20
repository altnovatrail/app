// The courses of a profile (ModuleService's ListCourses): a course joins the modules of school
// grades, a module a grade, and app shows it as one card — on Home with the grades connected, one at
// a time, and in Subjects with a row a grade. A module of a course has no card of its own; one that
// no course api gives names keeps its own. Which grade Home shows is the device's: the one chosen
// last, else the grade of the profile, else the lowest connected. No DOM.
import type { Course } from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import { type IconCodes, iconOfMessage } from "./icons.ts";
import type { ModuleCard, ModuleLanguages } from "./modules.ts";

/** A course, as `ListCourses` gives it. */
export interface CourseInfo {
  readonly courseId: string;
  readonly version: string;
  readonly title: string;
  /** What the course is, a paragraph in the language of its texts. */
  readonly description: string;
  /** The subject's code, as a manifest writes it. */
  readonly subject: string;
  /**
   * The language its title and description came in, the `lang` of its texts: the one api named,
   * else its explanation language.
   */
  readonly language: string;
  /** Its languages: its explanation language and those of its translations. */
  readonly languages: ModuleLanguages;
  /** Its authors let AI write its tasks and improve it: the mark Evolving. */
  readonly evolving: boolean;
  /** Its grades whose module is in the profile's catalog, from the lowest. */
  readonly grades: readonly { readonly grade: number; readonly moduleId: string }[];
  /** Its icon, as its file names it; none for a course with none. */
  readonly icon?: IconCodes;
}

/** A course of the answer, its grades from the lowest. */
export function courseOf(course: Course): CourseInfo {
  const icon = iconOfMessage(course.icon);
  return {
    courseId: course.courseId,
    version: course.version,
    title: course.title,
    description: course.description,
    subject: course.subject,
    language: course.textLanguage === "" ? course.language : course.textLanguage,
    languages: { explanation: course.language, translations: course.translations },
    evolving: course.evolving,
    grades: course.grades
      .map(({ grade, moduleId }) => ({ grade, moduleId }))
      .sort((a, b) => a.grade - b.grade),
    ...(icon === undefined ? {} : { icon }),
  };
}

/** A grade of a course's card: its module's card, connected or of the catalog. */
export interface GradeCard {
  readonly grade: number;
  readonly moduleId: string;
  /** Its module's card: the connected one, else the catalog's; none while neither list has it. */
  readonly card?: ModuleCard;
  /** Its module is connected to the profile. */
  readonly connected: boolean;
}

/** A course's card: the course, and each of its grades. */
export interface CourseCard {
  readonly course: CourseInfo;
  readonly grades: readonly GradeCard[];
}

/** The cards of the screen: the courses, and the modules no course names. */
export interface Grouped {
  readonly courses: readonly CourseCard[];
  /** The connected modules no course names. */
  readonly connected: readonly ModuleCard[];
  /** The catalog's modules no course names. */
  readonly catalog: readonly ModuleCard[];
}

/**
 * The courses with the cards of their grades' modules, taken out of the lists: a module of a course
 * is a row of the course's card, not a card of its own.
 */
export function grouped(
  courses: readonly CourseInfo[],
  connected: readonly ModuleCard[],
  catalog: readonly ModuleCard[] = [],
): Grouped {
  const own = new Map(connected.map((card) => [card.moduleId, card]));
  const offered = new Map(catalog.map((card) => [card.moduleId, card]));
  const named = new Set(courses.flatMap((course) => course.grades.map((grade) => grade.moduleId)));
  return {
    courses: courses
      .filter((course) => course.grades.length > 0)
      .map((course) => ({
        course,
        grades: course.grades.map(({ grade, moduleId }) => {
          const card = own.get(moduleId) ?? offered.get(moduleId);
          return {
            grade,
            moduleId,
            ...(card === undefined ? {} : { card }),
            connected: own.has(moduleId),
          };
        }),
      })),
    connected: connected.filter((card) => !named.has(card.moduleId)),
    catalog: catalog.filter((card) => !named.has(card.moduleId)),
  };
}

/** The grades of a course's card whose module is connected, from the lowest. */
export function connectedGrades(card: CourseCard): GradeCard[] {
  return card.grades.filter((grade) => grade.connected);
}

/**
 * The grade Home shows of a course, among those connected: the one the learner chose last on this
 * device, else the profile's own grade, else the lowest; none with none connected.
 */
export function gradeShown(
  connected: readonly number[],
  chosen: number | undefined,
  profileGrade: number | undefined,
): number | undefined {
  if (chosen !== undefined && connected.includes(chosen)) return chosen;
  if (profileGrade !== undefined && connected.includes(profileGrade)) return profileGrade;
  return connected.length === 0 ? undefined : Math.min(...connected);
}

/** The lowest and highest grade of a course, by its grades. */
export function gradeSpan(course: CourseInfo): { readonly from: number; readonly to: number } {
  const grades = course.grades.map((grade) => grade.grade);
  return { from: Math.min(...grades), to: Math.max(...grades) };
}
