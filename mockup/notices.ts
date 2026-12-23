// The gists of the texts written for a learner, as the mockup has them word for word, in the languages of its states.
import type { Language } from "../src/i18n/language.ts";

/** The gist of each text, by its ID. */
export const LEARNER_GISTS: Readonly<
  Record<"child-notice" | "teen-notice", Readonly<Record<Language, string>>>
> = {
  "child-notice": {
    en: "You write and draw your answers, and a computer program checks them. The tutor is an AI: a computer program, not a person. It gets a picture of your work, but not your name, so do not write names on your work. You can take a photo of a page of your own book: the tutor finds the tasks and checks them, and it can make mistakes. You can type it a question; we do not keep it. Only your grown-up can ask for the whole answer. You have a made-up name here. We keep what you did, to give you the right next task. We keep your work too, but tasks from your own book stay on this device. Your grown-up can delete it all. Your grown-up can choose a goal for the tutor, and you see it. Your map shows what you can do and how it grew. Your grown-up sees it too, and your tasks and mistakes. The tutor writes a letter about your learning; you both read it, and it can be wrong. If something makes you sad or scared, tell a grown-up you trust. If you are in danger right now, tell a grown-up near you.",
    ru: "Ты пишешь и рисуешь ответы, а программа их проверяет. Наставник — ИИ, программа, а не человек. Он получает картинку твоей работы, но не твоё имя, поэтому не пиши на ней имён. Можно снять страницу своей книги: наставник найдёт задачи и проверит их, но он может ошибиться. Ему можно набрать вопрос, мы его не храним. Весь ответ может попросить только твой взрослый. Здесь у тебя придуманное имя. Мы храним, что ты делаешь, чтобы давать подходящие задачи. Твои работы мы тоже храним, а задачи из твоей книги остаются на этом устройстве. Твой взрослый может всё это удалить. Твой взрослый может выбрать цель для наставника, и ты её видишь. Твоя карта показывает, что ты умеешь и как она росла. Взрослый видит её тоже, а ещё твои задачи и ошибки. Наставник пишет письмо о твоей учёбе; его читаете вы оба; оно может ошибаться. Если тебе грустно или страшно, скажи взрослому, которому доверяешь. Если тебе грозит опасность прямо сейчас, скажи взрослому рядом.",
  },
  "teen-notice": {
    en: "Your works in modules are kept on our server, what they tell of your health too; tasks from paper stay on your device. To be checked, a work's picture goes, with no name or ID, to OpenAI or Anthropic. Write no real names. A program judges a module's task; a task from a photo of your own page the AI checks itself, and it can be wrong. You can type the tutor a question; we do not keep it. The tutor is an AI; the adult, behind a PIN, can ask it for the whole solution. We keep a pseudonym, an avatar, your age category and country, your settings and what you have done. The adult may set a goal for the tutor; you see it. The adult sees your map, your tasks and the mistakes that repeat. An AI letter on your learning may err; you both read it. The operator is ALT EdTech LLC; no one buys your data. Until your country's age of digital consent that adult decides about your data; then you do. If something is wrong, tell an adult you trust.",
    ru: "Твои работы в модулях хранятся на нашем сервере, и то, что в них о здоровье; задачи с бумаги — на твоём устройстве. На проверку картинка работы, без имени и ID, уходит OpenAI или Anthropic. Не пиши настоящих имён. Задачу модуля судит программа; задачу с фото твоей страницы проверяет сам ИИ и может ошибиться. Наставнику можно набрать вопрос, мы его не храним. Наставник — ИИ; всё решение у него может попросить взрослый, за PIN-кодом. Храним псевдоним, аватар, возрастную категорию, страну, настройки и пройденное. Взрослый может задать цель для наставника, и ты её видишь. Взрослый видит твою карту, задачи и ошибки, которые повторяются. Письмо ИИ о твоей учёбе может ошибаться; его читаете вы оба. Оператор — ALT EdTech LLC; твоих данных никто не покупает. До возраста цифрового согласия твоей страны о данных решает взрослый, потом — ты сам. Если что-то не так, скажи взрослому, которому доверяешь.",
  },
};

/** What is new in the version asked of each text, title and text, in the mockup's English. */
export const NEWS: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  "terms-of-use": [
    [
      "AI can be the one that checks",
      "A program checks the tasks of a module by their key. A task from paper an AI checks itself, and it can be wrong.",
    ],
    [
      "Works kept on our server",
      "Works in modules are now always kept on our server, until the profile is deleted. A work may tell something about health: for your own profile, your yes here covers that too. Nobody at NovaTrail reads them. Work on tasks from paper stays on the device.",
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
    [
      "Works kept on our server",
      "Your child's works in modules are now always kept on our server, so that they are not lost and go on on another device. A work may tell something about health: your yes covers that too. Nobody at NovaTrail reads them. Work on tasks from paper stays on the device.",
    ],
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
    [
      "Works kept on our server",
      "Your works in modules are now always kept on our server, so that they are not lost and go on on another device. A work may tell something about your health: your yes covers that too. Nobody at NovaTrail reads them. Work on tasks from paper stays on your device.",
    ],
  ],
};
