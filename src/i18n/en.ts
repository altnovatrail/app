// The English dictionary, the source of every other: a key is the screen's word, a dot, then
// what the string is; its places are `{name}`, and the forms of a number are
// `plural({ one, other })`. A note to the translator is the key's JSDoc. The words that every
// screen takes alike are the glossary's.
import { type Dictionary, plural } from "./types.ts";

export const en = {
  /** The title of the document, in the browser's tab: the screen's heading, then the app's name. */
  "app.document-title": "{screen} — NovaTrail",
  /** The heading of the home screen: the name of the platform, not translated. */
  "home.title": "NovaTrail",
  /** The name of the group of buttons that choose the language of this device. */
  "language.title": "Language",
  /** app opened in a frame of another page. */
  "boot.framed": "This app opens only in a tab of its own",
  "boot.offline": "No connection",
  /** The button of the offline screen: asks again. */
  "boot.retry": "Try again",
  /** /deployment.json is not there, or not right. */
  "boot.unconfigured": "This app isn't set up",
  /** Below a failure screen a child cannot fix. */
  "boot.grown-up": "A grown-up needs to help",
  /** Over any screen once the hosting has a newer build. */
  "boot.new-version": "There is a new version of the app",
  "boot.reload": "Reload",
  /** The browser erased the site's data while app was open. */
  "boot.erased": "The data on this device was erased",
  /** The data is there but could not be read; nothing was erased. */
  "boot.unreadable": "The data on this device can't be read",
  /** The task screen's line when a write of the learner's work failed. */
  "task.not-saved": "Your work isn't saved on this device",
  /** A call of AI that gave nothing, and platform AI out of its limit: a neutral phrase. */
  "api.ai-failure": "The tutor can't answer right now",
  /**
   * The quota of platform AI for the family day is spent; the next day begins on {date} at {time},
   * later than tomorrow on the device's clock.
   */
  "api.quota": "Today's tutor time is used up. It comes back on {date} at {time}",
  /** The same, when the next family day begins today on the device's clock, at {time}. */
  "api.quota-today": "Today's tutor time is used up. It comes back today at {time}",
  /** The same, when the next family day begins tomorrow on the device's clock, at {time}. */
  "api.quota-tomorrow": "Today's tutor time is used up. It comes back tomorrow at {time}",
  "api.not-admitted": "The tutor isn't available for this profile",
  /** The limit of the adult's own AI key ran out at its provider. */
  "api.limit-reached": "The limit of your AI key is used up",
  /** The provider refused the adult's own AI key. */
  "api.key-refused": "The AI service didn't accept your key",
  /** The own key, or its provider, came with a profile that is not an adult's. */
  "api.key-not-for-profile": "This profile can't use an own AI key",
  /** The limit of the own key ran out: the spending limit the owner set at the provider. */
  "api.limit-spend": "The spending limit set for your AI key is reached",
  /** The same: the provider's limit of the key's usage tier. */
  "api.limit-tier": "Your AI key has reached the limit of its usage tier at the provider",
  /** The same: the balance of the key's account at the provider ran out. */
  "api.limit-balance": "The balance of your AI key's account has run out",
  /** The same: the provider could not take the payment. */
  "api.limit-payment": "The AI provider couldn't take the payment for your key",
  /**
   * After one of the four above, when the provider named the moment access comes back: on {date} at
   * {time}, later than tomorrow on the device's clock.
   */
  "api.access-returns": "Access comes back on {date} at {time}",
  /** The same, when access comes back today on the device's clock, at {time}. */
  "api.access-returns-today": "Access comes back today at {time}",
  /** The same, when access comes back tomorrow on the device's clock, at {time}. */
  "api.access-returns-tomorrow": "Access comes back tomorrow at {time}",
  /** Own AI keys were checked, or refused by the provider, as many times as api lets an account in its window. */
  "api.key-checks": "Too many tries with AI keys. Try again later",
  /** The same, when the next check opens on {date} at {time}, later than tomorrow. */
  "api.key-checks-later": "Too many tries with AI keys. You can try again on {date} at {time}",
  /** The same, when the next check opens today on the device's clock, at {time}. */
  "api.key-checks-today": "Too many tries with AI keys. You can try again today at {time}",
  /** The same, when the next check opens tomorrow on the device's clock, at {time}. */
  "api.key-checks-tomorrow": "Too many tries with AI keys. You can try again tomorrow at {time}",
  "api.no-consent": "A grown-up's consent is needed first",
  /** The version of the module was withdrawn, or the learner has no current version of it. */
  "api.version-gone": "This version of the module is no longer given",
  "api.not-found": "This isn't there any more",
  "api.attempt-closed": "This task is already over",
  /** The account has given as many consents for children as it may for now. */
  "api.too-many-consents": "No more consents can be given on this account for now",
  /** The learner's country raised its age of digital consent: an adult gives the age again. */
  "api.age-needed": "The learner's age needs to be given again",
  /** The version consented to does not name what the request sends: a photo of a page, a question in own words. */
  "api.not-in-consent": "This opens with a yes to the new consent",
  /** The profile or its account is deactivated by the owner: no learning and no tutor. */
  "api.deactivated": "This profile or its account is deactivated",
  /** The legal text shown is not the current one: the screen shows the current one. */
  "api.text-not-current": "The text has changed. Read it again",
  /** The learner gave their own consent, and this is theirs to decide. */
  "api.learner-decides": "The learner decides this themselves",
  /** The user of the sign-in service has no account of NovaTrail yet. */
  "api.no-access": "This account has no access yet",
  /** The sign-in could not be renewed: the sign-in window comes on a press. */
  "api.sign-in": "Sign in again",
  /** The action needs a sign-in just made. */
  "api.fresh-sign-in": "Sign in again to do this",
  /** The heading of the sign-in screen. */
  "signin.title": "Sign in",
  /** The button that opens Google's sign-in window. */
  "signin.google": "Sign in with Google",
  /** The same button while Google's window is open. */
  "signin.signing": "Signing in with Google…",
  /** Below the heading of the sign-in: what NovaTrail is. */
  "signin.intro":
    "Learn from the best teachers, think on a canvas, find the answers yourself — and the AI tutor will guide you",
  /** Below the button: an account is a grown-up's alone. */
  "signin.grown-ups":
    "Accounts are for grown-ups, 18 and over. A child learns in a profile their grown-up adds, and never signs in",
  /** The browser did not open the sign-in window. */
  "signin.blocked":
    "The browser didn't open the sign-in window. Allow pop-ups for this site and try again",
  /** The sign-in failed for a reason app cannot name. */
  "signin.failed": "The sign-in didn't go through. Try again",
  /** The fresh sign-in an action of the account asks: its heading. */
  "signin.again": "Sign in again",
  /** The fresh sign-in went to another Google account than the one of this account. */
  "signin.mismatch": "That is another Google account. Sign in with the one of this account",
  /** api still found the fresh sign-in too old. */
  "signin.not-fresh": "The sign-in is too old for this. Sign in again",
  /** Another tab still holds the sign-in of the copy's previous project. */
  "signin.other-tab":
    "The app is open in another tab with the previous sign-in. Close that tab and try again",
  /** The heading of the screen that asks for the invite code. */
  "account.invite-title": "You're invited",
  "account.invite-intro": "NovaTrail is in a closed preview. Enter the code from your invitation",
  /** The name of the code's field, drawn as four boxes of four characters. */
  "account.code-label": "Invite code",
  /** The owner's statement, a checkbox: kept by api with its date. */
  "account.adult": "I am 18 or older",
  /** Below the statement: why it is asked. */
  "account.adult-line": "Only grown-ups hold an account",
  /** Below the checkbox when "Create account" is pressed with it unticked. */
  "account.adult-needed": "Only someone 18 or older can create an account",
  "account.create": "Create account",
  /** What another account left on this device cannot be erased yet: another tab of the app holds it. */
  "account.held":
    "Another account's data on this device can't be erased yet. Close the app's other tabs and try again",
  /** api did not take the invite code. */
  "account.code-not-accepted": "This code isn't valid or has been used",
  /** Below the boxes of the code. */
  "account.code-hint": "Tap the boxes to paste the code from your invitation",
  /** Below the field when "Continue" is pressed with it empty. */
  "account.code-needed": "Enter the invite code",
  /** From the code to the statement and the texts. */
  "account.next": "Continue",
  /** Below the code: the sign-in is done, the account is not yet. */
  "account.signed-in": "Signed in with Google",
  /** The heading of the step of the statement and the texts. */
  "account.agree-title": "Create your account",
  "account.agree-intro": "One account holds your own profile and your children's. Only you sign in",
  /**
   * The owner accepts both legal texts, a checkbox: api keeps the versions in force.
   * Each name is a link to its legal page.
   */
  "account.texts": "I agree to the {terms} and the {policy}",
  "account.texts-policy": "Privacy Policy",
  "account.texts-terms": "Terms of Use",
  /** Below the checkbox when "Create account" is pressed with it unticked. */
  "account.texts-needed": "To create an account, accept the Privacy Policy and the Terms of Use",
  /** api has newer versions of the texts than the screen showed: they are shown anew, unticked. */
  "account.texts-changed": "The texts have changed. Read them again and accept them",
  /** Below the checkboxes: each text is in English and in force, its gist in the screen's language. */
  "account.texts-note": "Each text is in English, the one in force, with its gist in your language",
  /** What a screen reader hears while the next screen is read, after 0.3 s. */
  "wait.label": "Loading",
  /** The gist of a legal text, in the language of the screen, above the text. */
  "legal.gist": "In short",
  /** At the foot of a legal text's sheet: its page, with the whole text. */
  "legal.full": "Read the full text",
  /** On a screen in another language than English: the legal text in force is the English one. */
  "legal.english-in-force": "The text is in English, and the English text is the one in force",
  /** Above a translation of a legal text, which has no force of its own. */
  "legal.translation": "Translation, for reading only",
  /** Above the English text of a legal text, the one in force. */
  "legal.original": "The text in force, in English",
  /**
   * The list of the legal pages, its heading, and the button to it on the sign-in screen: it holds
   * the word "privacy".
   */
  "legal.title": "Privacy and legal information",
  "legal.intro":
    "The privacy policy, the terms of use and the consent are the texts of the operator of this copy of the app",
  /** The way back before a legal page's heading, a button that shows its icon alone. */
  "legal.back": "Back to the list",
  "legal.privacy-policy": "Privacy Policy",
  "legal.terms-of-use": "Terms of Use",
  "legal.storage-consent": "Consent to keeping works on the server",
  "legal.parent-consent": "A parent’s consent",
  "legal.teen-consent": "A teen’s consent",
  "legal.child-notice": "For you",
  "legal.teen-notice": "For you",
  "legal.accessibility": "Accessibility",
  "legal.notices": "Licenses and third-party notices",
  /** The page of the section Who we are of the privacy policy in force, and its button. */
  "legal.operator": "Who runs this copy of the app",
  /** Below a legal text's heading: the number of its version and the day it came into force. */
  "legal.version": "Version {version}, in force since {date}",
  /** On the sheet of a learner's own text, whose page alone says since when. */
  "legal.version-own": "Version {version}",
  /** api gives no version of the text in force: none was approved, or this copy has none. */
  "legal.none": "This copy of the app has no version of this text in force",
  /** On a text's page: its next version, which does not apply yet. */
  "legal.next-coming": "Version {version} of this text applies from {date}",
  "legal.next-read": "Read version {version}",
  /** The title of the page of a text's next version; {text} is the text's name. */
  "legal.next-page": "{text}: the next version",
  /** Below the heading of a next version: the number of its version and the day it applies from. */
  "legal.next-version": "Version {version}, applies from {date}",
  /** Below it: the version that is in force until that day. */
  "legal.next-until": "Until then, version {version} is in force",
  /** What a learner's adult can withdraw before a next version applies: the keeping of works. */
  "legal.next-withdraw":
    "Before it applies, you can withdraw a consent you gave in the app: keeping works on the server is switched off on a profile's page in the section for adults",
  "legal.next-none": "This text has no next version now",
  "legal.current-read": "Read the version in force",
  /** In the title of a next version shown in place, after the text's own title. */
  "legal.next-summary": "version {version}, applies from {date}",
  /** Its button, which names the text too: two texts may have next versions of one number. */
  "legal.next-open": "Read {text}, version {version}",
  /** On the page Who runs this copy: which version of the policy the section is from. */
  "legal.operator-from": "From the Privacy Policy, version {version}, in force since {date}",
  "legal.operator-none": "This copy's privacy policy has no section on who runs it",
  "legal.operator-no-policy": "This copy of the app has no privacy policy in force",
  "legal.operator-policy": "Read the whole privacy policy",
  "legal.notices-intro":
    "The app is free software under the Apache License, Version 2.0. Its build includes software by others, each under its own license. Below are their notices and the text of the license, in English, as they come with the app",
  /** The heading above the file NOTICE, as it is; the name of the file stays. */
  "legal.notice-file": "Notices (NOTICE)",
  /** The heading above the file LICENSE, as it is; the name of the file stays. */
  "legal.license-file": "License (LICENSE)",
  "license.title": "The module's license and notices",
  "license.intro":
    "The module's author gives it under this license. Its text and the notices are below, as they come with the module",
  /** The terms of the module whose license the page shows, from its manifest. */
  "license.module": "Module",
  "license.version": "Version",
  /** The license of the module by its name, an identifier of the SPDX list such as Apache-2.0. */
  "license.name": "License",
  /** The module came with no LICENSE, which the module format does not allow. */
  "license.no-license": "No file LICENSE came with the module",
  /** The module has no NOTICE, which the module format allows. */
  "license.no-notice": "The module has no file NOTICE",
  /** The chip under the page's heading: the standard and its level, as the mockup has it. */
  "accessibility.level": "WCAG 2.2 · level AA",
  "accessibility.standard": "The standard",
  /** The names of the criteria are those of WCAG 2.2. */
  "accessibility.standard-text":
    "The app is made to meet the Web Content Accessibility Guidelines, WCAG 2.2, at level AA, and two criteria of level AAA beyond it: 2.5.5 Target Size (Enhanced), so that every button is at least 44 by 44 pixels, and 2.3.3 Animation from Interactions, so that nothing moves when the device asks for reduced motion",
  "accessibility.partly": "In the places below, the app does not meet the standard yet",
  "accessibility.gaps": "Where the app does not meet it yet",
  /** The terms of each place where the app does not meet the standard. */
  "accessibility.criteria": "Criteria",
  "accessibility.why": "Why",
  "accessibility.instead": "What there is instead",
  "accessibility.when": "When this changes",
  "accessibility.handwriting": "Answering in handwriting",
  "accessibility.handwriting-criteria":
    "2.1.1 Keyboard, level A; 2.5.1 Pointer Gestures, level A; 2.5.7 Dragging Movements, level AA",
  "accessibility.handwriting-why":
    "A solution on the sheet is written by hand: with a finger, a stylus or a mouse. It cannot be typed on a keyboard, and a task without answer options cannot be answered with a tap",
  "accessibility.handwriting-instead":
    "A task with answer options is answered with a tap or from the keyboard, and with “Answer by a tap” on the profile’s page they stand open at once. Everything else in the app works so too",
  "accessibility.handwriting-when":
    "Once a task without options has a second way to answer, such as a keyboard or buttons with digits. The platform has not chosen it yet",
  /** The sheet's own scrolling, which canvas declares. */
  "accessibility.moving": "Moving the sheet",
  "accessibility.moving-criteria": "2.5.7 Dragging Movements, level AA",
  /** Hand is the canvas's own tool, in its words. */
  "accessibility.moving-why":
    "With a single pointer, the sheet moves only by dragging it: with the Hand tool under a finger, a stylus or a mouse, with one finger once a stylus has written on it, and with two fingers always. The sheet has no buttons that move it. A task from paper over its sheet is moved by dragging its grip",
  "accessibility.moving-instead":
    "A mouse wheel, a trackpad and the arrow keys move the sheet across and down once it has the focus, and the arrow keys move a task from paper by its grip",
  "accessibility.moving-when":
    "There is no date: buttons that move the sheet come back only if the platform decides so",
  /** The buttons of a task's options on the tracing paper, which canvas declares; Fit is its word. */
  "accessibility.options": "The size of a task's options",
  "accessibility.options-criteria":
    "2.5.5 Target Size (Enhanced), level AAA; 2.5.8 Target Size (Minimum), level AA",
  "accessibility.options-why":
    "The options of a subject's task are part of its text over the sheet and grow and shrink with it. As the task opens, each is at least 44 by 44 pixels, but it becomes smaller once the learner makes the task smaller or zooms the sheet out",
  "accessibility.options-instead":
    "Larger and Fit on the task, and Zoom in, make the options bigger, and the keyboard reaches each of them at any size",
  "accessibility.options-when": "There is no date: the options stay the size of the task's text",
  /** Check and Not yet are the words of the task screen, Can't read this its reading's. */
  "accessibility.check": "Sending an answer with Check",
  "accessibility.check-criteria": "3.3.4 Error Prevention (Legal, Financial, Data), level AA",
  "accessibility.check-why":
    "Check sends the answer at once, with no question before it and no undo after: it is checked and counts in the learner's progress. A question before every check would get in a child's way",
  "accessibility.check-instead":
    "A wrong answer does not end the task: after Not yet, the learner can change the work and check it again. Work that can't be read comes back with Can't read this",
  "accessibility.check-when":
    "Once the second way to answer lets an answer be changed before it is checked",
  /** A frame drawn round a task the AI missed on the photo of a page. */
  "accessibility.framing": "Framing a task on a photo by hand",
  "accessibility.framing-criteria": "2.1.1 Keyboard, level A",
  "accessibility.framing-why":
    "A task the AI missed on the photo of a page is framed by drawing round it, or by tapping two of its corners: with a finger, a stylus or a mouse. A frame can't be drawn from the keyboard",
  "accessibility.framing-instead":
    "The tasks the AI found are picked and left out from the keyboard, and Retake takes a new photo",
  "accessibility.framing-when":
    "There is no date: a frame from the keyboard would need a way to point at a place on the photo",
  "accessibility.paper": "Solving a task from paper",
  "accessibility.paper-criteria": "2.1.1 Keyboard, level A",
  "accessibility.paper-why":
    "A task from a photo of a page is solved in handwriting, on the sheet or on the task over it: with a finger, a stylus or a mouse. Its solution cannot be typed on a keyboard",
  "accessibility.paper-instead":
    "Moving the task and hiding it, the list of the tasks, Hint and Check work from the keyboard. The tasks of a subject have options to choose among",
  "accessibility.paper-when":
    "There is no date: a task from paper has no answers to choose among, and the platform has not chosen a second way to write a solution",
  "accessibility.checked": "How it is checked",
  "accessibility.checked-text":
    "Automated checks run on every change to the app's code: the rules of WCAG 2.2 that a program can find, the size of buttons, a screen 320 pixels wide, forced colors and reduced motion. Checks by people, with the screen readers VoiceOver, TalkBack and NVDA on tablets and computers, have not been done yet",
  "accessibility.contact": "If something is hard to use",
  "accessibility.contact-text":
    "Write to the operator of this copy of the app if something in it is hard to use, or if you need what this page says in another form. How to reach the operator is in the privacy policy. Please write no personal details of a child",
  /** The button to the section Who we are of the privacy policy in force. */
  "accessibility.operator": "Who runs this copy and how to reach them",
  /** The heading of the screen that makes the owner's own profile as a learner. */
  "profile.title": "Your learner profile",
  /** The button of the avatars, before one is chosen and after. */
  "profile.avatar-choose": "Choose an avatar",
  "profile.avatar-change": "Change the avatar",
  /** Below the owner's fields: the name's bounds, and why no age is asked. */
  "profile.owner-hint":
    "A made-up name, up to 30 characters. A grown-up's profile needs no age: you stated that you are 18 or older",
  /** The avatars of the set (src/account/avatars.ts), each by its picture. */
  "avatar.peak": "Peak",
  "avatar.rocket": "Rocket",
  "avatar.leaf": "Leaf",
  "avatar.star": "Star",
  "avatar.moon": "Moon",
  "avatar.wave": "Wave",
  "avatar.sun": "Sun",
  "avatar.bolt": "Bolt",
  /** The name a learner goes by: never a real one. */
  "profile.pseudonym": "Pseudonym",
  "profile.pseudonym-hint": "Not a real name, up to 30 characters",
  "profile.pseudonym-length": "From 1 to 30 characters",
  "profile.country": "Country",
  /** The first choice of the list of countries, before one is chosen. */
  "profile.country-choose": "Choose a country",
  /** api does not take learners from the country chosen. */
  "profile.country-not-accepted": "NovaTrail doesn't take learners from this country yet",
  "profile.create": "Continue",
  /** The heading of the choice of the learner. */
  "choose.title": "Who is learning?",
  "choose.intro": "Choose a profile",
  /** Below a profile's name: whose it is. */
  "choose.owner": "You · grown-up",
  /** On the owner's card while a legal text asked anew waits for their answer. */
  "choose.asked": "New terms to read",
  "choose.learner": "Learner",
  /** On a profile's card: the look of the card's one button, not a button of its own. */
  "choose.start": "Start",
  /** The card that adds a learner, and who it is for. */
  "choose.add": "Add a learner",
  "choose.add-why": "A child or a teen",
  /** Under the heading while the account holds a child: the owner's profile is behind the PIN. */
  "choose.intro-locked":
    "Choose a profile. Yours opens with the PIN while children learn on this device",
  /** Under the heading at three children, in place of the card that adds one. */
  "choose.full": "3 of 3 children. To add another, delete a profile in Settings",
  /** Below a child's name: a teen whose profile waits for their own consent. */
  "choose.waits": "Waits for their own consent",
  /** A child's profile shut till its age is given again, one waiting for a parent's consent, and one whose year is past. */
  "choose.age": "Age to give again",
  "choose.waits-parent": "Waits for a grown-up’s consent",
  "choose.age-due": "Learner · age to give again",
  /** Said of the owner's card, whose lock shows it, while the account holds a child. */
  "choose.locked": "Opens with the PIN",
  /** A child's card deactivated by the owner: muted, its data kept; "Open" opens its own window. */
  "choose.off": "Deactivated",
  "choose.open": "Open",
  /** The window of a deactivated child's profile, past the PIN on its card. */
  "off.title": "{name}’s profile is deactivated",
  "off.line-consent":
    "{name}’s profile is paused since {since}: you did not agree to the new consent. A yes brings it back. On {due} it is deleted",
  "off.line":
    "Since {since}, {name} doesn’t learn and the tutor is off. Nothing is lost. Unless you reactivate it, it is deleted on {due}",
  "off.reactivate": "Reactivate",
  "off.delete": "Delete the profile",
  /** The same window of a teen who agreed themselves, opened with no PIN. */
  "off.own-line":
    "Since {since}, no learning and no tutor; nothing is lost. A grown-up reactivates it with the PIN. You agreed yourself, so you may export your profile, or withdraw your consent, which deletes it",
  "off.grown-up": "A grown-up: reactivate or delete",
  "off.reactivating": "Reactivating the profile…",
  /** The grown-ups' PIN, asked before the owner's profile and before adding a learner. */
  "pin.enter": "Enter your PIN",
  "pin.owner": "Your profile opens with the grown-ups’ PIN while children learn on this device",
  "pin.add": "To add a learner",
  /** A wrong PIN: how many more may be tried before the input closes. */
  "pin.wrong": plural({
    one: "Wrong PIN. {count} more try",
    other: "Wrong PIN. {count} more tries",
  }),
  /** Too many wrong PINs: the input opens again at this time. */
  "pin.locked": "Too many wrong PINs. Try again at {time}",
  "pin.locked-later": "Too many wrong PINs. Try again later",
  "pin.checking": "Checking the PIN…",
  /** The PIN set at the first child: its heading, then the same four digits again. */
  "pin.set": "Set a PIN for grown-ups",
  "pin.again": "Enter the PIN again",
  "pin.set-line":
    "Children will learn on this device. Your profile, Settings and adding a learner open with this PIN",
  "pin.differ": "The two PINs differ. Set it again",
  "pin.setting": "Setting the PIN…",
  /** A forgotten PIN: the link at the PIN's foot, the fresh sign-in's why, then the new PIN's step. */
  "pin.forgot": "Forgot the PIN? Sign in again",
  "pin.reset-why":
    "To set a new PIN, sign in with Google once more: it shows that the account’s grown-up is here",
  /** An account that holds a child and has no PIN: why the fresh sign-in comes before one is set. */
  "pin.none": "No PIN is set yet. Sign in with Google to set one: it shows that a grown-up is here",
  "pin.new-step": "A new PIN",
  "pin.new": "Set a new PIN",
  "pin.new-line":
    "The old PIN no longer opens anything. Your profile, Settings and adding a learner open with the new one",
  /** What the PIN opens when Settings is reached on a child's profile by its address. */
  "pin.settings": "To open Settings",
  "pin.age": "To give {name}’s age again",
  /** What the PIN opens: a deactivated child's profile, its deactivation and its return. */
  "pin.off": "To open {name}’s deactivated profile",
  "pin.deactivate": "To deactivate {name}’s profile",
  "pin.reactivate": "To reactivate {name}’s profile",
  /** The bar of the steps of adding a learner: before the PIN is set, then the step of three. */
  "add.before-first": "Before the first child",
  "add.step": "Add a learner · {step} of 3",
  "add.title": "A new learner",
  "add.language": "Language",
  "add.name-hint":
    "A made-up name, never a real one: it shows on the profile and its work. The language is that of the profile’s screens and of a module’s texts on them, and Settings change it",
  "add.age-title": "Age and country",
  /** Under the heading of the step of the age: the learner's made-up name. */
  "add.age-lede": "{name} · how old, and where they live",
  "add.age": "Age",
  "add.age-choose": "Choose",
  "add.age-years": plural({ one: "{count} year", other: "{count} years" }),
  /** The pop-over of the ages, and the line under them. */
  "add.ages": "Age in years",
  "add.ages-note": "Years. Only the age category is kept",
  "add.age-hint":
    "We keep only the age category, never the age or a date of birth. From the age of digital consent in their country, a teen agrees in their own profile",
  "add.age-needed": "Choose an age",
  "add.consent-title": "A parent’s consent",
  "add.consent-lede": "Read what NovaTrail keeps, and why, before you agree",
  /** The frame of the gist of the text of a parent's consent, and its caption. */
  "add.gist": "The gist of the parent’s consent",
  "add.gist-caption": "The gist",
  "add.read-whole": "Read the whole text",
  /** The owner's mark, which gives a parent's consent under the text. */
  "add.mark": "I am {name}’s parent or legal guardian and I agree",
  "add.mark-needed": "Tick the box to give your consent",
  "add.teen-instead":
    "From the age of digital consent in their country, a teen agrees in their own profile instead",
  /** No version of the text in force takes the mark yet: a teen's profile is made all the same. */
  "add.no-mark":
    "A parent’s consent by your mark is not in force yet. A teen’s profile can be made now, a younger child’s once it is",
  "add.needs-mark":
    "{name} is below the age of digital consent in their country: their profile can be made once a parent’s consent by your mark is in force",
  "add.text-changed": "The text has changed. Read it again before you agree",
  "add.create": "Create the profile",
  "add.creating": "Creating the profile…",
  /** A learner from the age of digital consent of their country: the profile waits for them. */
  "add.teen-title": "{name} agrees in their profile",
  "add.teen-line":
    "At {name}’s age in {country}, a learner decides about their own data. The profile is made; before the first task, {name} reads what NovaTrail keeps and agrees in it",
  "add.done": "Done",
  /** The age of a child's profile given again: the bar, its button and its wait, and a teen's answer. */
  "age.step": "{name}’s age · {step} of 2",
  "age.title": "{name}’s age",
  "age.give": "Give the age",
  "age.needs-mark":
    "{name} is below the age of digital consent in their country: their profile opens once a parent’s consent by your mark is in force",
  "age.giving": "Giving the age…",
  "age.teen-line":
    "At {name}’s age in {country}, a learner decides about their own data. Before the next task, {name} reads what NovaTrail keeps and agrees in their profile, or withdraws the consent",
  /**
   * A learner's own consent, in their profile before their first task: its heading, the line under
   * it with their made-up name, the frame of the gist, how it is withdrawn, its two buttons and the
   * wait of the first.
   */
  "own.title": "Your consent",
  "own.lede": "{name}, read what NovaTrail keeps, and why, before you agree",
  "own.gist": "The gist of your consent",
  "own.withdraw-hint":
    "You can withdraw it any time, in one step, from your profile’s menu: that deletes your profile and its data",
  "own.agree": "I agree",
  "own.not-now": "Not now",
  "own.giving": "Giving the consent…",
  /** The profile's menu of a learner who agreed themselves: the withdrawal, its question and its wait. */
  "own.withdraw": "Withdraw my consent",
  "own.withdraw-title": "Withdraw your consent, {name}?",
  "own.withdraw-line": "Your profile and everything of it are deleted on every device.",
  "own.withdraw-yes": "Withdraw",
  "own.withdrawing": "Withdrawing the consent…",
  /** A teen whose parent's consent stands, asked for their own. */
  "own.confirm-lede":
    "{name}, until now a parent’s consent stood for you. At your age in {country}, you decide: read what NovaTrail keeps, and why, then agree or withdraw it",
  /**
   * A learner's own text — what NovaTrail does with their work —, as their profile first opens on the
   * device and at each new version: its heading, the line with their made-up name, the button that
   * opens the profile and the line that it stays in their menu; and its row there.
   */
  "notice.title": "For you",
  "notice.lede": "{name}, this is what NovaTrail does with your work.",
  "notice.ok": "Got it",
  "notice.again": "You can find it again in your menu, any time.",
  "notice.row": "What we keep about you",
  /** A legal text asked anew: whose question it is, what is new, the answers, and what a no does. */
  "renew.step": "{step} of {count}",
  "renew.caption": "What is new",
  "renew.answer": "Your answer",
  "renew.go": "Continue",
  "renew.sending": "Sending your answer…",
  "renew.terms-title": "New terms and privacy policy",
  "renew.terms-lede": "Here are the main things that are new",
  "renew.terms-yes": "I accept the terms of use and the privacy policy",
  "renew.terms-no": "I don’t accept",
  "renew.terms-foot": "Until you answer, children learn on without what is new",
  "renew.child-title": "{name}: your consent again",
  "renew.child-lede":
    "Photos of pages and questions in their own words need your yes. Until then they are off",
  "renew.child-yes": "I am {name}’s parent or legal guardian and I agree",
  "renew.child-no": "No: pause {name}’s profile",
  "renew.child-foot":
    "After a no {name} can’t learn. We keep everything for 12 months, then delete it. A yes within that time brings the profile back",
  "renew.own-title": "Your consent again",
  "renew.own-lede":
    "{name}, photos of pages and questions in your own words need your yes. Until then they are off",
  "renew.own-no": "No: delete my profile",
  "renew.own-foot":
    "A no withdraws your whole consent, and your profile is deleted with everything in it. We ask once more first",
  "renew.out-title": "You don’t accept the new terms",
  "renew.out-line":
    "Then the account can’t go on. Take a copy of everything, then deactivate the account or delete it. Nothing happens until you choose",
  /** In the place of what waits for a yes: who gives it, or that they are asked soon. */
  "closed.photos": "Photos open when your grown-up says yes",
  "closed.photos-own": "Photos open when you say yes",
  "closed.photos-soon": "Photos are closed for now. The question about them comes soon",
  "closed.questions": "Your own questions open when your grown-up says yes",
  "closed.questions-own": "Your own questions open when you say yes",
  "closed.questions-soon": "Your own questions are closed for now. Hints work as always",
  "closed.ask": "Ask a grown-up",
  "closed.answer": "Read and answer",
  "closed.title": "Your grown-up says yes first",
  "closed.line":
    "Photos of pages and your own questions open after that. Everything else works as always.",
  "closed.grown-up": "I’m the grown-up: answer",
  /**
   * Keeping their works on the server, asked of a learner who decides about their own data: from the
   * switch of their menu, or, once they confirmed a parent's consent, of what a grown-up had switched
   * on. Learning is the same either way, which the screen says; no comes first.
   */
  "keep.switch": "Keep my works on the server",
  "keep.title": "Keep your works on our server?",
  "keep.menu-lede": "{name}, this is up to you. Learning is the same either way.",
  "keep.confirm-lede":
    "{name}, a grown-up switched this on before. Now you decide. Learning is the same either way.",
  "keep.menu-no":
    "No: your works stay on your device alone, as now. The browser may erase them by itself.",
  "keep.confirm-no":
    "No: the copies on our server are erased. Finished works are only there: if you want them, export your profile first.",
  "keep.yes-line":
    "Yes: a copy of each work is on our server too, so that it isn’t lost with the device.",
  "keep.gist": "The gist of the consent to keeping works",
  "keep.no": "No, don’t keep them",
  "keep.yes": "Yes, keep them",
  "keep.export-first": "Export my profile first",
  "keep.after":
    "After a no we don’t ask again for a year. You can switch it on or off in your menu any time.",
  "keep.on": "Switching on…",
  "keep.off": "Switching off…",
  /** The browser says its user declines what is not needed: it is the no, and nothing is asked. */
  "keep.signal-title": "We stop keeping your works",
  "keep.signal-lede":
    "{name}, a grown-up had switched on keeping your works on our server. This browser tells sites to leave out what isn’t needed, so we take that as your no.",
  "keep.signal-no":
    "Press OK, and the copies on our server are erased. Finished works are only there: if you want them, export your profile first. Learning is the same.",
  "keep.signal-ok": "OK",
  "keep.signal-after": "You can switch it on yourself in your menu any time.",
  /** Switches to the choice of the learner. */
  "learner.switch": "Switch learner",
  /** The profile's menu: its dialog, its pill by the pseudonym it shows, the learner in it. */
  "learner.menu": "Profile menu",
  "learner.menu-button": "{pseudonym}, profile menu",
  "learner.now": "Learning now",
  /** The profile's menu: the way to the section for adults, and back to the menu from Help. */
  "learner.settings": "Settings",
  "learner.back": "Profile",
  /** Settings on a child's profile, behind the grown-ups' PIN inside the menu. */
  "learner.settings-locked": "Settings, behind the PIN",
  "learner.grown-ups": "For grown-ups",
  /** After the words of a button that asks the PIN, to a screen reader, where the eye sees a lock. */
  "learner.behind-pin": ", behind the PIN",
  "learner.pin": "Enter the PIN",
  /** The hint mode on the profile's page: its group, and each mode's title, "Show where" with its line. */
  /** The profile's page: the options of a task open at once, with no writing asked. */
  "answers.title": "Answers",
  "answers.tap": "Answer by a tap",
  "answers.tap-line":
    "In tasks with answer options {pseudonym} taps an answer and need not write it. Tasks from paper are solved in writing, as before",
  "answers.tap-own":
    "In tasks with answer options you tap an answer and need not write it. Tasks from paper are solved in writing, as before",
  "hints.title": "Hints",
  "hints.questions-line": "The tutor asks about a step of the work",
  "hints.questions": "Questions only",
  "hints.where": "Show where",
  "hints.where-line":
    "After “Not yet” the tutor also underlines where the mistake is — and corrects nothing",
  /** The adult's Help in the profile's menu: three things, and three pages. */
  "help.ai": "The tutor is an AI",
  "help.ai-text":
    "A computer program, not a person. The AI checks a task from paper, a program the rest. If the AI read your work wrongly, write it again, or tell the operator with Report a problem at the task",
  "help.name": "Your name is made up",
  "help.name-text": "Write no real names in the work",
  /** A learner's Help under 18: who the tutor is, where to turn, and the made-up name. */
  "help.child-ai": "Who is the tutor?",
  "help.child-ai-text":
    "An AI — a computer program, not a person. The AI checks a task from your paper, a program the rest",
  "help.child-sad": "If something makes you sad or scared",
  "help.child-turn": "Tell a grown-up you trust right away",
  "help.child-name": "Your name stays yours",
  "help.child-name-text": "Here you have a made-up name. Don’t write your real one on your work",
  "signout.button": "Sign out",
  /** After "Erase everything on this device", whose erasure the browser did not finish. */
  "signout.left": "Not all of it was erased. The app finishes at the next start",
  /**
   * After the account's deletion, on the sign-in screen, when Google did not say that its link was
   * taken back. "Linked apps" is the name of Google's own page, as its help has it.
   */
  "account.link-left":
    "Account deleted. The link with Google may still be there: you can remove it in your Google Account, on the “Linked apps” page",
  "common.cancel": "Cancel",
  /** A button that shows its icon alone, ×, and its tooltip: closes a pop-over or a panel. */
  "common.close": "Close",
  "common.retry": "Try again",
  /** Puts a card away once it is read. */
  "common.ok": "OK",
  /**
   * The captions of the other buttons that show an icon alone, each the button's name and its
   * tooltip: back, a chevron; the previous and the next task, ‹ ›; Help; the tutor's button at
   * the edge of the screen; the grabber of the tutor's sheet on a phone, by what it does next.
   */
  "icon.back": "Back",
  "icon.previous-task": "Previous task",
  "icon.next-task": "Next task",
  "icon.help": "Help",
  "icon.tutor": "Tutor",
  "icon.full-screen": "Full screen",
  "icon.half-screen": "Half screen",
  /** The camera's shutter, a white ring. */
  "icon.take-photo": "Take photo",
  /** The camera's way to a picture the device keeps, in place of the camera. */
  "icon.choose-photos": "Choose from photos",
  /** The cross and the corner of a frame the learner drew round a task the AI missed. */
  "icon.remove-frame": "Remove the frame",
  "icon.resize-frame": "Resize the frame",
  /**
   * The row of places of Home, Subjects, the skill map and the cognitive map, and the phone's tab
   * bar: its name and its places, and
   * For grown-ups; Help is the bar's.
   */
  "nav.title": "Main",
  "nav.home": "Home",
  "nav.subjects": "Subjects",
  "nav.cognitive": "Cognitive map",
  /** Home: its title and heading, no pseudonym — the profile's menu has it. */
  "home.screen": "Home",
  /**
   * Subjects, the catalog of the server: its heading, the connected modules by their
   * count, the others, and a connected module's mark.
   */
  "catalog.title": "Subjects",
  "catalog.connected": "Connected · {count}",
  "catalog.more": "More on this server",
  "catalog.is-connected": "Connected",
  /** At the title of a module's map: the pop-over of the connected modules, and its button. */
  "skillmap.modules": "Connected modules",
  "skillmap.module": "Module: {module}",
  /** The profile's menu: whose profile it is. */
  "learner.yours": "Your profile",
  /** The notifications at the top right, inside the app alone. */
  "bell.title": "Notifications",
  "bell.none": "Nothing new yet",
  "bell.later": "Notifications will appear here",
  /** The bell's description while it holds notices this device has not shown. */
  "bell.new": "{count} new",
  /** A notice of a legal text's next version: its name, when it applies, what is in force till then. */
  "bell.next-title": "{text}: version {version}",
  "bell.next-when": "Applies from {date}.",
  "bell.next-until": "Until then, version {version} is in force.",
  "bell.next-storage":
    "A profile keeps its works on the server: if you don't agree, turn that off in Settings before that day.",
  /** The same to a learner who decides on their works themselves: the switch is in their own menu. */
  "bell.next-storage-own":
    "Your works are kept on the server: if you don't agree, switch that off in your menu before that day.",
  /** How a goal of the profile ended, under its area's title, and an earlier end of it. */
  "bell.goal-reached": "Reached",
  "bell.goal-nothing-left": "Removed: nothing is left to do",
  "bell.goal-month": "Removed: a month passed",
  "bell.goal-removed": "Removed",
  /** The captions of the bell's sections, its scrolling list, and "N more" of a goal's earlier ends. */
  "bell.documents": "Documents",
  "bell.goals": "Goals",
  /** The ends of the children's goals, in the bell of the account's owner alone. */
  "bell.children-goals": "Children's goals",
  "bell.child-goal": "{name} · {area}",
  "bell.child-goal-next": "The next one is set in {name}'s profile, on the cognitive map",
  "bell.remove-child-goal": "Remove the notification of {name}'s goal “{area}”",
  "bell.list": "List of notifications",
  "bell.more": "{count} more",
  /** The trash of the heading, and the × of a line, named with what it removes. */
  "bell.clear": "Remove all notifications",
  "bell.remove-line": "Remove the notification: {title}",
  "bell.remove-goal": "Remove the notifications of the goal “{area}”",
  /** The bar of a removal, and its way back. */
  "bell.removed-one": "Notification removed",
  "bell.removed-many": "Notifications removed",
  "bell.undo": "Undo",
  /** The tooltip of the tutor's button at the top right of Home, shut until the tutor comes there. */
  "tutor-home.later": "Tutor — comes later",
  /** The heading of the learner's home: the modules connected to the profile. */
  "subjects.title": "My subjects",
  /** A module's kind on Home: the engine leads, or its skills go in a chain. */
  "home.adaptive": "Adaptive",
  "home.sequential": "Sequential",
  /** The kind of a module solved on the sheet: its tasks are made in advance and never change. */
  "home.sheet": "Fixed set",
  /** Under its title: how many tasks its page holds; AI checks them. */
  "home.sheet-stat": plural({
    one: "{count} task · checked by AI",
    other: "{count} tasks · checked by AI",
  }),
  /** The name of its squares, one for each task, in the page's order. */
  "home.sheet-dots": "Tasks: {solved} solved, {left} not yet",
  /** The tile of its tasks: its title, and under it how many are solved and which is next. */
  "home.sheet-tasks": "Ready-made tasks, in order",
  "home.sheet-solved": "Solved {solved} of {count}",
  "home.sheet-next": "next, task {next}",
  /** What a module's kind means, in the pop-over of its mark: the button's name, then its lines. */
  "home.kind-what": "{kind}: what it means",
  "home.kind-ok": "Got it",
  "home.adaptive-sub": "The module adapts to the learner",
  "home.adaptive-pick":
    "The tutor picks the next task by how the last ones went: not too easy and not too hard",
  "home.adaptive-dots":
    "The squares under the title are the module's skills: green mastered, orange time to review, blue in progress",
  "home.adaptive-review":
    "A mastered skill comes back for review in time, so that it is not forgotten",
  "home.adaptive-check": "Whether a solution is right, a program checks",
  "home.sheet-sub": "The tasks of this module are the same for everyone and never change",
  "home.sheet-order":
    "The tasks are made in advance and go in order: they do not adapt to the learner and do not grow by themselves",
  "home.sheet-squares": "The squares under the title are tasks: green solved, grey not yet",
  "home.sheet-ai": "AI checks the solution",
  "home.sheet-skills": "Solved tasks mark no skill mastered",
  /**
   * A course on Home: the pill of the grade shown and its pop-over, the course's grades — those
   * connected, how much of each is mastered, the profile's own; those not, which lead to Subjects.
   */
  "home.grade-pick": "{grade}: choose the grade",
  "home.grades": "Grades of {course}",
  "home.grade-yours": "your grade",
  "home.grade-off": "Not connected",
  "home.grades-link": "Connect grades in Subjects",
  /** Under a course's title, after how much of the grade shown is mastered. */
  "home.course-more": plural({ one: "{count} more grade", other: "{count} more grades" }),
  /** The mark of a course AI runs, the name of its button, and its pop-over. */
  "home.evolving": "Evolving",
  "home.evolving-what": "{kind}: AI runs this course. What it means",
  "home.evolving-sub": "AI runs this course, and it changes over time",
  "home.evolving-tasks": "AI writes the tasks from the idea of each topic",
  "home.evolving-improves":
    "The course changes: its author and AI fix unclear tasks and add new topics",
  "home.evolving-check": "Whether a solution is right, a program checks, not AI",
  /**
   * The hint of a skill, opened from its cell on a card: its name, the skill and its state; what the
   * state means for that one skill; and how many tasks of its pool have had an attempt.
   */
  "home.dots-name": "{skill}, {state}",
  "home.dots-mastered": "The learner solves such tasks with confidence",
  "home.dots-time-to-review": "Mastered, but not met for a while: the tutor will give a task soon",
  "home.dots-in-progress": "The tutor gives tasks on this skill now",
  "home.dots-ready-to-start": "The skills it builds on are done",
  "home.dots-locked": "The skills it builds on come first",
  "home.dots-needs-tutor": "Its tasks need the tutor, not open for this profile yet",
  "home.dots-no-tasks": "No tasks here for this age yet",
  "home.dots-done": "Tasks done",
  "home.dots-done-count": "{done} of {all}",
  /** The legend of the squares of a card on the sheet, opened from them: its tasks. */
  "home.dots-tasks": "The module's tasks",
  "home.dots-tasks-sub": plural({
    one: "Each square is one task, {count} in order",
    other: "Each square is one task, {count} in order",
  }),
  /** The task under the pointer: its number, and whether it is the next one. */
  "home.dots-task": "Task {n}",
  "home.dots-task-next": "Task {n} · next",
  "home.dots-solved": "Solved",
  "home.dots-solved-line": "AI checked the solution on the sheet and accepted the answer",
  "home.dots-not-yet": "Not solved yet",
  "home.dots-not-yet-line": "Not begun, or its answer not accepted yet",
  "home.dots-tasks-hint":
    "The tasks go left to right in the order of the sheet. Solved tasks mark no skill mastered.",
  /** The tile of a module's lesson on its card, its name, and its button. */
  "home.lesson": "Lesson",
  "home.continue": "Continue",
  "home.lesson-next": "Lesson · Next",
  /** The eyebrow of a lesson no run of which is open. */
  "home.lesson-new-eyebrow": "Lesson · New",
  "home.lessons-all-short": "All lessons",
  /** The eyebrow of a lesson whose open run repeats it, passed before. */
  "home.lesson-repeat": "Lesson · Repeat",
  /** The tile of a module whose every lesson is passed, none open: its eyebrow, title and line. */
  "home.lessons-done-eyebrow": "Lessons",
  "home.lessons-done": "All lessons passed",
  "home.lessons-done-line": "Repeat a lesson from the list",
  "home.lessons-passed": plural({
    one: "{count} of {total} lessons passed",
    other: "{count} of {total} lessons passed",
  }),
  "home.lesson-step-of": "This lesson: step {step} of {steps}",
  "home.lesson-steps": plural({
    one: "This lesson: {count} step",
    other: "This lesson: {count} steps",
  }),
  /** What the row of the lesson leads to, said beside its name: the page of the module's lessons. */
  "home.lessons-all": "Every lesson of {module}",
  "home.cells-choice": "What the squares show",
  "home.cells-skills": "Skills",
  "home.cells-lessons": "Lessons",
  /** The hint of a lesson's square: its name, its state, what the state means and its steps passed. */
  "home.lesson-name": "{lesson}, {state}",
  "home.lesson-passed": "Passed",
  "home.lesson-begun": "Begun",
  "home.lesson-new": "Not begun",
  "home.lesson-is-next": "{state} · next",
  "home.lesson-passed-line": "Every step of the lesson is behind; the tasks of its skill keep it",
  "home.lesson-repeated": "Passed · repeat",
  "home.lesson-repeat-line": "Passed. The repeat opens at step {step}",
  "home.lesson-repeat-line-next": "Passed. The repeat opens at step {step}. Continue opens it",
  "home.lesson-begun-line": "It opens at step {step}, where it stopped",
  "home.lesson-begun-line-next": "It opens at step {step}, where it stopped. Continue opens it",
  "home.lesson-new-line": "Not opened yet",
  "home.lesson-new-line-next": "Not opened yet. Continue opens it",
  "home.lesson-steps-passed": "Steps passed",
  /** The name of the lessons' squares: how many in each state. */
  "home.lessons-squares": "All the lessons: {list}",
  "home.lessons-count": "{state}: {count}",
  /** The tile of a module's tasks: its eyebrow, while the tutor chooses their skill and once the learner has. */
  "home.tasks": "Tasks",
  "home.tasks-own": "Tasks · your skill",
  /** The tile's title while the tutor chooses the skill of the tasks. */
  "home.tasks-tutor": "The tutor picks the skill",
  /** Under it: how the skill is chosen, by the tutor or the learner. */
  "home.tasks-sub-tutor": "As the work goes, by your progress",
  "home.tasks-sub-own": "Tasks on this skill alone",
  /** The ring of the tasks solved, of the learner's own skill or of the whole module, and the line under it. */
  "home.tasks-solved": plural({
    one: "{count} of {total} tasks solved",
    other: "{count} of {total} tasks solved",
  }),
  "home.tasks-left-own": plural({
    one: "{count} left · on this skill alone",
    other: "{count} left · on this skill alone",
  }),
  "home.tasks-all-own": "Every task of the skill solved",
  "home.tasks-module": "In the whole module · as the work goes",
  "home.tasks-all-module": "Every task of the module solved",
  /** What the tile's row leads to, said beside its name: the choice of the skill. */
  "home.tasks-pick": "Choose which tasks to solve",
  /** The tile's button: a task of the module alone. */
  "home.solve": "Solve",
  /** The choice of the skill of a module's tasks: its heading, the tutor's choice, then the learner's own. */
  "home.pick": "Which tasks to solve?",
  "home.pick-tutor": "The tutor chooses",
  "home.pick-tutor-line": "The skill, as the work goes, by your progress",
  "home.pick-own": "Or a skill of your own: the tasks will be on it alone",
  "home.pick-suggested": "Suggested",
  /** A skill that cannot be chosen yet. */
  "home.pick-locked": "{skill}, locked until the skills it builds on",
  "home.pick-needs-tutor": "{skill}, its tasks need the tutor, not open for this profile yet",
  "home.pick-no-tasks": "{skill}, no tasks here for this age yet",
  /** The button of "Tasks from my paper", its icon alone, that takes a photo or a scan of the device. */
  "home.file": "From a file",
  /** The heading of a module's lessons, from the row of its lesson on Home. */
  "lessons.screen": "Lessons of the module",
  /** Under the module's title: how they go, and how many are passed. */
  "lessons.line": "In the author's order, top to bottom · {passed} of {count} passed",
  /** Above lessons the order puts side by side, and the group's name; a group of one. */
  "lessons.any-order": "In any order",
  "lessons.any-order-aria": "Lessons in any order",
  "lessons.one": "Lesson",
  /** A lesson's state on its row: passed, begun at its step, new; {count} is its steps. */
  "lessons.passed": plural({
    one: "Passed · {count} step",
    other: "Passed · {count} steps",
  }),
  "lessons.step": "Step {step} of {count}",
  "lessons.repeat-step": "Passed · repeat at step {step} of {count}",
  "lessons.steps": plural({
    one: "{count} step",
    other: "{count} steps",
  }),
  /** The mark of the lesson Home's tile names. */
  "lessons.next": "Next",
  "lessons.none": "This module has no lessons for you",
  /** The heading of the modules connected to the profile. */
  "subjects.connected": "Connected",
  "subjects.none": "No subjects are connected yet",
  /** Some modules are named by their IDs: their manifests did not come. */
  "subjects.unnamed": "The names of some modules didn't come",
  /** The heading of the modules the profile may connect. */
  "subjects.catalog": "Catalog",
  "subjects.catalog-empty": "The catalog has no modules for this profile yet",
  /** On a module's card when its explanation language is not the screen's; {language} is its name. */
  "subjects.explanation-language": "Explanation language: {language}",
  /** A module connected that has no current version for the learner. */
  "subjects.unavailable": "Not available now",
  "subjects.connect": "Connect",
  /** The cover while a module is being connected. */
  "subjects.connecting": "Connecting the module…",
  /** On a module's card: its skill graph is a chain, so its lessons go one after another. */
  "subjects.sequential": "In order",
  /** The second card at the top: "Tasks from my paper", the tasks of a page of the learner's book. */
  "subjects.paper": "Tasks from my paper",
  /** Under its heading: what the card does, the mockup's line. */
  "subjects.paper-sub": "Take a photo of a page and solve its tasks",
  /** The button of "Tasks from my paper": it opens the camera. */
  "subjects.paper-open": "Open camera",
  /** On a module's card under its bar: of its skills with a verdict, how many are mastered. */
  "subjects.mastered": "{mastered} of {count} mastered",
  /** The name of a module's bar: {list} is each state and mark of its skills with its count. */
  "subjects.skills": "All the skills: {list}",
  /** One state or mark in the bar's name; {state} is its word below. */
  "subjects.skill-count": "{state}: {count}",
  /** A card of Subjects: the button ⋯ and its pop-over, the facts of the module's manifest. */
  "subjects.about": "About the module",
  "subjects.about-version": "Version",
  "subjects.about-authors": "Authors",
  "subjects.about-for": "For",
  "subjects.about-language": "Explanation language",
  "subjects.about-translations": "Translations",
  "subjects.about-license": "License",
  /** The subject of a module, on the line under its title. */
  "subjects.subject-mathematics": "Mathematics",
  "subjects.subject-physics": "Physics",
  "subjects.subject-writing": "Writing",
  /** Whom a module is for: its grades, or its ages. */
  "subjects.grade": "Grade {grade}",
  "subjects.grades": "Grades {from}–{to}",
  "subjects.grade-list": "Grades {list}",
  "subjects.age-under-13": "Under 13",
  "subjects.age-teen": "13–17",
  "subjects.age-adult": "Grown-ups",
  "subjects.age-any": "Any age",
  /** The kind of a module solved on the sheet of a task from paper. */
  /**
   * Under the line of a module's card and of its page: the module has no translation into the
   * screen's language, so its texts are in its explanation language.
   */
  "subjects.no-translation": "Explanation language: {language} · no {screen} translation",
  /** The heading of a module's skills on its card and in their pop-over. */
  "subjects.skills-head": "Skills · {count}",
  /** The chip of the skills a card does not name, which opens them all. */
  "subjects.skills-more": "+{count} more",
  /** A tier with no name of its own, by its number. */
  "subjects.tier": "Tier {tier}",
  "subjects.open-map": "Open the skill map",
  /** A connected module's counts beside how many are mastered. */
  "subjects.in-progress": "{count} in progress",
  /** How many skills a grade of a course has, on its tile. */
  "subjects.skill-total": plural({ one: "{count} skill", other: "{count} skills" }),
  /**
   * A course in Subjects: the line under its title, About the course, a tile a grade — its number
   * and skills —, and the pop-over that connects a grade: what it teaches, that AI writes its tasks,
   * its version, authors and license, Connect and Not now; on the map of a grade not connected,
   * "Connect grade N".
   */
  "subjects.course-line": "{subject} · {grades} · {connected} of {count} connected",
  "subjects.course-about": "About the course",
  "subjects.about-course": "Course",
  "subjects.about-grades": "Grades",
  "subjects.connect-grade": "Connect grade {grade}",
  /**
   * The module page, from "About the module" of a module's card in Subjects: its header, the strip
   * of facts — each a name, a value and a line under it —, its blocks and Disconnect.
   */
  "module.continue": "Continue",
  "module.progress": "Mastered {mastered} of {count}",
  "module.progress-going": "Mastered {mastered} of {count} · in progress: {going}",
  /** The name of the strip of facts under the header. */
  "module.facts": "The module in short",
  "module.fact-bands": "Bands",
  "module.fact-skills": "Skills",
  "module.fact-tiers": plural({ one: "in {count} tier", other: "in {count} tiers" }),
  "module.fact-tasks": "Tasks",
  "module.fact-difficulty": "difficulty 1–5",
  "module.fact-in-order": "in order",
  "module.fact-lessons": "Lessons",
  "module.fact-lessons-sub": plural({
    one: "with a worked example",
    other: "with worked examples",
  }),
  "module.fact-for": "For",
  /** Under the youngest age group a module is for: the others. */
  "module.also-teen": "and 13–17",
  "module.also-adult": "and grown-ups",
  "module.also-teen-adult": "13–17 and grown-ups",
  /** Under "Grown-ups", for a module of grown-ups alone. */
  "module.for-adult": "18 and up",
  "module.fact-language": "Language",
  "module.fact-languages": "Languages",
  "module.techniques": "Techniques",
  "module.examples": "Example tasks",
  "module.examples-sub": "one for each band",
  "module.difficulty": "Difficulty {difficulty} of 5",
  "module.difficulty-word": "Difficulty",
  "module.skills-head": plural({
    one: "What it teaches · {count} skill",
    other: "What it teaches · {count} skills",
  }),
  /** The skills without a tier, after the tiers. */
  "module.tier-none": "Other skills",
  /** After a skill's name, for a screen reader: the number shown beside it. */
  "module.skill-tasks": plural({ one: "{count} task", other: "{count} tasks" }),
  "module.tasks-number": "The number is the skill’s count of tasks",
  /**
   * The course's page, from About the course: how many of its grades are connected, its facts, and
   * the heading of its grades.
   */
  "course.connected": plural({
    one: "{connected} of {count} grade connected",
    other: "{connected} of {count} grades connected",
  }),
  "course.facts": "The course in short",
  "course.fact-grades": "Grades",
  "course.fact-grades-sub": "a module each",
  "course.fact-skills-sub": plural({ one: "in {count} grade", other: "in {count} grades" }),
  "course.grades": "Grades · {count}",
  "module.info": "Information",
  "module.disconnect": "Disconnect the module",
  /**
   * The states of a skill and the mark of a skill not assessed, the words
   * that spec holds for every package, which the skill map shows too.
   */
  "skill-state.mastered": "Mastered",
  "skill-state.time-to-review": "Time to review",
  "skill-state.in-progress": "In progress",
  "skill-state.ready-to-start": "Ready to start",
  "skill-state.locked": "Locked",
  "skill-state.needs-tutor": "Needs the tutor",
  "skill-state.no-tasks": "No tasks yet",
  "skill-state.not-assessed": "Not assessed",
  /** The second way in beside Home, and its screen's heading. */
  "skillmap.title": "Skill map",
  /** Back from a module's map to the list of the maps of the modules connected. */
  /** The heading of a module's map; {module} is the module's title, in its own language. */
  "skillmap.module-title": "Skill map: {module}",
  /** Above a module's map: the map's own button is Practise (skill-map's words). */
  "skillmap.hint": "Tap a skill to see what it builds on and what it opens",
  /** A module with no skill graph. */
  "skillmap.none": "This subject has no skill map",
  /** Above the map of a module not connected, in place of the hint: its skills have no state yet. */
  "skillmap.off": "Not connected yet: the map shows what it teaches. Connect it to practise",
  /** The modules of the catalog that teach the anchor skills whose holding is unknown. */
  "skillmap.offered-title": "Modules to connect",
  /** "Unknown" and "Skills from other modules" are skill-map's own words on the map. */
  "skillmap.offered-text":
    "This subject builds on skills from other modules that are Unknown on the map. These modules teach them",
  /** A module of those connected from the map: its card says so in place of its button. */
  "skillmap.connected": "Connected: it is on Home now",
  /**
   * Under a module's map on the learner's screen: an adult set the module's level, {date} the day
   * of the last correction.
   */
  "level.set-by-adult": "The level was set by an adult on {date}",
  /** The name of the panel beside the canvas. */
  "task.tutor": "Tutor",
  /** Sends the work to be checked. */
  "task.check": "Check",
  "task.correct": "Correct",
  /** Not "wrong": the verdict that the learner can still get it. */
  "task.not-yet": "Not yet",
  "task.unreadable": "Can't read this",
  "task.unchecked": "Not checked",
  /** The window between Solve and the task on its sheet, under the spark of the name. */
  "task.opening": "Getting the task ready…",
  /** Begins the same task again: a template may give another instance. */
  "task.again": "Try it again",
  "task.home": "Back to Home",
  /** Back from a task the cognitive map began: it leads to the map. */
  "task.map": "Back to the map",
  /** The goal for the tutor a task leads to, its area, after "Task of the module". */
  "task.goal-sign": "To the goal · {area}",
  /** Why the task is over, below "This task is already over". */
  "task.closed-correct": "It was answered correctly",
  "task.closed-solution-shown": "Its solution was shown",
  "task.closed-left": "Another task was begun",
  "task.closed-abandoned": "Nothing was done on it for 7 days",
  "task.closed-not-suitable": "It doesn't suit this profile any more",
  "task.closed-used-up": "Its answers were used up",
  /** What was read in a slot written by hand: the reading, as the learner sees it. */
  "task.read": "Read: {text}",
  /** Why a slot could not be read: nothing is written in it. */
  "task.reason-blank": "Nothing is written",
  /** The answer is not written in the form the task asks for. */
  "task.reason-notation": "Write it the way the task asks",
  "task.reason-illegible": "It can't be made out",
  "task.reason-ambiguous": "It can be read two ways",
  "task.reason-no_final_answer": "There is no final answer",
  "task.reason-several_final_answers": "There is more than one final answer",
  /** The verdict's card while the work is read and checked. */
  "task.reading": "Reading your work…",
  /** Under "Reading your work…": what goes, and what does not. */
  "task.reading-line": "A picture of the work goes to be read.",
  /** The same card once the Check went on to a later model, the first not sure of the work. */
  "task.reading-closer": "Looking more closely…",
  /** Under "Looking more closely…". */
  "task.reading-closer-line": "The first look wasn’t sure — now a closer one.",
  /** The track's first step, the model asked first: a step is named by its place, never by its model. */
  "task.track-quick": "Quick look",
  /** A step of the track between the first and the last. */
  "task.track-closer": "Closer look",
  /** The track's last step, the model asked last. */
  "task.track-closest": "Closest look",
  /** The screen's status, unseen, while an option tapped is checked by the key: no work is read. */
  "task.checking-option": "Checking your answer…",
  /** Puts the card of "Not yet" away, back to the work. */
  "task.try-again": "Try again",
  /** On the card of "Not yet" of a wrong option tapped first: the option, struck out, left the options. */
  "task.answer-removed": "Answer removed",
  /** Over the options left on the last answer, beside its pips. */
  "task.last-try": "One more try — the last one",
  /** Over the options once the answers are used up, beside its grey pips. */
  "task.no-tries": "No tries left",
  /** The card of the answers used up: no key is shown, and the task comes back. */
  "task.used-up": "Not this time",
  "task.used-up-line": "This task will come back later — you’ll get it then",
  /** In the block "Tutor" while the tutor's words are asked: they take some seconds to come. */
  "task.words-waiting": "The tutor is writing…",
  /** Asks for a hint: what the task gives and asks, its technique and question, or the rung again. */
  "task.hint": "Hint",
  /** The task has no technique and no question to hint before a wrong answer. */
  "task.hint-none": "This task has nothing more to hint",
  /** The same rung in other words: one call of AI on a rung. */
  "task.explain": "Explain differently",
  /** In its place, on a hint whose words are the module's own, for the learner's own AI key gave none. */
  "task.ask-again": "Ask again",
  /** The line marker of "Show where" under the line of the first mistake, for a screen reader: a tap opens the hint. */
  "task.marker-name": "Tutor's mark: where the mistake is. Open the hint",
  /** The card of "Not yet" under "Show where", once the line marker stands. */
  "task.marker-tap": "Tap the yellow marker for a hint",
  /** The card of "Not yet" under "Show where", while the rung's words and the place of the mistake come. */
  "task.marker-finding": "The tutor is finding the place of the mistake…",
  /** The head of the line marker's pop-over: who speaks. */
  "task.marker-tutor": "Tutor",
  /** The rung of the ladder the words are, of how many it has. */
  "task.marker-step": "Hint {n} of {of}",
  /** The name of the line marker's pop-over, for a screen reader. */
  "task.marker-hint": "Tutor's hint, hint {n} of {of}",
  /** Before the words "Explain differently" gave: the same rung put another way. */
  "task.other-words": "In other words ·",
  /** Raises the rung by one with no new wrong answer: the next hint of the ladder. */
  "task.more-hint": "More hint",
  /** Under the tutor's words from a child's fourth wrong answer on a task: no one is told of it. */
  "task.call-grown-up": "Call a grown-up — solve this task together.",
  /** "Explain differently" gave the words the learner reads already. */
  "task.no-other-words": "The tutor has no other words for this",
  /** api has no solution to show of the task. */
  "task.no-showing": "This task has no solution to show",
  /** A child asks for the solution before the hint ladder is passed. */
  "task.ladder-not-passed": "The solution can be shown after a few more answers",
  /** The chips of what the statement gives. */
  "steps.givens": "What we know",
  /** The chip of what the task asks to find. */
  "steps.unknown": "What to find",
  "steps.techniques": "Techniques",
  /** The name of the list of a lesson's segments, and of its pop-over. */
  "lesson.segments": "Segments of the lesson",
  /** The name of the line under the lesson's title that opens its segments: the line's own words first. */
  "lesson.segments-open": "{where}: segments of the lesson",
  /** The kinds of a lesson's segments, in the bar and in the line below it. */
  "lesson.explanation": "Explanation",
  "lesson.example": "Worked example",
  "lesson.task": "Task",
  /** Below the bar: the kind of the segment shown, its place and how many segments there are. */
  "lesson.where": "{kind} · {n} of {total}",
  /** Beside a segment passed, in the bar of segments. */
  "lesson.passed": "passed",
  /** Beside the segment the learner has reached. */
  "lesson.now": "now",
  /** Beside a segment not reached yet. */
  "lesson.later": "later",
  /** Why a task of the bar does not open: its attempt is closed. */
  "lesson.task-over": "This task is over",
  /** Why a segment of the bar does not open: it is not reached yet. */
  "lesson.not-open": "Not open yet",
  /** A line of the screen when a chip of the bar not reached is pressed: it names the chip. */
  "lesson.not-open-pressed": "{n} {kind}: not open yet",
  /** A line of the screen when the chip of a task that ended is pressed: it names the chip. */
  "lesson.task-over-pressed": "{n} {kind}: already over",
  /** To the next segment; not "Next", which is the canvas's button of a worked example. */
  "lesson.continue": "Continue",
  "lesson.leave": "Leave the lesson",
  /** The heading of a lesson's screen while its run is read, before its own title is known. */
  "lesson.title": "Lesson",
  /** The end screen of a lesson done, below its title: no score, no comparison. */
  "lesson.complete": "Lesson complete",
  /** A task segment while the lessons are remade: it begins no attempt. */
  "lesson.task-remade": "This task is being remade with the lessons",
  /** "Lesson done" before every task of the lesson ended. */
  "lesson.task-left": "The lesson has a task to finish",
  /** A lesson api ended: the module or the lesson suits the profile no more. */
  "lesson.ended-not-suitable": "This lesson doesn't suit this profile any more",
  "lesson.ended-abandoned": "The lesson wasn't opened for 30 days",
  /** A lesson ended for a reason this build has no words for. */
  "lesson.ended": "This lesson is over",
  /** The kind of a segment that walks through a lesson's way by stages, over a widget. */
  "lesson.interactive": "Walkthrough",
  /** On a task of a lesson's stage of practice: on to the lesson's next stop. */
  "lesson.next": "Next",
  /** The stages of a lesson that goes by stages, as the line under its title and its pop-over name them. */
  "walk.stage.riddle": "Riddle",
  "walk.stage.key": "Key",
  "walk.stage.fork": "Fork",
  "walk.stage.practice": "On your own",
  "walk.stage.recognize": "Recognize",
  "walk.stage.box": "Box",
  /** A stage's name in the stages' pop-over, after its place among them. */
  "walk.stage-numbered": "{n} · {stage}",
  /** What each stage asks, under its name in the stages' pop-over. */
  "walk.about.riddle": "guess which one — no score",
  "walk.about.key": "underline, cross out, circle, fill the table",
  "walk.about.fork": "your own way on the sheet — the trap shows",
  "walk.about.practice": "tasks on the sheet, with the hint ladder",
  "walk.about.recognize": "tap the task of today’s kind — no solving",
  "walk.about.box": "cross out the odd ones, say why, keep the technique",
  /** Under the lesson's title: the stage shown, its place and how many stages there are. */
  "walk.where": "{stage} · {n} of {total}",
  /** Under the lesson's title once every stage is passed. */
  "walk.where-done": "Lesson complete · {total} of {total}",
  /** The stages' pop-over: its name, the name of the line that opens it, and its line. */
  "walk.stages": "The stages of the lesson",
  "walk.stages-open": "The stages of the lesson: now {stage}",
  "walk.stages-done": "The stages of the lesson: now its end",
  "walk.stages-sub": "about 15 minutes · go back to any passed",
  /** The stages' pop-over at the end: its line, the name of its list, and the way to go again. */
  "walk.stages-done-sub": "about 15 minutes · all passed",
  "walk.stages-all": "The stages of the lesson, all passed",
  "walk.stages-again":
    "To go through a stage again, repeat the lesson from the lessons of its module.",
  /** At the foot of the stages: the row that opens the grown-up's card in their place. */
  "walk.adult-row": "How to help with this lesson · a 2-minute read",
  /** In the screen's line when a stage not open yet is pressed in the pop-over. */
  "walk.stage-shut": "The stage {stage} is not open yet",
  /** Beside a stage in the pop-over: about how long it takes. */
  "walk.minutes": "{n} min",
  /** Above a step's lines: its place among the stage's steps. */
  "walk.step": "Step {n} of {total}",
  /** The chip of a step's role, or of the trap a wrong mark fell into. */
  "walk.role.notice": "Notice",
  "walk.role.try": "Try",
  "walk.role.conclude": "Conclude",
  "walk.role.record": "Record",
  "walk.trap": "Trap",
  /** The verdicts of a step, each its title and, where the lesson has none, its words. */
  "walk.correct": "Correct",
  "walk.not-yet": "Not yet",
  "walk.empty": "The sheet is empty",
  "walk.untouched": "Nothing done yet",
  "walk.empty-line": "First mark the words of the question: underline or circle them.",
  "walk.empty-tap-line":
    "First tap the picture: a tap puts a mark on a part, and a second takes it off.",
  "walk.empty-state-line": "First change the picture by taps, as the step asks.",
  "walk.kept": "Kept",
  "walk.kept-line": "You chose {pick}. Now let’s find out together.",
  "walk.kept-unnamed-line": "Now let’s find out together.",
  "walk.fine": "Fine",
  "walk.fine-line": "Not sure yet? That’s fine — we’ll find out together.",
  "walk.off-words": "Off the words",
  "walk.off-words-line":
    "Mark a word of the question with the pen: underline, circle or cross it out.",
  /** The options of balances that are no thing, where the lesson gives no words: the widget's own. */
  "walk.balance.same": "They weigh the same",
  "walk.balance.untold": "It cannot be told",
  "walk.gears.clockwise": "clockwise",
  "walk.gears.anticlockwise": "anticlockwise",
  "walk.gears.still": "not turning",
  /** A step whose widget failed: the way on. */
  "walk.failed": "The cards didn’t load. Go on to the next step.",
  /** The buttons of the panel's foot. */
  "walk.hint": "Hint",
  "walk.check": "Check",
  "walk.next-step": "Next step",
  "walk.next": "Next",
  "walk.to-box": "Put it in the box",
  "walk.home": "Back to Home",
  /** The name of a step's options in the panel. */
  "walk.choose": "Choose",
  /** The name of a guess's one choice of app's own, beside the widget's options. */
  "walk.or": "Or",
  "walk.unsure": "Not sure yet",
  /** The class's signals, under a Recognize done. */
  "walk.signals": "How to spot it: {title}",
  /** The module's box of techniques, on the page of its lessons. */
  "walk.techniques": "Techniques",
  /** After Techniques and its count, for assistive technology alone. */
  "walk.techniques-of": "in the box of {module}",
  "walk.techniques-sub": "from the lesson {title}",
  "walk.techniques-none": "No techniques yet: each lesson passed puts its technique in the box.",
  /** Under the heading of the box: the module's title and how many techniques it holds. */
  "walk.techniques-count": plural({
    one: "{module} · {count} technique",
    other: "{module} · {count} techniques",
  }),
  /** The mark of this lesson's technique at the end. */
  "walk.new": "new",
  "walk.in-box": "In your box of techniques",
  "walk.for-adult": "For the grown-up",
  "walk.adult-sub": "{title} · a 2-minute read",
  "walk.adult.idea": "Today’s idea",
  "walk.adult.drawing": "How to draw it on paper",
  "walk.adult.spot": "How to spot such a task",
  "walk.adult.ask": "Ask, don’t tell",
  "walk.adult.mistakes": "Frequent mistakes, and what to say",
  "walk.adult.avoid": "Please don’t",
  "walk.adult.game": "A game for 5 minutes, no screen",
  "walk.adult.praise": "How to praise",
  "walk.mistake": "{mistake} — {say}",
  "walk.memo": "The memo: how to help with any task",
  /** Goes to what the engine chooses; it asks api first when no answer said it yet. */
  "next.what": "What's next",
  /** Goes to the lesson the engine chose. */
  "next.lesson": "Next lesson",
  /** Goes to the task the engine chose. */
  "next.task": "Next task",
  /** The engine chose nothing: no module connected has more to give now. */
  "next.nothing": "There is nothing more to offer for now",
  /**
   * The warning before a choice of the engine while a task is open outside a lesson: the choice
   * closes it for good. Its question, its line and the button that goes on.
   */
  "next.leave-title": "Start a new task?",
  "next.leave-line": "The task you began closes, and you can't go back to it",
  "next.leave-start": "Start",
  /**
   * The cognitive map (its heading is the place's name): the name of its tabs and each tab.
   */
  "cognitive.tabs": "The map's view",
  "cognitive.tab-skills": "Skills",
  "cognitive.tab-progress": "Progress",
  "cognitive.tab-portrait": "Portrait",
  /**
   * The line under the heading, its parts joined by " · ": the skills with a verdict mastered of
   * all of them, those mastered this month, those whose review is due.
   */
  "cognitive.mastered": "{mastered} of {graded} mastered",
  "cognitive.gain": "+{count} this month",
  "cognitive.due": plural({ one: "{count} due for review", other: "{count} due for review" }),
  /**
   * The legend: its heading, and the name of "?", which opens it, a question ending in the "?" the
   * button shows (WCAG 2.5.3). Off Skills, after the states of the skills, the mark of the area in
   * the goal. On Skills: the four steps and their thresholds, the green and the red end of a bar, a
   * pale part of a module, and each tag — its word, then what it means.
   */
  "cognitive.legend": "What the colours and marks mean",
  "cognitive.legend-open": "What do the colours and marks mean?",
  "cognitive.legend-goal-area": "The area in the goal",
  "cognitive.legend-steps": "The level, one of four steps",
  "cognitive.legend-steps-line":
    "Beginning below {foundation} · Foundation from {foundation} · Good from {good} · Mastery from {mastery}",
  "cognitive.legend-up": "The green end: higher than a month ago",
  "cognitive.legend-down": "The red end: lower than a month ago",
  "cognitive.legend-pale": "A pale part: a module with fewer than {count} tasks yet",
  "cognitive.tag-few-alone": "few data",
  "cognitive.legend-tag-goal": "the area the tutor leads to for a month",
  "cognitive.legend-tag-few": "fewer than {count} tasks: the level may still move",
  "cognitive.legend-tag-new": "no level a month ago yet",
  "cognitive.legend-tag-strength": "the highest of the abilities with enough tasks",
  "cognitive.legend-tag-room": "the lowest of them",
  /**
   * Skills, the profile of abilities: the card's name; the line under the heading, its parts joined
   * by " · " — the abilities shown and the modules chosen, of all the modules where some are left
   * out, the tasks, the skills mastered of all of them —; the heads of the columns; the four steps;
   * the tooltip of a level — its step, what is left to the next, its change over the month —; a
   * level of 100; the tags of a row; the chip of its change over the month.
   */
  "cognitive.abilities": "Abilities",
  "cognitive.profile-abilities": plural({ one: "{count} ability", other: "{count} abilities" }),
  "cognitive.profile-modules": plural({
    one: "across {count} module",
    other: "across {count} modules",
  }),
  "cognitive.profile-modules-of": plural({
    one: "across {count} module of {all}",
    other: "across {count} modules of {all}",
  }),
  "cognitive.profile-tasks": plural({ one: "{count} task", other: "{count} tasks" }),
  "cognitive.profile-mastered": plural({
    one: "{mastered} of {count} skill mastered",
    other: "{mastered} of {count} skills mastered",
  }),
  "cognitive.ab-head": "Ability",
  "cognitive.from-head": "Tasks from modules",
  "cognitive.skills-head": "Skills",
  "cognitive.step-beginning": "Beginning",
  "cognitive.step-foundation": "Foundation",
  "cognitive.step-good": "Good",
  "cognitive.step-mastery": "Mastery",
  "cognitive.tip-step": "Step “{step}”, {level} of 100",
  "cognitive.tip-next": plural({
    one: "To “{step}” — {count} point of 100.",
    other: "To “{step}” — {count} points of 100.",
  }),
  "cognitive.tip-grows": "The level grows with each task solved.",
  "cognitive.tip-rose": "This month the level rose by {count}",
  "cognitive.tip-fell": "This month the level fell by {count}",
  "cognitive.tip-same": "The level is unchanged this month",
  "cognitive.tip-first": "No level a month ago yet",
  "cognitive.of-100": "{level} of 100",
  "cognitive.tag-goal": "★ the tutor’s goal",
  "cognitive.tag-few": plural({
    one: "few data — {count} task",
    other: "few data — {count} tasks",
  }),
  "cognitive.tag-new": "new ability",
  "cognitive.tag-strength": "strength",
  "cognitive.tag-room": "room to grow",
  "cognitive.trend-up": "↑ higher than a month ago",
  "cognitive.trend-new-step": "↑ new step",
  "cognitive.trend-down": "↓ lower than a month ago",
  "cognitive.trend-same": "no change",
  "cognitive.trend-first": "first month",
  /**
   * The filter of modules: its button with all of them and how many, with some of them; the list's
   * name; its first item.
   */
  "cognitive.filter-all": "All modules · {count}",
  "cognitive.filter-some": "Modules: {count} of {all}",
  "cognitive.filter-title": "Modules",
  "cognitive.filter-all-item": "All modules",
  /**
   * An ability's window: its line — the level a month ago, the tasks it is over —; its level by
   * module, a module with few tasks so; the shares of its tasks right at the first try and with a
   * hint; its strongest and hardest skill; the button of its skills, mastered of all.
   */
  "cognitive.ab-ago": "a month ago {level}",
  "cognitive.ab-over": plural({ one: "over {count} task", other: "over {count} tasks" }),
  "cognitive.by-module": "By module",
  "cognitive.few-tasks": "few tasks",
  "cognitive.first-try": "Right at the first try",
  "cognitive.hinted": "Needed a hint",
  "cognitive.strongest": "Strongest:",
  "cognitive.hardest": "Hardest:",
  "cognitive.ab-skills": "Skills: {mastered} of {count}",
  /** An ability's skills: the sheet's line, a module's count. */
  "cognitive.sheet-mastered": "Skills: {mastered} of {count} mastered",
  "cognitive.module-count": "{mastered} of {count}",
  /** The map of a profile with no subject connected, and the way to Subjects. */
  "cognitive.empty-title": "No subjects yet",
  "cognitive.empty-text":
    "The map gathers the skills of every subject this profile learns, by areas — logic, numbers, words and more —, and shows how they grow week by week. Connect a subject in Subjects, and its skills come here",
  "cognitive.empty-open": "Open Subjects",
  /** The map of a profile whose subjects connected have nothing on it, none of them named. */
  "cognitive.none-title": "No skills on the map yet",
  "cognitive.none-text":
    "The subjects connected have no skills the map can show now. Connect a subject with skills in Subjects, and its skills come here",
  /**
   * The goal for the tutor over the map: its name, the day its month ends, {day} "3 January", the
   * line with no goal, Remove the goal, and on the phone the first skill toward the goal.
   */
  "cognitive.goal": "Goal for the tutor",
  "cognitive.goal-until": "until {day}",
  "cognitive.goal-none": "No goal — the tutor leads every subject evenly",
  "cognitive.goal-remove": "Remove the goal",
  /**
   * An ability's window: its ability made the goal, with none or in place of another, and under it
   * what to expect of a goal's month, so that its end is no failure; or why it cannot be, the goal
   * on it ending at once.
   */
  "cognitive.goal-set": "★ Make it the goal",
  "cognitive.goal-instead": "★ Make it the goal instead",
  "cognitive.goal-expect":
    "Few master an area in a month. When the month ends, the goal can be set again",
  /** On a child's map, where a grown-up sets the goal behind the PIN: who set it, and what the PIN is for. */
  "cognitive.goal-by": "Set by a grown-up",
  "cognitive.goal-pin": "To set the goal for the tutor",
  "cognitive.goal-pin-off": "To remove the goal for the tutor",
  "cognitive.goal-mastery": "At “Mastery” already: a goal here would be reached at once",
  "cognitive.goal-none-left": "Nothing left to learn here: a goal here would be reached at once",
  "cognitive.next": "Next:",
  "cognitive.next-even": "Every subject evenly",
  "cognitive.next-failed": "not loaded",
  /** The phone card's Next with a goal whose preview is empty. */
  "cognitive.next-goal-nothing": "nothing toward the goal now",
  /**
   * Next on the cognitive map: its button, its pop-over's title, the goal it is by — over a list,
   * and alone over an empty one, which has no list to promise —, its list empty, Start, which
   * chooses across all the subjects, and the line under Start, with a goal and with none.
   */
  "cognitive.next-button": "Next",
  "cognitive.next-title": "Next from the tutor",
  "cognitive.next-by": "The tutor will start with these, toward the goal “{area}”",
  "cognitive.next-by-nothing": "The goal “{area}”",
  "cognitive.next-nothing": "No skill leads to the goal now: the tutor leads every subject evenly",
  "cognitive.next-start": "Start",
  "cognitive.next-note-goal":
    "Start chooses across all subjects and may begin with another skill. Reviews and probes come in their own time",
  "cognitive.next-note-even":
    "Start chooses across all subjects. Reviews and probes come in their own time",
  /** A change of the goal that did not go through, over the map, and its wait. */
  "cognitive.goal-failed": "The goal was not saved",
  "cognitive.goal-saving": "Saving the goal…",
  /** Under the preview of the goal in Next: the engine's rule of the goal. */
  "cognitive.turns":
    "Two tasks of three lead to the goal, the third goes to the subjects in turn; a subject new to the profile first finds its level",
  /**
   * Progress, the history of the map: the week bar — its name; Play, Pause while it plays; a week
   * back and forward, buttons without a caption; the slider's label and what it reads out, of the
   * weeks the history has; the week's title, the current one "now"; what the week gave, or that it
   * gave nothing —, the chart's title, the map's card — its title read out while the history is
   * worked out, and on the phone what a row does —, the wait, and a profile younger than a week.
   */
  "cognitive.week-bar": "Week",
  "cognitive.play": "Play by week",
  "cognitive.pause": "Pause",
  "cognitive.week-back": "A week back",
  "cognitive.week-forward": "A week forward",
  "cognitive.week-of": "Week {n} of {count}",
  "cognitive.week-text": "Week {n} of {count}, from {date}",
  "cognitive.week-from": "Week from {date}",
  "cognitive.week-now": "Week from {date} — now",
  "cognitive.week-gain": "+{count} this week",
  "cognitive.week-quiet": "Nothing new this week",
  "cognitive.chart": "Skills mastered",
  /** The chart's key: the line of the whole map. */
  "cognitive.chart-all": "All",
  /** The chart's key: the grey lines of the areas not chosen. */
  "cognitive.chart-others": "Other areas",
  /** The chart's key: the dashed line of the week the goal was set in. */
  "cognitive.chart-goal-set": "A goal set",
  /** Under the chart: the week chosen's skills mastered, {mastered} of {count}, and {inArea} in the area chosen. */
  "cognitive.chart-week": plural({
    one: "By this week, {mastered} of {count} skill mastered; in “{area}”, {inArea}.",
    other: "By this week, {mastered} of {count} skills mastered; in “{area}”, {inArea}.",
  }),
  /** The same for a map with no area. */
  "cognitive.chart-week-all": plural({
    one: "By this week, {mastered} of {count} skill mastered.",
    other: "By this week, {mastered} of {count} skills mastered.",
  }),
  /**
   * The chart's name for a screen reader: its weeks, from the Monday {first} to the Monday {last},
   * where the whole map's line starts and ends, and the area's.
   */
  "cognitive.chart-span":
    "Skills mastered by week, from {first} to {last}: the whole map from {from} to {to}, “{area}” from {areaFrom} to {areaTo}.",
  /** The same for a map with no area. */
  "cognitive.chart-span-all":
    "Skills mastered by week, from {first} to {last}: the whole map from {from} to {to}.",
  /** The same, the mark of the goal, set in a week. */
  "cognitive.chart-goal": "The goal set in the week from {date}.",
  /** The same, the week chosen, whose counts the line under the chart gives. */
  "cognitive.chart-chosen": "The week from {date} chosen.",
  /** What the goal, an area, did: set in the current week. */
  "cognitive.goal-now": "“{area}” is the goal from this week.",
  /** The same, set in the week from {date}: {gained}, "+4", the skills of the area mastered since. */
  "cognitive.goal-since": plural({
    one: "“{area}” is the goal since {date}: {gained} skill in it.",
    other: "“{area}” is the goal since {date}: {gained} skills in it.",
  }),
  /** After it: {before}, "+1", the skills of the area mastered in the {count} weeks before. */
  "cognitive.goal-before": plural({
    one: "In the week before, {before}.",
    other: "In the {count} weeks before, {before}.",
  }),
  /**
   * The same, set before the history tells what the area gained: {gained} in the weeks it tells
   * of, {weeks}, "the last 11 weeks".
   */
  "cognitive.goal-long": plural({
    one: "“{area}” is the goal since {date}: {gained} skill in it in {weeks}.",
    other: "“{area}” is the goal since {date}: {gained} skills in it in {weeks}.",
  }),
  /** The weeks of the line above: of a history of twelve at most, so 11 at most. */
  "cognitive.goal-weeks": plural({ one: "the last week", other: "the last {count} weeks" }),
  "cognitive.week-map": "The map in the week chosen",
  "cognitive.week-areas": "Areas — tap one to show it on the chart",
  "cognitive.history": "History",
  "cognitive.history-loading": "Working out the history",
  "cognitive.history-none-title": "No history yet",
  "cognitive.history-none-text":
    "The history shows the map week by week once the profile is a week old: each Monday it adds the week before. Until then, Skills shows the map as it stands.",
  "cognitive.history-open": "Open Skills",
  /**
   * Portrait: the name of its indicators, the wait, and each indicator's name — its value, its
   * words after it and its line under it follow.
   */
  "cognitive.portrait": "Indicators",
  "cognitive.portrait-loading": "Reading the portrait",
  "cognitive.ind-mastered": "Skills mastered",
  "cognitive.ind-first-try": "Right at the first try",
  "cognitive.ind-hint": "Needed a hint",
  "cognitive.ind-practice": "Practice",
  "cognitive.ind-due": "Due for review",
  /** After the skills mastered, 23: of the skills of the map that can be mastered. */
  "cognitive.ind-of": "of {graded}",
  /** The change over the month, {change} with its sign: "+4", "−1". */
  "cognitive.ind-change": "{change} this month",
  /** The same of a share in percent, {change} with its sign, {count} its size. */
  "cognitive.ind-points": plural({
    one: "{change} point this month",
    other: "{change} points this month",
  }),
  /** After the hints, 1 (or 0): in {count} tasks. */
  "cognitive.ind-in-tasks": plural({ one: "in {count} task", other: "in {count} tasks" }),
  /** The hints a month before: "was 1 in 4". */
  "cognitive.ind-was": "was {hinted} in {of}",
  /** After the days of practice, 4. */
  "cognitive.ind-days-week": plural({ one: "day a week", other: "days a week" }),
  /** The same while the profile is younger than a week: the days themselves. */
  "cognitive.ind-days-now": plural({ one: "day this week", other: "days this week" }),
  /** Under the days: the minutes of practice on each day practised. */
  "cognitive.ind-minutes": plural({
    one: "about {count} minute a day",
    other: "about {count} minutes a day",
  }),
  /** After the skills due for review, 5. */
  "cognitive.ind-skills": plural({ one: "skill", other: "skills" }),
  /** Under them: since the one practised longest ago was practised. */
  "cognitive.ind-longest": plural({
    one: "the longest for {count} week",
    other: "the longest for {count} weeks",
  }),
  "cognitive.ind-none-due": "none due yet",
  /** In place of the change, for a profile younger than the month: the day it was created on. */
  "cognitive.ind-since": "since {date}",
  /** The same for a profile younger than a week. */
  "cognitive.ind-first-week": "in the first week",
  /** In place of a share of the tasks, while there was none. */
  "cognitive.ind-no-tasks": "no tasks yet",
  /** An indicator for a screen reader: its name, its value with its words, and its line. */
  "cognitive.ind-said": "{name}: {value}, {line}",
  /** The same with no line. */
  "cognitive.ind-said-alone": "{name}: {value}",
  /**
   * Portrait's letter, which its adult reader alone sees: its title, with the month it was written
   * in by the device's clock, "December"; its button; the lines while it is written, {month} the
   * month now.
   */
  "cognitive.letter": "The tutor's letter",
  "cognitive.letter-month": "The tutor's letter · {month}",
  "cognitive.letter-refresh": "Refresh",
  "cognitive.letter-writing-month": "The tutor is writing {month}'s letter…",
  "cognitive.letter-writing": "The tutor is writing the letter anew…",
  /**
   * The line under the letter, "something is wrong here" after it: {date} the day it was written,
   * "1 December"; {tasks} the phrase below.
   */
  "cognitive.letter-by": "Written by AI on {date}, from {tasks} · may be wrong — ",
  "cognitive.letter-tasks": plural({ one: "{count} task", other: "{count} tasks" }),
  "cognitive.letter-wrong": "something is wrong here",
  /** To a child, before the words above, which a grown-up then opens with the PIN. */
  "cognitive.letter-tell": "if it seems wrong, tell a grown-up: ",
  "cognitive.letter-pin": "To report the tutor's letter",
  /** In place of "something is wrong here" once the letter is reported. */
  "cognitive.letter-reported": "thank you: the report is sent",
  /** The books beside the letter, and where they come from. */
  "cognitive.letter-books": "What to read",
  "cognitive.letter-books-note":
    "The books come from the lists the subjects' authors attached; the tutor only picks from them and says why.",
  /** The letter's action: the skills due. */
  "cognitive.letter-review": plural({
    one: "Review {count} skill",
    other: "Review {count} skills",
  }),
  /** Why Refresh is shut, under the letter, by the cause; the quota with when it comes back. */
  "cognitive.letter-shut-portrait": "Refresh needs 10 tasks in the last 4 weeks",
  "cognitive.letter-shut-quota": "Today's tutor time is used up: Refresh opens on {date} at {time}",
  "cognitive.letter-shut-quota-today":
    "Today's tutor time is used up: Refresh opens today at {time}",
  "cognitive.letter-shut-quota-tomorrow":
    "Today's tutor time is used up: Refresh opens tomorrow at {time}",
  "cognitive.letter-shut-quota-undated":
    "Today's tutor time is used up: Refresh opens once it comes back",
  "cognitive.letter-shut-limit":
    "The tutor's AI is closed on the platform for now: Refresh opens once it is back",
  "cognitive.letter-shut-admit":
    "The tutor's AI is not open for this profile: the letter stays as it is",
  "cognitive.letter-shut-tasks":
    "No new tasks since this letter: Refresh opens once a new task is done",
  "cognitive.letter-shut-today": "The letter was written today: Refresh opens again tomorrow",
  /** No letter written yet and the tutor's AI closed: the card in its place, its words by the cause. */
  "cognitive.letter-no-ai": "The letter needs the tutor's AI",
  "cognitive.letter-no-ai-what":
    "The tutor writes this letter with AI once a month, from the tasks of the last 28 days.",
  "cognitive.letter-no-ai-quota":
    "Today's tutor time is used up: the letter is written when the portrait is opened after it comes back, on {date} at {time}.",
  "cognitive.letter-no-ai-quota-today":
    "Today's tutor time is used up: the letter is written when the portrait is opened after it comes back, today at {time}.",
  "cognitive.letter-no-ai-quota-tomorrow":
    "Today's tutor time is used up: the letter is written when the portrait is opened after it comes back, tomorrow at {time}.",
  "cognitive.letter-no-ai-quota-undated":
    "Today's tutor time is used up: the letter is written when the portrait is opened after it comes back.",
  "cognitive.letter-no-ai-limit":
    "The tutor's AI is closed on the platform for now: the letter is written when the portrait is opened after it is back.",
  "cognitive.letter-no-ai-admit":
    "The tutor's AI is not open for this profile, so no letter is written.",
  /** A child's card while AI is admitted for no learner of their age. */
  "cognitive.letter-no-ai-child": "No letter for now",
  "cognitive.letter-no-ai-child-text":
    "Once a month the tutor, which is an AI, can write how things are going. For your age, AI is not switched on here yet, so there is no letter. The numbers above are counted without AI.",
  /** No letter written yet, the profile younger than 28 days or with fewer than 10 tasks in them. */
  "cognitive.letter-none": "No portrait yet",
  "cognitive.letter-none-text":
    "The tutor writes the portrait once a month, from the tasks of the last 28 days: what goes well, where it is hard, a piece of advice and books to read. It comes once the profile is 28 days old and has 10 tasks with a verdict in those days; until then, the indicators above count what there is.",
  "cognitive.letter-none-child":
    "Once a month the tutor, which is an AI, can write how things are going: what goes well, where it is hard, a piece of advice and books to read. For that the profile has to be 28 days old, with 10 checked tasks in those days, and AI has to be switched on here for your age. The numbers above are counted without AI.",
  /** The section for adults: its heading, and the buttons that open it. */
  "adults.title": "For grown-ups",
  /** Leaves the section for the learner's home, or the choice of the learner. */
  "adults.close": "Close the settings",
  /** The quiet link under Settings' list to the legal pages: Connecticut's law asks the word "privacy" there. */
  "adults.privacy": "Privacy",
  /** The name of the way back in a page's bar, whose words are the page above: a profile, Settings. */
  "adults.back-to": "Back to {name}",
  /** The heading above the rows of the language of this device, on its page Language. */
  "adults.device-language": "Language on this device",
  "adults.device-language-hint":
    "Sign-in, choosing the learner and Settings on this device are in it. A learner’s screens are in the language of their profile, set on its page.",
  /**
   * The group of a profile's page that sets the language of the profile's screens and of a
   * module's texts on them, and its note: the owner's own, another's, and of a learner who is not
   * the owner, who has no switch.
   */
  "adults.profile-language": "Language",
  "adults.profile-language-own":
    "Your screens and a module’s texts are in it; a module without it is in its explanation language.",
  "adults.profile-language-line":
    "{pseudonym}’s screens and a module’s texts are in it; a module without it is in its explanation language.",
  "adults.profile-language-child": "{pseudonym} has no switch of their own.",
  /** The heading above the profiles of the account, each a page of its own. */
  "adults.profiles": "Profiles",
  /** A profile's page and the button that opens it: the pseudonym is not declined. */
  "adults.profile": "Profile: {pseudonym}",
  /** The voicing of the tutor's words by the device. */
  "adults.voicing": "Voicing",
  "adults.voicing-on": "Read the tutor's words aloud",
  "adults.speed": "Speed of voicing",
  "adults.speed-normal": "Normal",
  "adults.speed-slow": "Slow",
  /** The voice is the device's: chosen on the page This device of each device. */
  "adults.voicing-device":
    "The tutor's words are read by a voice of the device. Each device's voice is chosen on its page This device",
  /** Voicing and a screen reader would speak at once. */
  "adults.voicing-reader":
    "If you listen to a screen reader, turn voicing off: the two would speak at once",
  "adults.save": "Save",
  /** api kept the settings changed. */
  "adults.saved": "Saved",
  /** Save with nothing changed: nothing is asked. */
  "adults.unchanged": "Nothing has changed",
  /** A press would leave a profile's page with changes not saved: the question, its line, Don't Save. */
  "adults.unsaved-title": "Save changes?",
  "adults.unsaved-own": "The changes to your profile are not saved yet.",
  "adults.unsaved-line": "The changes to {pseudonym}'s profile are not saved yet.",
  "adults.unsaved-drop": "Don't Save",
  /** A child's profile in the list, while it waits for the learner's own consent. */
  "adults.learner-waits": "Learner · waits for their own consent",
  /** A child's page: the consent asked anew, not answered yet. */
  "adults.renew": "Photos of pages and own questions",
  "adults.renew-open": "Your answer is needed",
  "adults.renew-note": "They are off until you say yes to the new consent",
  "adults.reactivate-consent":
    "You did not agree to the new consent. A yes brings {pseudonym}’s profile back",
  /** A child's page: the age and the country given again, and why. */
  "adults.age": "Age and country",
  "adults.age-note":
    "Only the age category is kept, never the age. Give it again when the country changes",
  "adults.age-shut":
    "The profile is closed till its age is given again. Only the age category is kept, never the age",
  "adults.age-due":
    "A year has passed since the age was given: give it again. Only the age category is kept, never the age",
  /** The foot of a child's page: its deletion, by a fresh sign-in, and what it does. */
  "adults.delete": "Delete profile",
  "adults.delete-note":
    "Deletes {pseudonym}’s profile and its data on every device, and frees its place: an account has three children at most",
  /** The question before the deletion. */
  "adults.delete-title": "Delete {pseudonym}’s profile?",
  "adults.delete-line":
    "Everything of it is deleted on every device, and the consent given for it is withdrawn.",
  "adults.delete-yes": "Delete",
  /** Why the deletion asks the fresh sign-in. */
  "adults.delete-why":
    "To delete a profile, sign in with Google once more: it shows that the account’s grown-up is here",
  "adults.deleting": "Deleting the profile…",
  /** A child's page: its deactivation behind the PIN, above its deletion, and what it does. */
  "adults.deactivate": "Deactivate profile",
  "adults.deactivate-note":
    "Pauses {pseudonym}’s learning and the tutor on every device. Nothing is lost: you reactivate it with the PIN",
  "adults.deactivate-title": "Deactivate {pseudonym}’s profile?",
  "adults.deactivate-line":
    "{pseudonym} stops learning and the tutor is off, on every device. Nothing is lost, and the profile keeps its place among the three children. Unless you reactivate it with the PIN, it is deleted 12 months from now.",
  "adults.deactivate-yes": "Deactivate",
  "adults.deactivating": "Deactivating the profile…",
  /** A deactivated child's page: since when, until when, and its return behind the PIN. */
  "adults.learner-off": "Learner · deactivated",
  "adults.off-since": "Deactivated on {date}",
  "adults.off-line":
    "{pseudonym} doesn’t learn and the tutor is off, on every device. Unless you reactivate it, it is deleted on {due}",
  "adults.reactivate": "Reactivate profile",
  "adults.reactivate-note": "With the PIN. {pseudonym} learns again, with everything kept",
  /** The page Account: the account's deactivation and its deletion, each by a fresh sign-in. */
  "adults.account": "Account",
  "adults.account-deactivate": "Deactivate account",
  "adults.account-deactivate-note":
    "Pauses the whole account on every device: no one learns in it, and the tutor is off. Every profile and its data are kept: after signing in, Reactivate brings it back",
  "adults.account-delete": "Delete account",
  "adults.account-delete-note":
    "Deletes the account, every profile in it and their data on every device",
  /** The question before the account's deactivation, and why it asks the fresh sign-in. */
  "account.deactivate-title": "Deactivate the account?",
  "account.deactivate-line":
    "No one learns in it and the tutor is off, on every device. Every profile and its data are kept: after signing in, Reactivate brings it back. Unless you reactivate it, it is deleted 12 months from now.",
  "account.deactivate-yes": "Deactivate",
  "account.deactivate-why":
    "To deactivate the account, sign in with Google once more: it shows that the account’s grown-up is here",
  "account.deactivating": "Deactivating the account…",
  /** A deactivated account's screen, at every sign-in to it in place of the choice of the learner. */
  "account.off-title": "The account is deactivated",
  "account.off-line":
    "Since {since}, no one learns in it and the tutor is off, on every device. Every profile and its data are kept. Unless you reactivate it, it is deleted on {due}",
  "account.reactivate": "Reactivate",
  "account.reactivate-why":
    "To reactivate the account, sign in with Google once more: it shows that the account’s grown-up is here",
  "account.reactivating": "Reactivating the account…",
  /** The account's deletion: from its screen while deactivated, and from the page Account. */
  "account.delete": "Delete the account",
  "account.delete-title": "Delete the account?",
  "account.delete-line":
    "The account, every profile in it and all their data are deleted on every device, and the consents given are withdrawn.",
  "account.delete-yes": "Delete",
  "account.delete-why":
    "To delete the account, sign in with Google once more: it shows that the account’s grown-up is here",
  "account.deleting": "Deleting the account…",
  /** A teen who agreed in their own profile withdraws it there, with no PIN. */
  "account.own-note":
    "A teen who agreed in their own profile exports it or withdraws the consent here, with no PIN",
  "account.own-withdraw": "Withdraw consent",
  "account.own-withdraw-name": "Withdraw {name}’s consent",
  /** The export: its window while the file is put together, by whose data it holds. */
  "export.account": "Exporting the account…",
  "export.own": "Exporting your profile…",
  "export.of": "Exporting {name}’s profile…",
  "export.count": "Works copied: {done} of {total}",
  "export.line":
    "Keep this page open. The file is put together on this device and is sent nowhere.",
  "export.again-line":
    "A work changed on another device meanwhile: starting again, so that the file is whole.",
  /** What stopped it, and the way on. */
  "export.stopped": "The export has stopped",
  "export.stopped-line":
    "There is no connection. What is already copied is kept while this window is open.",
  "export.go-on": "Continue",
  "export.changing": "The works are still changing",
  "export.changing-line":
    "Someone is solving on another device, so the file would not be whole. Try again once they have finished.",
  "export.retry": "Try again",
  "export.old": "NovaTrail has been updated",
  "export.old-line":
    "This page is of an earlier version, which can’t make the file any more. Reload it, then export again.",
  "export.reload": "Reload",
  "export.failed": "The file could not be made",
  "export.failed-line":
    "Something kept on this device could not be read, so the file would not be whole. Nothing is lost or deleted.",
  /** The file, and what it holds: whoever opens it sees everything. */
  "export.ready": "The file is ready",
  "export.size": "ZIP · {size}",
  "export.holds":
    "It holds {name}’s work, handwriting and photos of pages: keep it where only you can open it. Work not finished on another device is not in it: export it there.",
  "export.holds-own":
    "It holds your work, handwriting and photos of pages: keep it where only you can open it. Work not finished on another device is not in it: export it there.",
  "export.holds-account":
    "It holds every profile’s work, handwriting and photos of pages: keep it where only you can open it. Work not finished on another device is not in it: export it there.",
  "export.save": "Save the file",
  /** Handed to the browser, which does not tell the app whether the file got there. */
  "export.saved": "Check your downloads",
  "export.saved-line":
    "The app can’t see whether the file got there: make sure that it is there and opens. Once this window is closed, the file is made anew.",
  "export.done": "Done",
  "export.back": "Back to the question",
  "export.save-again": "Save again",
  /** The rows of Settings that open it, and their notes. */
  "export.row": "Export the profile",
  "export.row-account": "Export the account",
  "export.row-mine": "Export my profile",
  "export.note": "Its data and works in one file, to keep",
  "export.note-own": "Your data and works in one file, to keep",
  "export.note-account": "Every profile’s data and works in one file, to keep",
  /** In a question that deletes or deactivates: the button, and the line before a copy and after it. */
  "export.first": "Export first",
  "export.again": "Export again",
  "export.first-work": "Export it first to keep the work.",
  "export.first-own": "Export it first to keep your work.",
  "export.copy": "You saved a copy: {file}. Check that it is there and opens.",
  /** A teen's own, on a deactivated account's screen. */
  "export.teen": "Export",
  "export.teen-name": "Export {name}’s profile",
  /** The storage of a profile's works on the server, on the profile's page. */
  "storage.title": "Keeping works on the server",
  "storage.on": "Keeping this profile's works on the server is on",
  "storage.off": "Keeping this profile's works on the server is off",
  /** The storage's switch: off, it opens the consent in place; on, it switches off at once, with no question. */
  "storage.keep": "Keep works on the server",
  "storage.off-hint":
    "It stops at once, and the copies of this profile's works on the server are erased. Finished works are only there: if you want them, export the profile first",
  /** In place of the switch, at the profile of a learner who decides about their own data. */
  "storage.learner-decides": "{name} decides about keeping works",
  "storage.learner-on": "Kept on the server as well, by {name}’s own consent.",
  "storage.learner-off": "Off: {name}’s works are only on the device.",
  "storage.learner-asked": "On since a grown-up switched it on, until {name} decides.",
  "storage.learner-note":
    "From the age of digital consent in their country, a learner decides this in their own menu, with no PIN.",
  /** The heading of the consent, above the text storage-consent. */
  "storage.consent": "Consent to keeping works on the server",
  /** What spec has the switch say: a work may tell of health and family; nobody reads it. */
  "storage.what":
    "A work may tell something personal, about health and family too. Nobody reads it",
  /** The checkbox of the consent: explicit, to what the works tell about health too. */
  "storage.agree":
    "I give my explicit consent to keeping this profile's works on the server, with what they tell about health",
  "storage.agree-needed": "To switch it on, tick the consent",
  /** api has a newer version of the text than the one shown: it is shown, and agreed to again. */
  "storage.text-changed": "The text of the consent has changed. Read it again and tick the consent",
  /** The button of the consent: switches the storage on. */
  "storage.switch-on": "Switch it on",
  /**
   * The list of the works on the server: a row of the profile's page for the adult who decides, and
   * of their own menu for a learner who does. Where each work lies is said of this device, whatever it
   * is; "works.newer-here" and the two after it are of a task written on two devices.
   */
  "works.title": "Works on the server",
  "works.mine": "My works on the server",
  "works.sub": plural({
    one: "{name} · {count} work, {size}",
    other: "{name} · {count} works, {size}",
  }),
  "works.server": "On the server",
  "works.server-note": "Nobody reads them, and they never go to an AI from there.",
  "works.here": "Only on this device",
  "works.here-note": "Tasks from paper are never sent to the server.",
  "works.both": "On the server and on this device",
  "works.far": "On the server, not on this device",
  "works.newer-here": "On the server; the latest writing is only on this device so far",
  "works.older-here": "On the server; this device has an earlier one",
  "works.own-here": "On the server from another device; this one keeps its own",
  /** Why a work is on this device alone. */
  "works.why-offline": "Not sent yet: no connection",
  "works.why-large": "Too large for the server",
  "works.why-waits": "Not sent yet",
  "works.why-erased": "Erased from the server",
  "works.why-check": "Goes to the server with the next check",
  "works.none": "No works on the server yet",
  "works.none-line": "A copy of each work comes here once it is checked.",
  "works.no-connection": "No connection.",
  "works.picture": "The work as it was written",
  "works.erase": "Erase from the server",
  "works.ask": "Erase this work from the server?",
  "works.ask-here": "The copy on this device stays.",
  "works.ask-far": "It is not on this device. If no other device has it, nobody can bring it back.",
  "works.erase-yes": "Erase",
  "works.erasing": "Erasing…",
  /** A task begun on another device: its work on its way to this one, here, or not come. */
  "carry.loading": "Bringing what you wrote on your other device…",
  "carry.here": "Here is what you wrote on your other device. Go on!",
  "carry.failed": "What you wrote on your other device has not come. It is safe on the server.",
  "carry.clean": "Start on a clean sheet",
  /** In place of a clean sheet, where this device holds an older part of the work. */
  "carry.go-on": "Go on with what is here",
  /**
   * In the head of the tutor's panel: the share of today's quota of platform AI the learner's
   * profile has used, as a percentage — never a sum of money.
   */
  "quota.learner": "Tutor time today: {percent} used",
  /** The share of the quota of platform AI, on a profile's page in the section for adults. */
  "quota.title": "Tutor time",
  "quota.hint":
    "How much of today's tutor time — the platform's AI, which checks work and words the tutor's replies — this profile and the whole account have used",
  /** The row of the share of the profile's own cap. */
  "quota.this-profile": "This profile",
  /** The row of the share of the cap of the whole account, which all its profiles use. */
  "quota.whole-account": "The whole account",
  /** A share at its row's end, beside its bar: {percent} is "40%". */
  "quota.used": "{percent} used",
  /** The profile's or the account's cap is reached: no work of the profile goes to platform AI. */
  "quota.reached":
    "Today's tutor time is used up: until it renews, the platform's AI checks no work of this profile",
  /** When the next family day begins, today on the device's clock, at {time}. */
  "quota.renews-today": "Tutor time renews today at {time}",
  "quota.renews-tomorrow": "Tutor time renews tomorrow at {time}",
  /** The same, later than tomorrow, on {date} with no year. */
  "quota.renews": "Tutor time renews on {date} at {time}",
  /** The account's tariff has no caps: platform AI is closed to it, and there is no share. */
  "quota.closed": "The platform's AI has no tutor time on this account now: it is closed to it",
  /**
   * The ring of tutor time at the top right of Home, Subjects and the skill map: its name, which
   * the number in it alone does not tell; {percent} is "40%". The ring's share is the profile's alone.
   */
  "quota.ring": "Tutor time: {percent} used today",
  "quota.ring-fresh": "Tutor time: none used today",
  "quota.ring-out": "Tutor time: used up today",
  /** The ring's pop-over: what the share means, under its heading, by how much is used. */
  "quota.fresh-title": "None used yet today",
  "quota.fresh-line": "The tutor has all of today's time for you.",
  "quota.low-title": "Plenty left today",
  "quota.low-line": "Enough for many more questions and checks.",
  "quota.half-title": "More than half used",
  "quota.half-line": "Keep some for checking your work.",
  "quota.high-title": "Almost used up",
  "quota.high-line": "When it ends, the tutor and the AI's check of works wait until it renews.",
  "quota.out-title": "Used up for today",
  "quota.out-line": "Until it renews, the tutor and the AI's check of works wait.",
  /** When it renews, under the pop-over's heading: today at {time}, tomorrow, or on {date}. */
  "quota.ring-renews-today": "Renews today at {time}",
  "quota.ring-renews-tomorrow": "Renews tomorrow at {time}",
  "quota.ring-renews": "Renews on {date} at {time}",
  "quota.spends":
    "The tutor's replies and the AI's reading of works spend it. When it ends, the task's own hints still help.",
  /** The way from the pop-over to the section for adults, where the account's share stands. */
  "quota.account-settings": "The whole account in Settings",
  /** The page Own AI key: its heading, and its place on the first page. */
  "ownkey.title": "Own AI key",
  "ownkey.hint": "Your own key at an AI provider, for the tutor's requests of your profile",
  "ownkey.open": "Set up an own AI key",
  /** The owner's profile as a learner is not open: the key is its, and goes with its requests. */
  "ownkey.not-open":
    "The key belongs to your profile as a learner and goes with its requests. Open your profile first",
  "ownkey.open-profile": "Open my profile",
  /** The account has no owner's profile of an adult as a learner. */
  "ownkey.no-profile": "Only your own profile as an adult learner can have an own AI key",
  /** What happens to the key: the caption of a group of four rows, each a line and one under it. */
  "ownkey.about": "About the key",
  "ownkey.server": "Goes to the server only with a request",
  "ownkey.server-line": "Only while the request runs: never into the database or the logs",
  "ownkey.billing": "The provider bills your account",
  "ownkey.billing-line": "Each request goes under your account and your terms with the provider",
  "ownkey.not-protected": "Not encrypted on this device",
  "ownkey.not-protected-line":
    "A PIN doesn't protect the key: whoever holds this device can get at a key kept on it",
  /** How to limit the damage, for OpenAI and Anthropic. */
  "ownkey.limits": "Set a hard spending limit",
  "ownkey.limits-line":
    "A separate OpenAI project with a hard limit, or a separate Anthropic workspace with a monthly limit, not the default one. Give the key a lifetime, and revoke it at the provider if it may have leaked",
  "ownkey.provider": "AI provider",
  "ownkey.provider-choose": "Choose the provider",
  /** The provider's row before one is chosen among several. */
  "ownkey.provider-none": "Not chosen",
  /** The server opens no provider to an own key: on a deployment, until its models are admitted. */
  "ownkey.no-providers":
    "No AI provider takes an own key on this server yet. Your profile's requests go to the platform's AI",
  "ownkey.key": "Key",
  "ownkey.key-placeholder": "Paste the key",
  "ownkey.key-needed": "Enter the key",
  "ownkey.keep": "Keep on this device",
  "ownkey.keep-hint": "Off: the key stays in this tab only, until you switch the learner or reload",
  "ownkey.connect": "Connect",
  /** The answers of the check of a new key; the former key, if any, stays as it was. */
  "ownkey.invalid": "The provider doesn't accept this key: it isn't valid, or it was revoked",
  "ownkey.no-permission": "The key is valid, but it has no right to the models the tutor uses",
  "ownkey.provider-closed": "This provider doesn't take an own key for your profile",
  "ownkey.check-failed": "The key couldn't be checked. Try again",
  /** The key connected, under its provider's name: {last4} its last four characters. */
  "ownkey.ending": "Key ending in {last4}",
  "ownkey.connected-hint": "Your profile's requests to the tutor go with this key",
  "ownkey.kept": "The key is kept on this device",
  "ownkey.in-memory": "The key is in this tab's memory alone",
  "ownkey.not-saved": "The key couldn't be kept on this device: it is in this tab's memory alone",
  "ownkey.replace": "Replace the key",
  "ownkey.replace-hint": "The key now connected stays until the new one passes the check",
  "ownkey.remove": "Remove key",
  /** The one way back to platform AI: the owner's action, never the app's. */
  "ownkey.remove-hint":
    "Your profile's requests then go to the platform's AI and spend its tutor time. The key keeps working at the provider: revoke it there if you no longer need it",
  "ownkey.remove-confirm": "The key is erased from this tab and from this device",
  "ownkey.removed": "The key is removed",
  /** What the last request on the key came to, and what the owner can do about it. */
  "ownkey.refused":
    "The provider refused the key at the last request. Replace the key, or remove it to go to the platform's AI",
  /** After the line of the limit, when the provider named no limit, or one the build does not know. */
  "ownkey.limit":
    "Raise the limit or top up the balance at the provider, replace the key, or remove it to go to the platform's AI",
  /** The same, after the spending limit the owner set: no time comes beside it. */
  "ownkey.limit-spend":
    "Raise the spending limit you set at the provider, replace the key, or remove it to go to the platform's AI",
  /** The same, after the ceiling of the provider's tier, with or without when access comes back. */
  "ownkey.limit-tier": "Replace the key, or remove it to go to the platform's AI",
  /** The same, after the balance of the key's account. */
  "ownkey.limit-balance":
    "Top up the balance at the provider, replace the key, or remove it to go to the platform's AI",
  /** The same, after the payment the provider could not take. */
  "ownkey.limit-payment":
    "Check the payment details at the provider, replace the key, or remove it to go to the platform's AI",
  /** The page This device: its heading, and its place on the first page. */
  "device.title": "This device",
  "device.hint": "What the app keeps on this device, and how to erase it",
  "device.open": "See what is on this device",
  /** The attempts a profile keeps unfinished on this device. */
  "device.unfinished": plural({
    one: "{count} unfinished task",
    other: "{count} unfinished tasks",
  }),
  /** About how much space the profile's data takes on this device: an estimate. */
  "device.size": "Its data here takes about {size}",
  "device.none": "Nothing of this profile is kept on this device",
  "device.unreadable": "The data of this profile on this device can't be read",
  /**
   * While a work of the profile is on this device alone — its storage off, or the last PutWork of a
   * work not gone through: the warning of its loss.
   */
  "device.only-here":
    "Its work is on this device alone: if the site's data is erased, the work is lost",
  /** The owner's own key kept on this device: {provider} is the provider's name. */
  "device.own-key": "Its own AI key is kept on this device: a key of {provider} ending in {last4}",
  "device.erase-profile": "Erase the profile's data on this device",
  /** The question before the profile's data goes: the pseudonym is not declined. */
  "device.erase-profile-confirm":
    "Profile: {pseudonym}. Its unfinished work on this device is lost. So are its pages from paper, with their photos: they are kept only here and can’t be brought back. Nothing changes on the server",
  /** The button that answers the question yes. */
  "device.erase": "Erase",
  "device.erased": "Erased",
  /** A database another tab still holds: the registry keeps it, and the next start erases it. */
  "device.left": "Not all of it was erased. The app finishes at the next start",
  "device.erase-failed": "Nothing was erased. Try again",
  /** The space the whole site takes, as the browser estimates it. */
  "device.space": "Space",
  "device.estimate":
    "The app takes about {usage} here, of the {quota} the browser gives it. This is the browser's estimate for the whole site",
  /** Whether the browser agreed to keep the site's data: persistent storage. */
  "device.keeping": "Keeping the data",
  "device.persisted": "The browser has agreed to keep the site's data",
  "device.not-persisted": "The browser hasn't agreed to keep the site's data",
  "device.persist": "Ask the browser to keep it",
  "device.refused": "The browser didn't agree. The data is kept, but the browser may erase it",
  /** What the browser may erase by itself, and Safari's seven days. */
  "device.browser-erases":
    "The browser may erase the site's data by itself when space runs low. Safari erases it after seven days of use in which this app isn't touched",
  /** The data of a web app on the Home Screen is kept apart from Safari's. */
  "device.home-screen":
    "In Safari, the app can be added to the Home Screen: there its data isn't erased after seven days. But it is apart from Safari's: you sign in there again, and unfinished work from this tab doesn't move there",
  "device.erase-all": "Erase everything on this device",
  /** The question before everything goes: the work, the device's language, and the sign-in. */
  "device.erase-all-confirm":
    "Everything the app keeps on this device is lost: the work of every profile and the language of the device. Pages from paper, with their photos, are kept only here and can’t be brought back. The app signs out, and nothing changes on the server",
  "device.erase-all-failed": "The sign-out didn't go through, so nothing was erased. Try again",
  /** The speaker button beside a text: reads it by the device's voice, not "listen". */
  "voice.read": "Read aloud",
  /** Beside a speaker button that cannot read: {language} is the name of the text's language. */
  "voice.no-voice": "This device has no voice for {language}",
  /** Beside a speaker button on Android and Linux before an adult's leave on this device. */
  "voice.ask-adult": "On this device, an adult turns voicing on first",
  /** The task screen's switch of the voicing of the tutor's words: pressed while it is on. */
  "voice.toggle": "Voicing",
  /** The page This device, in a browser with no speech synthesis. */
  "voice.unsupported": "This browser doesn't read text aloud. The text stays on the screen",
  /** On Android and Linux: why the voicing waits for the adult. */
  "voice.leave-why":
    "On this device the system chooses the voice, and the browser can't tell whether it speaks on the device or sends the text over the network. So the app reads aloud here only once you turn it on",
  "voice.not-allowed": "Voicing is off on this device",
  "voice.allowed": "Voicing is on on this device",
  "voice.disallowed": "Voicing is off on this device now",
  "voice.allow": "Turn voicing on on this device",
  "voice.disallow": "Turn voicing off on this device",
  /** Above the voices of each language. */
  "voice.languages": "Each language is read by a voice of this device. You can choose it",
  /** Says a sentence by the voice chosen. */
  "voice.sample": "Read a sample aloud",
  "voice.not-kept": "The choice wasn't kept on this device. Try again",
  /** The name of the part of the tutor's panel that holds its words and the verdicts, and scrolls. */
  "tutor.conversation": "Conversation",
  /**
   * The field of the tutor's panel: the microphone listening, its Stop, the line under the field
   * once the browser's recognition put the voice in it, the line when it heard nothing, and the
   * mark under a line the learner sent by voice.
   */
  "tutor.listening": "Listening…",
  "tutor.stop": "Stop",
  "tutor.dictated": "From your voice: read it, correct it, then send.",
  "tutor.unheard": "Nothing was heard. Try again, or type.",
  "tutor.stopped": "Stopped: your question is back in the field — change it and send it again.",
  "tutor.by-voice": "By voice",
  /** The heading of the page on the tutor. */
  "tutor.title": "How to use the AI tutor safely",
  "tutor.what": "The tutor is an AI",
  "tutor.what-1":
    "The tutor, which gives hints and explains, is an AI: a computer program, not a person. No person writes its replies while you learn",
  "tutor.what-2":
    "Whether an answer to a task of a subject is right, a program decides by the task's key; a task from your paper the AI checks. The AI also reads your work, the handwriting or the drawing, and words the tutor's replies",
  "tutor.wrong": "It can be wrong",
  "tutor.wrong-1":
    "An AI can misread the work or say what isn't so. If its words seem wrong, read the task again and check what you can yourself",
  /** Explain differently is the button of the block Tutor, once on each rung. */
  "tutor.wrong-2":
    "When it can't read the work, it asks you to write it again. When its words after a wrong answer aren't clear, the button Explain differently says them another way, once",
  "tutor.gets": "What it gets, and what it doesn't",
  "tutor.gets-1":
    "To check the work, the app sends a picture of it with the task. Your name, your pseudonym and any ID never go to the AI",
  "tutor.gets-2":
    "But the picture shows everything on the sheet. So don't write your name or the real names of people you know on it, nor anything else personal: an address, a phone number, a school",
  "tutor.gets-3": "Which AI services the tutor uses, and what they keep, the privacy policy says",
  "tutor.learn": "It is there to help you learn",
  "tutor.learn-1":
    "The tutor gives hints step by step; it doesn't solve the task for you. Try on your own first: what you work out yourself, you learn best",
  "tutor.personal": "It is not someone to confide in",
  "tutor.personal-1":
    "The tutor is there for the task, and it needs nothing personal about you. Don't write to it about your health, your family or your feelings, and don't look to it for advice on them: talk to someone you trust",
  "tutor.personal-2":
    "If it asks for something personal, or says something that upsets you or seems unsafe, stop and tell someone you trust",
  "tutor.problem": "If something is wrong",
  /** Report a problem is the button beside each reply of the tutor. */
  "tutor.problem-1":
    "Beside each reply of the tutor, the adult of the account can press Report a problem, in a child's profile behind the PIN. The report goes to the operator of the app, who reviews it within 3 days",
  "tutor.problem-2":
    "The report keeps the tutor's words and what is written in it as they are, so write no names in it",
  /** The button to the section Who we are of the privacy policy in force. */
  "tutor.operator": "Who runs the app",
  /** On a child's page in Settings: what the grown-up reads of the child's learning. */
  "adults.learning": "Learning",
  "adults.learning-note":
    "Too easy or too hard? Each grade is a subject of its own: connect another one on the page Subjects of {pseudonym}'s profile.",
  /** The page of a child's attempts and of the mistakes that repeat in them, for the grown-up alone. */
  "progress.title": "Tasks and mistakes",
  "progress.none": "Nothing solved yet",
  "progress.none-line": "What {pseudonym} solves will be here, with why each task was given.",
  "progress.traps": "Repeating mistakes",
  "progress.traps-none": "No mistake has repeated yet",
  /** Under a mistake that repeats: in how many tasks, and the day of the last. */
  "progress.trap-line": plural({
    one: "{count} task · last on {date}",
    other: "{count} tasks · last on {date}",
  }),
  "progress.trap-title": "A mistake that repeats",
  /** Over the module's advice on the mistake. */
  "progress.trap-helps": "What helps",
  "progress.done": "Done",
  "progress.today": "Today",
  "progress.earlier": "Show earlier",
  "progress.topic-note":
    "The topic of a task is named once it is solved: before that, it could give the solution away.",
  /** A solved task whose version of the module is no longer read, so that nothing names it. */
  "progress.task": "A task",
  "progress.task-unsolved": "A task, not solved",
  /** Before the title of a lesson. */
  "progress.lesson": "Lesson:",
  "progress.lesson-untitled": "A lesson",
  /** How an attempt came out, after its time; {how} is one of the words below. */
  "progress.how-mistakes": plural({
    one: "{how}, {count} mistake",
    other: "{how}, {count} mistakes",
  }),
  "progress.how-first": "solved at once",
  "progress.how-solved": "solved",
  "progress.how-shown": "the solution was shown",
  "progress.how-open": "being solved now",
  "progress.how-left": "left",
  "progress.how-abandoned": "left: nothing was done for 7 days",
  "progress.how-unchecked": "closed: this version of the subject is no longer given",
  "progress.how-not-suitable": "stopped: its lesson no longer fits the profile",
  "progress.how-used-up": "the answers ran out",
  "progress.how-over": "over",
  "progress.grown-up": "With grown-up mode: does not count",
  /** Why the program gave the task; {reason} is one of the words below. */
  "progress.why": "Why: {reason}",
  "progress.why-mistake": "practice after a mistake",
  "progress.why-new": "a new topic",
  "progress.why-queue": "to go on with a topic begun",
  "progress.why-review": "time to review",
  "progress.why-probe": "to check a topic put off before",
  "progress.why-skill": "the topic was chosen by hand",
  "progress.why-order": "next in the author's order",
  "progress.why-run": "the lesson goes on",
  "progress.why-rotation": "this topic has not come for a while",
  "progress.why-lesson": "the lesson was chosen",
  "progress.why-goal": "towards the goal",
  "progress.why-again": "begun again",
  /** Beside each reply of the tutor, for the adult of the account. */
  "report.button": "Report a problem",
  /** Its name in a child's profile, where it bears a lock and asks the grown-ups' PIN first. */
  "report.button-pin": "Report a problem, behind the PIN",
  /** Under "For grown-ups" on the PIN before the form. */
  "report.pin-line": "Enter the PIN to report the tutor's words",
  /** The heading of the form of a report, below the words it is about. */
  "report.title": "Report a problem with these words",
  /** The group of the six kinds of a problem, one of which the adult picks. */
  "report.kind": "What is wrong with the words?",
  "report.kind-wrong": "Wrong",
  "report.kind-unclear": "Unclear",
  "report.kind-not-for-age": "Not right for the learner's age",
  "report.kind-harmful": "Harmful, dangerous or upsetting",
  "report.kind-personal": "Asks about something personal, or talks of it",
  "report.kind-other": "Something else",
  /** The label of the text of a report, which may be left empty. */
  "report.text": "What else to say, if anything",
  /** The report keeps the text for a year after its review, as written. */
  "report.text-hint":
    "Up to 1000 characters. Please write no names in it, yours or anyone else's: the report keeps it as it is written",
  "report.words": "The tutor's words above go with the report, as the app showed them",
  "report.send": "Send",
  "report.no-kind": "Choose what is wrong",
  /** The kind Something else, sent with no text. */
  "report.no-text": "Say in the text what is wrong",
  /** The answer of api; {date} is the day the operator reviews it by. */
  "report.sent": "Thank you: the report is sent. It will be reviewed by {date}",
  "report.sent-undated": "Thank you: the report is sent",
  /** The wait after Send, once it passes 0.3 s. */
  "report.sending": "Sending the report…",
  /**
   * Under "Open camera" on the card of a task from paper and on the camera's screen: a name on the
   * page would go to the AI with its photo.
   */
  "paper.names": "Keep names out of the photo",
  /** The heading of the camera's screen. */
  "paper.camera": "Photo of a page",
  /** The device has no camera, or the browser was not let use it: the photos are the way in. */
  "paper.no-camera": "The camera isn't available here. Choose a photo of the page instead",
  "paper.unreadable": "This picture can't be read. Take another photo, or choose one",
  /** The heading of the screen where the learner picks the tasks of the page. */
  "paper.title": "Your page",
  /** After "{count} tasks found" in the top bar's middle, between dots: those framed by hand. */
  "paper.drawn": plural({
    one: "{count} framed by you",
    other: "{count} framed by you",
  }),
  /** The top bar's button that throws the page away and opens the camera again. */
  "paper.retake": "Retake",
  /** In its place on a page from a file: chooses another file. */
  "paper.another-file": "Another file",
  "paper.remove-all": "Remove all frames",
  /** While FindTasks is under way. */
  "paper.finding": "Finding the tasks on the page…",
  /** FindTasks gave no frames: the learner draws them. */
  "paper.none-found": "No tasks were found",
  "paper.none-found-how": "Drag a frame round each task you want to solve",
  "paper.find-again": "Find the tasks again",
  /**
   * At the head of the bar: FindTasks gave the most tasks one page begins, {max}, and the page may
   * hold more; or more than {max} are picked, and "Start" is shut. Each a sentence in bold, no full
   * stop of its own, and what to do after it.
   */
  "paper.at-most": "{max} tasks is the most at once",
  "paper.at-most-how":
    "To take another, remove one of these with its cross and drag a frame round the one you want. You can also drag one frame round several tasks, or ask the tutor to",
  "paper.too-many": "At most {max} tasks start at once",
  "paper.too-many-how": "Leave some out",
  /** In the middle of the top bar once the tasks are found. */
  "paper.found-head": plural({
    one: "{count} task found",
    other: "{count} tasks found",
  }),
  /** A task's frame, a button; {n} is its place on the page, from the top. */
  "paper.select": "Select task {n}",
  "paper.deselect": "Deselect task {n}",
  /** A frame drawn by hand; {n} is its place on the page, from the top. */
  "paper.select-drawn": "Select your frame, task {n}",
  "paper.deselect-drawn": "Deselect your frame, task {n}",
  /** The first of two taps is down: the second one makes the frame. */
  "paper.corner": "Now tap the opposite corner of the task",
  /** The note above the bar, beside a lock. */
  "paper.note":
    "The AI looked at the whole page to find the tasks. The photo stays on this device. Drag a frame round a task it missed.",
  "paper.select-all": "Select all",
  "paper.select-none": "Select none",
  "paper.picked": "{count} of {total} selected",
  "paper.start": "Start",
  /** The row's button of the screen of solving that opens the tutor's panel. */
  "paper.ask": "Ask",
  /**
   * The tutor's chat on the page to pick from: its line of what it takes, the field of a
   * request and its buttons, and the program's line of what the request came to.
   */
  "paper.ask-hello":
    "Say which tasks to take from this page and how to split them: a column, a row, each example on its own. Only the frames change.",
  "paper.ask-label": "Your request about the page",
  "paper.ask-placeholder": "Say which tasks to take…",
  "paper.ask-send": "Send",
  /** The microphone of the tutor's field, which puts what the learner says into it as text. */
  "paper.ask-voice": "Dictate",
  "paper.asked-found": plural({
    one: "Found {count} task",
    other: "Found {count} tasks",
  }),
  "paper.asked-found-line": "Your own frames stay. Undo brings back the frames before.",
  "paper.asked-none": "No tasks found for that",
  "paper.asked-none-line": "The frames stay as they were.",
  "paper.undo": "Undo",
  "paper.undone": "The frames are back as they were",
  /** Start is shut: without AI a task from paper can't be checked. */
  "paper.no-ai": "Without the AI a task from paper can't be checked",
  /** The heading of the screen of solving: a task the AI found; {n} is its place on the page. */
  "paper.task": "Task {n}",
  /** A frame drawn by hand; {n} is its place on the page, from the top. */
  "paper.your-frame": "Your frame, task {n}",
  /** The button between ‹ and ›, which opens the list of the tasks begun. */
  "paper.counter": "{n} / {total}",
  /** The list's heading, and the button's name, which holds its caption as said (WCAG 2.5.3). */
  "paper.tasks": "Tasks",
  "paper.tasks-done": "{n} of {total} done",
  "paper.task-solved": "Solved",
  "paper.task-not-yet": "Not yet",
  "paper.task-so-far": "So far correct",
  "paper.task-no-key": "Cannot be checked",
  "paper.task-closed": "Closed",
  "paper.task-to-do": "Not checked yet",
  "paper.tasks-open": "Tasks, {n} / {total}",
  /** At the list's head: back to the page, to pick more of its tasks. */
  "paper.add": "Add",
  /** The button on the card "Tasks from my paper", its icon alone, that opens the profile's pages from paper kept on the device, and its pop-over's heading. */
  "paper.pages": "Solving history",
  /** The button's description: the number on its corner. */
  "paper.pages-count": plural({
    one: "{count} page kept",
    other: "{count} pages kept",
  }),
  /** Beside the heading of its pop-over. */
  "paper.pages-here": "on this device",
  /** A page in it: when it was photographed, and how many tasks were begun on it. */
  "paper.page": "{when} · {tasks}",
  "paper.page-tasks": plural({
    one: "{count} task",
    other: "{count} tasks",
  }),
  /** The pop-over while the device keeps no page of the profile. */
  "paper.pages-none": "No pages yet",
  /** A page that would not open: the device keeps it no more. */
  "paper.page-gone": "This page isn't on this device any more",
  /** Under the list: how many pages live, where and until when. */
  "paper.pages-kept": plural({
    one: "The latest {count} page is kept on this device until the profile is deleted, and is in its export.",
    other:
      "The latest {count} pages are kept on this device until the profile is deleted, and are in its export.",
  }),
  /** Check pressed with nothing written, on the sheet or on the task. */
  "paper.write-first": "Write your solution first",
  "paper.write-first-line": "Write it with the pen on the sheet or on the task, then Check.",
  /** A task of a module with options on its tracing paper: Check with none chosen, and the one chosen. */
  "paper.choose-first": "Choose an answer first",
  "paper.choose-first-line": "Tap the list button on the task and choose one.",
  "paper.choose-first-open": "Tap one of the answers on the task.",
  "paper.chose": "You chose {text}",
  /** A task of a module on the sheet: its name and the pill of its task skill. */
  "paper.module-task": "Task of the module",
  "paper.skill-tutor": "The tutor picks",
  /** The pill of the task skill whose module's skills did not come, and its name to a screen reader. */
  "paper.skill-failed": "Skill didn't load",
  "paper.skill-retry": "Skill didn't load. Try again",
  /** The card of a Check of a task from paper that read nothing of a solution in any task. */
  "paper.no-key": "Couldn't check this one",
  "paper.no-key-line":
    "No solution could be read here. Write it out, then Check again. Hints still work.",
  /** The tutor's first line on the screen of solving, and its field of a question about the task. */
  "paper.solve-hello":
    "Ask about this task by text or voice, or take a hint: the tutor answers with a question, never with the answer. A program checks every answer.",
  /** The same line where nobody answers a question: no model may word a hint for the learner. */
  "paper.hints-hello":
    "Take a hint: it helps with a question, never with the answer. A program checks every answer.",
  "paper.question-label": "Your question about the task",
  "paper.question-placeholder": "Ask about this task…",
  /**
   * Grown-up mode of the tutor on a task from paper, behind the grown-ups' PIN: the key in the
   * panel's head, its name; the PIN's dialog — its line, the line where the account's first PIN is
   * set, the dots of the digits entered for a screen reader, Cancel and the delete key.
   */
  "grown.mode": "Grown-up mode",
  "grown.pin-line": "Enter your PIN to lift the tutor's limits on this task.",
  "grown.set-line": "From now on, grown-up mode opens with this PIN.",
  "grown.pin-dots": "{n} of 4 digits",
  "grown.pin-cancel": "Cancel",
  "grown.pin-delete": "Delete",
  /** The band under the panel's head while the mode is on, and its button. */
  "grown.band-line": "No limits, up to the full solution. Turn it off before the child goes on.",
  "grown.off": "Turn off",
  /** The lines of the conversation as the mode is turned on and off. */
  "grown.on-title": "Grown-up mode on",
  "grown.on-line": "The tutor does what the grown-up asks, up to the full solution.",
  "grown.off-title": "Grown-up mode off",
  "grown.off-line": "The tutor's limits are back: hints and questions, never the answer.",
  /** The field while the mode is on, and the head's line while the tutor acts on the sheet. */
  "grown.placeholder": "Ask for anything, up to the full solution…",
  "grown.writing": "Writing on the sheet…",
  /** The card of a task from paper with no answer yet and no mistake in its solution so far. */
  "paper.so-far": "So far correct",
  "paper.so-far-line": "No mistake yet. Go on to the answer, then Check.",
  /**
   * The card of a frame of several tasks: {n} of the {of} tasks checked are correct; {tasks} are
   * the numbers of those whose answer was not read, in the frame's order.
   */
  "paper.parts-correct": "Correct · {n} of {of}",
  "paper.parts-not-yet": "Not yet · {n} of {of} correct",
  "paper.parts-so-far": "So far correct · {n} of {of} done",
  "paper.parts-unread": "No answer was read in tasks {tasks}",
  /** The tick and the cross by an answer on the crop, for a screen reader; {n} is the task's number in the frame. */
  "paper.mark-correct": "Task {n}: correct",
  "paper.mark-not-yet": "Task {n}: not yet",
  /** The cards of a work with no final answer, or more than one: written, or one option circled. */
  "paper.no-answer": "No answer found",
  "paper.no-answer-line": "Write your answer, or circle one option, then Check.",
  "paper.several": "More than one answer",
  "paper.several-line": "Leave one answer or one circled option, then Check.",
  /** In place of the words of a code from api this build does not know: a newer api sent it. */
  "common.unknown": "This version of the app doesn't know this yet",
} as const satisfies Dictionary;
