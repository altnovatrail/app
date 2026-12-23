// The gists of the texts written for a learner and of the consent to keeping works, as the mockup has
// them word for word, in the languages of its states.
import type { Language } from "../src/i18n/language.ts";

/** The gist of each text, by its ID. */
export const LEARNER_GISTS: Readonly<
  Record<"child-notice" | "teen-notice" | "storage-consent", Readonly<Record<Language, string>>>
> = {
  "child-notice": {
    en: "You write and draw your answers, and a computer program checks them. The tutor is an AI: a computer program, not a person. It gets a picture of your work, but not your name, so do not write your name, or the names of people you know, on your work. You can take a photo of a page of your own book: the tutor finds the tasks and checks them, and it can make mistakes. You can type it a question; we do not keep it. Only your grown-up can ask for the whole answer. On NovaTrail you have a made-up name. We keep what you did, to give you the right next task, and your grown-up can delete it. Your map shows what you can do, how it grew and how much you practised; your grown-up sees it too. Nobody else sees how you are doing. If something makes you sad or scared, tell a grown-up you trust. If you are in danger right now, tell a grown-up near you.",
    ru: "Ты пишешь и рисуешь ответы, а программа их проверяет. Наставник — ИИ, программа, а не человек. Он получает картинку твоей работы, но не твоё имя, поэтому не пиши на ней своё имя и имена знакомых. Можно снять страницу своей книги: наставник найдёт задачи и проверит их, но он может ошибиться. Ему можно набрать вопрос, мы его не храним. Весь ответ может попросить только твой взрослый. В NovaTrail у тебя придуманное имя. Мы храним, что ты делаешь, чтобы давать подходящие задачи; твой взрослый может это удалить. Твоя карта показывает, что ты умеешь, как она росла и сколько ты занимаешься; взрослый видит её тоже. Больше никто не видит, как у тебя дела. Если тебе грустно или страшно, скажи взрослому, которому доверяешь. Если тебе грозит опасность прямо сейчас, скажи взрослому рядом.",
  },
  "teen-notice": {
    en: "What you write stays on your device; to be checked, a picture of it goes, with no name or ID, to OpenAI or Anthropic, and our server does not keep it unless keeping your works there is on. So write no real names. A program decides if the answer to a module's task is right. A task from a photo of your own page the AI checks itself, and it can be wrong. You can type a question to the tutor; it goes to the AI, and we do not keep it. The tutor is an AI; the adult, behind a PIN, can ask it for the whole solution. We keep a pseudonym, an avatar, your age category and country, your settings and what you have done. The adult sees your cognitive map, as you do. The operator is ALT EdTech LLC; no one buys your data. Until your country's age of digital consent, that adult decides about your data; then you confirm or withdraw that consent, and you decide. If something is wrong, tell an adult you trust.",
    ru: "Что ты пишешь, остаётся на твоём устройстве; на проверку его картинка, без имени и идентификаторов, уходит OpenAI или Anthropic, а наш сервер её не хранит, если не включено хранение работ. Поэтому не пиши настоящих имён. Верен ли ответ в задаче модуля, решает программа. Задачу с фото твоей страницы проверяет сам ИИ и может ошибиться. Наставнику можно набрать вопрос: он уходит к ИИ, мы его не храним. Наставник — ИИ; всё решение у него может попросить взрослый, за PIN-кодом. Храним псевдоним, аватар, возрастную категорию и страну, настройки и то, что пройдено в учёбе. Твою когнитивную карту взрослый видит, как и ты. Оператор — ALT EdTech LLC; твоих данных никто не покупает. До возраста цифрового согласия твоей страны о данных решает взрослый, потом — ты сам. Если что-то не так, скажи взрослому, которому доверяешь.",
  },
  "storage-consent": {
    en: "By switching this on, you agree that NovaTrail keeps the works of this profile, such as drawings and handwritten solutions, on our server, as the device holds them, never their read text; a task from paper is never kept there. Whoever decides about the profile's data agrees: an adult, for themselves or their child, or the learner, from the age at which the law of their country lets them decide. A work may tell something personal, about health too: this is explicit consent to our keeping that as well. ALT EdTech LLC keeps the works on our server in the United States so that they are not lost. Nobody reads the works we keep, and they never go to an AI provider from there. Switching off is one step, and it erases the copies on our server.",
    ru: "Включение — это согласие на то, что NovaTrail хранит работы этого профиля — рисунки, рукописные решения — на своём сервере, в том виде, в каком их держит устройство, без прочитанного текста; задача с бумаги там не хранится никогда. Согласие даёт тот, кто решает о данных профиля: взрослый — за себя или за своего ребёнка, или сам ученик — с возраста, в котором закон его страны даёт ему решать. В работе может оказаться личное, в том числе о здоровье: это явное согласие и на то, что мы это храним. ALT EdTech LLC хранит работы на сервере в США, чтобы они не пропали. Хранимых работ никто не читает, и к поставщику ИИ они оттуда не уходят. Выключить хранение можно в один шаг, и это стирает копии на сервере.",
  },
};

/** What is new in the version asked of each text, title and text, in the mockup's English. */
export const NEWS: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  "terms-of-use": [
    [
      "AI can be the one that checks",
      "A program checks the tasks of a module by their key. A task from paper an AI checks itself, and it can be wrong.",
    ],
  ],
  "privacy-policy": [
    [
      "Tasks from paper",
      "A photo of a page goes to OpenAI or Anthropic, with no name. An AI finds the tasks and checks them itself. It can be wrong, and its verdict does not count in the map. We keep no copy of the photo.",
    ],
    [
      "Questions to the tutor",
      "What is typed to the tutor goes to the same AI as it was typed. We keep none of it.",
    ],
    ["The language of a task", "We keep in which language each task was read."],
    [
      "The grown-up mode",
      "Behind the PIN an adult can ask the tutor for the whole solution or to write on the sheet. We keep only when it took part in a task.",
    ],
    [
      "Speaking to the tutor",
      "In an adult's own profile the browser can turn speech into text. We never get the sound.",
    ],
    [
      "Answers by a tap",
      "An adult can let a learner tap an answer instead of writing it. We never ask why.",
    ],
  ],
  "parent-consent": [
    [
      "Photos of pages",
      "Your child takes a photo of a page of their own book. It goes to OpenAI or Anthropic, with no name, and an AI finds and checks the tasks. It can be wrong. We keep no copy: the photo stays on the device.",
    ],
    [
      "Questions in their own words",
      "What your child types to the tutor goes to the same AI as it was typed. We keep none of it.",
    ],
    ["The language of a task", "We keep in which language your child read each task."],
    ["Your part", "We keep when you used the grown-up mode in your child's task."],
  ],
  "teen-consent": [
    [
      "Photos of pages",
      "You take a photo of a page of your own book. It goes to OpenAI or Anthropic, with no name, and an AI finds and checks the tasks. It can be wrong. We keep no copy: the photo stays on your device.",
    ],
    [
      "Questions in your own words",
      "What you type to the tutor goes to the same AI as you typed it. We keep none of it.",
    ],
    ["The language of a task", "We keep in which language you read each task."],
  ],
};
