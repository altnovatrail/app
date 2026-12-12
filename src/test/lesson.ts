// The lesson of the course Olympiad Maths, grade 1, on signs, as api gives its open view: a copy
// of the module's lesson, which the screens of the lesson and their tests draw, with no scene's
// key; one of its tasks of On your own, its class catalog, its technique and its memo, open.
// Synthetic content of a module, no learner's.
import type * as open from "@altnovatrail/spec/formatv0/open";

export const SIGNS: open.Lesson = {
  id: "attributes",
  title: "Find it by its signs",
  class: "find-by-signs",
  technique: "mark-off",
  for_adult: {
    idea: "To find the right card, check every sign on every card, one sign at a time. Check a “no” sign — “no hat” — as carefully as a “yes” sign.",
    drawing: {
      text: "Cards down the side, signs on top, a tick or a cross in each square. The row with every tick is the one.",
    },
    ask: [
      "Which words are the signs? Mark them.",
      "Cross out every card without the first sign. Which did you cross out?",
      "Now the second sign. Who is left?",
      "Does it have every sign?",
    ],
    mistakes: [
      {
        mistake: "One sign checked",
        say: "“Horns, yes. And the hat?”",
      },
      {
        mistake: "“No hat” read as “a hat”",
        say: "“Read again what it says about the hat.”",
      },
      {
        mistake: "The brightest card chosen",
        say: "“Does the task name a colour?”",
      },
      {
        mistake: "A card skipped",
        say: "“Point at each one.”",
      },
    ],
    avoid: ["point at the right card", "hold the pen or stylus for the child", "say “it’s easy”"],
    game: "“Guess who I’m thinking of”: five or six toys; the child asks only yes-or-no questions about signs and puts away the ones that don’t fit. Then swap roles.",
    praise: "“You checked every sign in turn — just like a detective.”",
  },
  segments: [
    {
      interactive: {
        kind: "cards",
        scene_schema: 1,
        scenes: {
          riddle: {
            scene: {
              signs: [
                {
                  id: "colour",
                  label: "colour",
                  values: [
                    {
                      id: "blue",
                      label: "blue",
                    },
                    {
                      id: "pink",
                      label: "pink",
                    },
                    {
                      id: "yellow",
                      label: "yellow",
                    },
                    {
                      id: "purple",
                      label: "purple",
                    },
                    {
                      id: "green",
                      label: "green",
                    },
                    {
                      id: "orange",
                      label: "orange",
                    },
                  ],
                },
                {
                  id: "pattern",
                  label: "pattern",
                  values: [
                    {
                      id: "plain",
                      label: "plain",
                    },
                    {
                      id: "stripes",
                      label: "stripes",
                    },
                    {
                      id: "spots",
                      label: "spots",
                    },
                  ],
                },
                {
                  id: "eyes",
                  label: "eyes",
                  values: [
                    {
                      id: "1",
                      label: "one eye",
                    },
                    {
                      id: "2",
                      label: "two eyes",
                    },
                    {
                      id: "3",
                      label: "three eyes",
                    },
                  ],
                },
                {
                  id: "horns",
                  label: "horns",
                  values: [
                    {
                      id: "no",
                      label: "no horns",
                    },
                    {
                      id: "yes",
                      label: "horns",
                    },
                  ],
                },
                {
                  id: "hat",
                  label: "hat",
                  values: [
                    {
                      id: "no",
                      label: "no hat",
                    },
                    {
                      id: "yes",
                      label: "a hat",
                    },
                  ],
                },
                {
                  id: "legs",
                  label: "legs",
                  values: [
                    {
                      id: "2",
                      label: "two legs",
                    },
                    {
                      id: "3",
                      label: "three legs",
                    },
                  ],
                },
              ],
              groups: [
                {
                  id: "bips",
                  label: "Bips",
                  cards: [
                    {
                      id: "b1",
                      signs: {
                        colour: "blue",
                        pattern: "stripes",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "b2",
                      signs: {
                        colour: "pink",
                        pattern: "stripes",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "b3",
                      signs: {
                        colour: "yellow",
                        pattern: "stripes",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                  ],
                },
                {
                  id: "not-bips",
                  label: "Not Bips",
                  cards: [
                    {
                      id: "n1",
                      signs: {
                        colour: "purple",
                        pattern: "stripes",
                        eyes: "3",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "n2",
                      signs: {
                        colour: "green",
                        pattern: "spots",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                  ],
                },
                {
                  id: "choices",
                  label: "Which one is a Bip?",
                  cards: [
                    {
                      id: "A",
                      signs: {
                        colour: "orange",
                        pattern: "stripes",
                        eyes: "3",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "B",
                      signs: {
                        colour: "blue",
                        pattern: "spots",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "C",
                      signs: {
                        colour: "green",
                        pattern: "stripes",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "D",
                      signs: {
                        colour: "pink",
                        pattern: "plain",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "E",
                      signs: {
                        colour: "yellow",
                        pattern: "stripes",
                        eyes: "3",
                        horns: "no",
                        hat: "yes",
                        legs: "2",
                      },
                    },
                  ],
                },
              ],
              options: [
                {
                  id: "unsure",
                  label: "Not sure yet",
                },
              ],
              choose: {
                from: ["choices"],
              },
              goal: {
                like: "bips",
                among: ["choices"],
              },
            },
          },
          key: {
            scene: {
              signs: [
                {
                  id: "colour",
                  label: "colour",
                  values: [
                    {
                      id: "blue",
                      label: "blue",
                    },
                    {
                      id: "pink",
                      label: "pink",
                    },
                    {
                      id: "yellow",
                      label: "yellow",
                    },
                    {
                      id: "purple",
                      label: "purple",
                    },
                    {
                      id: "green",
                      label: "green",
                    },
                    {
                      id: "orange",
                      label: "orange",
                    },
                  ],
                },
                {
                  id: "pattern",
                  label: "pattern",
                  values: [
                    {
                      id: "plain",
                      label: "plain",
                    },
                    {
                      id: "stripes",
                      label: "stripes",
                    },
                    {
                      id: "spots",
                      label: "spots",
                    },
                  ],
                },
                {
                  id: "eyes",
                  label: "eyes",
                  values: [
                    {
                      id: "1",
                      label: "one eye",
                    },
                    {
                      id: "2",
                      label: "two eyes",
                    },
                    {
                      id: "3",
                      label: "three eyes",
                    },
                  ],
                },
                {
                  id: "horns",
                  label: "horns",
                  values: [
                    {
                      id: "no",
                      label: "no horns",
                    },
                    {
                      id: "yes",
                      label: "horns",
                    },
                  ],
                },
                {
                  id: "hat",
                  label: "hat",
                  values: [
                    {
                      id: "no",
                      label: "no hat",
                    },
                    {
                      id: "yes",
                      label: "a hat",
                    },
                  ],
                },
                {
                  id: "legs",
                  label: "legs",
                  values: [
                    {
                      id: "2",
                      label: "two legs",
                    },
                    {
                      id: "3",
                      label: "three legs",
                    },
                  ],
                },
              ],
              groups: [
                {
                  id: "cards",
                  cards: [
                    {
                      id: "A",
                      signs: {
                        colour: "green",
                        pattern: "plain",
                        eyes: "2",
                        horns: "yes",
                        hat: "yes",
                        legs: "2",
                      },
                    },
                    {
                      id: "B",
                      signs: {
                        colour: "blue",
                        pattern: "plain",
                        eyes: "2",
                        horns: "yes",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "C",
                      signs: {
                        colour: "pink",
                        pattern: "plain",
                        eyes: "2",
                        horns: "no",
                        hat: "yes",
                        legs: "2",
                      },
                    },
                    {
                      id: "D",
                      signs: {
                        colour: "yellow",
                        pattern: "plain",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "E",
                      signs: {
                        colour: "purple",
                        pattern: "plain",
                        eyes: "2",
                        horns: "yes",
                        hat: "yes",
                        legs: "2",
                      },
                    },
                  ],
                },
              ],
              table: {
                columns: [
                  {
                    id: "horns",
                    label: "horns",
                    sign: "horns",
                    is: "yes",
                  },
                  {
                    id: "no-hat",
                    label: "no hat",
                    sign: "hat",
                    is: "no",
                  },
                ],
              },
              goal: {
                signs: {
                  all: [
                    {
                      sign: "horns",
                      is: "yes",
                    },
                    {
                      sign: "hat",
                      not: "yes",
                    },
                  ],
                },
              },
            },
          },
          fork: {
            scene: {
              signs: [
                {
                  id: "colour",
                  label: "colour",
                  values: [
                    {
                      id: "blue",
                      label: "blue",
                    },
                    {
                      id: "pink",
                      label: "pink",
                    },
                    {
                      id: "yellow",
                      label: "yellow",
                    },
                    {
                      id: "purple",
                      label: "purple",
                    },
                    {
                      id: "green",
                      label: "green",
                    },
                    {
                      id: "orange",
                      label: "orange",
                    },
                  ],
                },
                {
                  id: "pattern",
                  label: "pattern",
                  values: [
                    {
                      id: "plain",
                      label: "plain",
                    },
                    {
                      id: "stripes",
                      label: "stripes",
                    },
                    {
                      id: "spots",
                      label: "spots",
                    },
                  ],
                },
                {
                  id: "eyes",
                  label: "eyes",
                  values: [
                    {
                      id: "1",
                      label: "one eye",
                    },
                    {
                      id: "2",
                      label: "two eyes",
                    },
                    {
                      id: "3",
                      label: "three eyes",
                    },
                  ],
                },
                {
                  id: "horns",
                  label: "horns",
                  values: [
                    {
                      id: "no",
                      label: "no horns",
                    },
                    {
                      id: "yes",
                      label: "horns",
                    },
                  ],
                },
                {
                  id: "hat",
                  label: "hat",
                  values: [
                    {
                      id: "no",
                      label: "no hat",
                    },
                    {
                      id: "yes",
                      label: "a hat",
                    },
                  ],
                },
                {
                  id: "legs",
                  label: "legs",
                  values: [
                    {
                      id: "2",
                      label: "two legs",
                    },
                    {
                      id: "3",
                      label: "three legs",
                    },
                  ],
                },
              ],
              groups: [
                {
                  id: "cards",
                  cards: [
                    {
                      id: "A",
                      signs: {
                        colour: "orange",
                        pattern: "spots",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "B",
                      signs: {
                        colour: "blue",
                        pattern: "spots",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "C",
                      signs: {
                        colour: "pink",
                        pattern: "spots",
                        eyes: "1",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "D",
                      signs: {
                        colour: "green",
                        pattern: "stripes",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "E",
                      signs: {
                        colour: "yellow",
                        pattern: "stripes",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "F",
                      signs: {
                        colour: "purple",
                        pattern: "stripes",
                        eyes: "3",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                  ],
                },
              ],
              goal: {
                signs: {
                  all: [
                    {
                      sign: "pattern",
                      is: "spots",
                    },
                    {
                      sign: "eyes",
                      is: "2",
                    },
                  ],
                },
              },
            },
          },
        },
        walkthrough: {
          steps: [
            {
              stage: "riddle",
              statement: [
                {
                  text: "These are Bips. These are not Bips. Which one is a Bip?",
                },
              ],
              instruction: "Tap the one you think is a Bip.",
              lines: [
                "These are Bips, and these are not. Which of the five is a Bip? Just try — there is no score for this one.",
              ],
              leading_question: "Look at the three Bips. What do all of them have?",
              view: {
                scene: "riddle",
                moves: [],
              },
              hint: {
                handle: "highlight",
                arguments: {
                  parts: ["bips"],
                },
              },
            },
            {
              stage: "key",
              role: "notice",
              statement: [
                {
                  text: "Which creature has ",
                },
                {
                  word: "horns",
                  text: "horns",
                },
                {
                  text: " but ",
                },
                {
                  word: "no-hat",
                  text: "no hat",
                },
                {
                  text: "?",
                },
              ],
              instruction: "Underline or circle the two signs in the question.",
              lines: [
                "Find the two signs in the question and mark them with the pen, any way: underline or circle.",
              ],
              leading_question: "What must the creature have? And what must it not have?",
              praise: "Yes: horns — yes, hat — no. Two signs to check on every card.",
              view: {
                scene: "key",
                moves: [],
              },
              marks: {
                places: [
                  {
                    place: "horns",
                    mark: "mark",
                  },
                  {
                    place: "no-hat",
                    mark: "mark",
                  },
                ],
                wrong: [
                  {
                    place: "no-hat",
                    mark: "none",
                    text: "Horns, yes. And what does the question say about the hat? Mark that too.",
                  },
                  {
                    place: "horns",
                    mark: "none",
                    text: "What must the creature have? Mark that word in the question.",
                  },
                ],
                otherwise:
                  "Mark the words that tell what the creature must have — and must not have.",
              },
            },
            {
              stage: "key",
              role: "try",
              statement: [
                {
                  text: "Which creature has ",
                },
                {
                  word: "horns",
                  text: "horns",
                },
                {
                  text: " but ",
                },
                {
                  word: "no-hat",
                  text: "no hat",
                },
                {
                  text: "?",
                },
              ],
              instruction: "Tap every creature without horns.",
              lines: [
                "First sign: horns. Tap every creature that has no horns, and it goes. Tap it again to bring it back.",
              ],
              leading_question: "Point at each card and ask: horns?",
              praise: "Yes: C and D have no horns. Out they go.",
              view: {
                scene: "key",
                moves: [],
              },
              hint: {
                handle: "highlight",
                arguments: {
                  parts: ["A"],
                },
              },
              marks: {
                tap: "cross_out",
                places: [
                  {
                    place: "horns",
                    mark: "mark",
                  },
                  {
                    place: "no-hat",
                    mark: "mark",
                  },
                  {
                    place: "C",
                    mark: "cross_out",
                  },
                  {
                    place: "D",
                    mark: "cross_out",
                  },
                ],
                wrong: [
                  {
                    place: "A",
                    mark: "cross_out",
                    text: "A has horns. Tap only the ones without horns.",
                  },
                  {
                    place: "B",
                    mark: "cross_out",
                    text: "B has horns. Tap only the ones without horns.",
                  },
                  {
                    place: "E",
                    mark: "cross_out",
                    text: "E has horns. Tap only the ones without horns.",
                  },
                  {
                    place: "C",
                    mark: "none",
                    text: "One more has no horns. Point at each card and ask: horns?",
                  },
                  {
                    place: "D",
                    mark: "none",
                    text: "One more has no horns. Point at each card and ask: horns?",
                  },
                ],
                otherwise: "Look at the question again: horns, and no hat.",
              },
            },
            {
              stage: "key",
              role: "conclude",
              statement: [
                {
                  text: "Which creature has ",
                },
                {
                  word: "horns",
                  text: "horns",
                },
                {
                  text: " but ",
                },
                {
                  word: "no-hat",
                  text: "no hat",
                },
                {
                  text: "?",
                },
              ],
              instruction: "Tap every creature with a hat. The one that is left is the answer.",
              lines: ["Second sign: no hat. Tap every creature with a hat. Who is left?"],
              leading_question: "Point at each card that is left and ask: a hat?",
              praise: "Only B: horns, and no hat.",
              view: {
                scene: "key",
                moves: [],
              },
              hint: {
                handle: "highlight",
                arguments: {
                  parts: ["A"],
                },
              },
              marks: {
                tap: "cross_out",
                places: [
                  {
                    place: "horns",
                    mark: "mark",
                  },
                  {
                    place: "no-hat",
                    mark: "mark",
                  },
                  {
                    place: "C",
                    mark: "cross_out",
                  },
                  {
                    place: "D",
                    mark: "cross_out",
                  },
                  {
                    place: "A",
                    mark: "cross_out",
                  },
                  {
                    place: "E",
                    mark: "cross_out",
                  },
                ],
                lays: [
                  {
                    place: "B",
                    mark: "loop",
                  },
                ],
                wrong: [
                  {
                    place: "B",
                    mark: "cross_out",
                    text: "B has no hat. Tap only the ones with a hat.",
                  },
                  {
                    place: "A",
                    mark: "none",
                    trap: true,
                    text: "A has horns — and a hat as well. One sign is not enough.",
                  },
                  {
                    place: "E",
                    mark: "none",
                    trap: true,
                    text: "E has horns — and a hat as well. One sign is not enough.",
                  },
                ],
                otherwise: "Look at each card again: horns, and no hat.",
              },
            },
            {
              stage: "key",
              role: "record",
              statement: [
                {
                  text: "Which creature has ",
                },
                {
                  word: "horns",
                  text: "horns",
                },
                {
                  text: " but ",
                },
                {
                  word: "no-hat",
                  text: "no hat",
                },
                {
                  text: "?",
                },
              ],
              instruction: "Tap every cell of the table: once for ✓, twice for ✗.",
              lines: [
                "Now the same as a table, as in your notebook: ✓ if the card fits the sign, ✗ if not. Tap a cell once for ✓, again for ✗, and once more to empty it.",
              ],
              leading_question: "Row A: horns? Then: no hat?",
              praise:
                "Only B’s row has two ticks. A table keeps the second sign from slipping away.",
              view: {
                scene: "key",
                moves: [],
              },
              hint: {
                handle: "highlight",
                arguments: {
                  parts: ["cell:A:horns", "cell:A:no-hat"],
                },
              },
              marks: {
                tap: "tick",
                others: "ignored",
                places: [
                  {
                    place: "horns",
                    mark: "mark",
                  },
                  {
                    place: "no-hat",
                    mark: "mark",
                  },
                  {
                    place: "cell:A:horns",
                    mark: "tick",
                  },
                  {
                    place: "cell:A:no-hat",
                    mark: "cross",
                  },
                  {
                    place: "cell:B:horns",
                    mark: "tick",
                  },
                  {
                    place: "cell:B:no-hat",
                    mark: "tick",
                  },
                  {
                    place: "cell:C:horns",
                    mark: "cross",
                  },
                  {
                    place: "cell:C:no-hat",
                    mark: "cross",
                  },
                  {
                    place: "cell:D:horns",
                    mark: "cross",
                  },
                  {
                    place: "cell:D:no-hat",
                    mark: "tick",
                  },
                  {
                    place: "cell:E:horns",
                    mark: "tick",
                  },
                  {
                    place: "cell:E:no-hat",
                    mark: "cross",
                  },
                ],
                wrong: [
                  {
                    place: "cell:A:horns",
                    mark: "cross",
                    text: "Row A: does A have horns?",
                  },
                  {
                    place: "cell:A:no-hat",
                    mark: "tick",
                    text: "Row A: is A without a hat?",
                  },
                  {
                    place: "cell:B:horns",
                    mark: "cross",
                    text: "Row B: does B have horns?",
                  },
                  {
                    place: "cell:B:no-hat",
                    mark: "cross",
                    text: "Row B: is B without a hat?",
                  },
                  {
                    place: "cell:C:horns",
                    mark: "tick",
                    text: "Row C: does C have horns?",
                  },
                  {
                    place: "cell:C:no-hat",
                    mark: "tick",
                    text: "Row C: is C without a hat?",
                  },
                  {
                    place: "cell:D:horns",
                    mark: "tick",
                    text: "Row D: does D have horns?",
                  },
                  {
                    place: "cell:D:no-hat",
                    mark: "cross",
                    text: "Row D: is D without a hat?",
                  },
                  {
                    place: "cell:E:horns",
                    mark: "cross",
                    text: "Row E: does E have horns?",
                  },
                  {
                    place: "cell:E:no-hat",
                    mark: "tick",
                    text: "Row E: is E without a hat?",
                  },
                ],
                otherwise: "Some cells are still empty. A tick or a cross in every cell.",
              },
            },
            {
              stage: "fork",
              statement: [
                {
                  text: "How many creatures have spots and two eyes?",
                },
              ],
              instruction: "Tap every creature with spots and two eyes.",
              lines: [
                "How many creatures have spots and two eyes? Work it out your own way — the pen is yours — then tap each of them, and it gets a ring. Tap it again to take the ring off.",
              ],
              leading_question: "Which two signs does the question name? Check both on every card.",
              praise: "Yes — two of them: A and B. Each has both signs.",
              view: {
                scene: "fork",
                moves: [],
              },
              hint: {
                handle: "highlight",
                arguments: {
                  parts: ["A"],
                },
              },
              marks: {
                tap: "loop",
                places: [
                  {
                    place: "A",
                    mark: "loop",
                  },
                  {
                    place: "B",
                    mark: "loop",
                  },
                ],
                wrong: [
                  {
                    place: "C",
                    mark: "loop",
                    trap: true,
                    text: "C has spots — but does it have two eyes? One sign is not enough.",
                  },
                  {
                    place: "D",
                    mark: "loop",
                    text: "D has stripes, not spots.",
                  },
                  {
                    place: "E",
                    mark: "loop",
                    text: "E has stripes, not spots.",
                  },
                  {
                    place: "F",
                    mark: "loop",
                    text: "F has stripes, not spots.",
                  },
                  {
                    place: "A",
                    mark: "none",
                    text: "A creature with spots and two eyes has no ring yet. Check every card.",
                  },
                  {
                    place: "B",
                    mark: "none",
                    text: "A creature with spots and two eyes has no ring yet. Check every card.",
                  },
                ],
                otherwise: "Tap every creature with spots and two eyes.",
              },
            },
          ],
        },
      },
    },
    {
      task: "attributes-cards-stripes-no-horns",
    },
    {
      task: "attributes-cards-hat-two-eyes-no-spots",
    },
    {
      task: "attributes-cards-odd-three-legs",
    },
    {
      task: "attributes-cards-which-is-a-zog",
    },
    {
      interactive: {
        kind: "cards",
        scene_schema: 1,
        scenes: {
          recognize: {
            scene: {
              signs: [
                {
                  id: "class",
                  label: "class",
                  values: [
                    {
                      id: "counting",
                      label: "Counting in a picture",
                    },
                    {
                      id: "attributes",
                      label: "Find it by its signs",
                    },
                    {
                      id: "weights",
                      label: "Which is heavier",
                    },
                  ],
                },
              ],
              groups: [
                {
                  id: "tasks",
                  cards: [
                    {
                      id: "th0",
                      text: "How many apples are on the tree?",
                      signs: {
                        class: "counting",
                      },
                    },
                    {
                      id: "th1",
                      text: "Which basket holds three apples and no pears?",
                      signs: {
                        class: "attributes",
                      },
                    },
                    {
                      id: "th2",
                      text: "Which is heavier: the cat or the rabbit?",
                      signs: {
                        class: "weights",
                      },
                    },
                  ],
                },
              ],
              choose: {},
              goal: {
                signs: {
                  sign: "class",
                  is: "attributes",
                },
              },
            },
          },
          box: {
            scene: {
              signs: [
                {
                  id: "colour",
                  label: "colour",
                  values: [
                    {
                      id: "blue",
                      label: "blue",
                    },
                    {
                      id: "pink",
                      label: "pink",
                    },
                    {
                      id: "yellow",
                      label: "yellow",
                    },
                    {
                      id: "purple",
                      label: "purple",
                    },
                    {
                      id: "green",
                      label: "green",
                    },
                    {
                      id: "orange",
                      label: "orange",
                    },
                  ],
                },
                {
                  id: "pattern",
                  label: "pattern",
                  values: [
                    {
                      id: "plain",
                      label: "plain",
                    },
                    {
                      id: "stripes",
                      label: "stripes",
                    },
                    {
                      id: "spots",
                      label: "spots",
                    },
                  ],
                },
                {
                  id: "eyes",
                  label: "eyes",
                  values: [
                    {
                      id: "1",
                      label: "one eye",
                    },
                    {
                      id: "2",
                      label: "two eyes",
                    },
                    {
                      id: "3",
                      label: "three eyes",
                    },
                  ],
                },
                {
                  id: "horns",
                  label: "horns",
                  values: [
                    {
                      id: "no",
                      label: "no horns",
                    },
                    {
                      id: "yes",
                      label: "horns",
                    },
                  ],
                },
                {
                  id: "hat",
                  label: "hat",
                  values: [
                    {
                      id: "no",
                      label: "no hat",
                    },
                    {
                      id: "yes",
                      label: "a hat",
                    },
                  ],
                },
                {
                  id: "legs",
                  label: "legs",
                  values: [
                    {
                      id: "2",
                      label: "two legs",
                    },
                    {
                      id: "3",
                      label: "three legs",
                    },
                  ],
                },
              ],
              groups: [
                {
                  id: "bips",
                  label: "Bips",
                  cards: [
                    {
                      id: "b1",
                      signs: {
                        colour: "blue",
                        pattern: "stripes",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "b2",
                      signs: {
                        colour: "pink",
                        pattern: "stripes",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "b3",
                      signs: {
                        colour: "yellow",
                        pattern: "stripes",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                  ],
                },
                {
                  id: "not-bips",
                  label: "Not Bips",
                  cards: [
                    {
                      id: "n1",
                      signs: {
                        colour: "purple",
                        pattern: "stripes",
                        eyes: "3",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "n2",
                      signs: {
                        colour: "green",
                        pattern: "spots",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                  ],
                },
                {
                  id: "choices",
                  label: "Which one is a Bip?",
                  cards: [
                    {
                      id: "A",
                      signs: {
                        colour: "orange",
                        pattern: "stripes",
                        eyes: "3",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "B",
                      signs: {
                        colour: "blue",
                        pattern: "spots",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "C",
                      signs: {
                        colour: "green",
                        pattern: "stripes",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "D",
                      signs: {
                        colour: "pink",
                        pattern: "plain",
                        eyes: "2",
                        horns: "no",
                        hat: "no",
                        legs: "2",
                      },
                    },
                    {
                      id: "E",
                      signs: {
                        colour: "yellow",
                        pattern: "stripes",
                        eyes: "3",
                        horns: "no",
                        hat: "yes",
                        legs: "2",
                      },
                    },
                  ],
                },
              ],
              goal: {
                like: "bips",
              },
            },
          },
        },
        walkthrough: {
          steps: [
            {
              stage: "recognize",
              statement: [
                {
                  text: "Which task is like today’s?",
                },
              ],
              instruction: "Tap it. Don’t solve it — just find it.",
              lines: ["Which task is like today’s? No need to solve it — just tap it."],
              leading_question: "Look for a task that names several signs at once.",
              praise: "Yes! Several signs at once — three apples, and no pears.",
              view: {
                scene: "recognize",
                moves: [],
              },
              state: {
                state: {
                  chosen: ["th1"],
                },
                wrong: [
                  {
                    state: {
                      chosen: ["th0"],
                    },
                    text: "That one counts one kind of thing — it is Counting in a picture.",
                  },
                  {
                    state: {
                      chosen: ["th2"],
                    },
                    text: "That one compares weights — it is Which is heavier.",
                  },
                ],
                otherwise: "Look again: which one names several signs?",
              },
            },
            {
              stage: "box",
              statement: [
                {
                  text: "These are Bips. These are not Bips. Which one is a Bip?",
                },
              ],
              instruction: "Tap every one that is not a Bip. The one that is left is the Bip.",
              lines: [
                "Bips again! Now check every sign: tap the ones that are not Bips, and they go. Who is left?",
              ],
              leading_question: "What do all three Bips have? Check those signs on A, then on B…",
              praise: "Yes! C has stripes and two eyes — like every Bip.",
              view: {
                scene: "box",
                moves: [],
              },
              hint: {
                handle: "highlight",
                arguments: {
                  parts: ["bips"],
                },
              },
              marks: {
                tap: "cross_out",
                places: [
                  {
                    place: "A",
                    mark: "cross_out",
                  },
                  {
                    place: "B",
                    mark: "cross_out",
                  },
                  {
                    place: "D",
                    mark: "cross_out",
                  },
                  {
                    place: "E",
                    mark: "cross_out",
                  },
                ],
                lays: [
                  {
                    place: "C",
                    mark: "loop",
                  },
                ],
                wrong: [
                  {
                    place: "C",
                    mark: "cross_out",
                    text: "C has stripes and two eyes — like every Bip. Is it out?",
                  },
                  {
                    place: "b1",
                    mark: "cross_out",
                    text: "The Bips and the not-Bips up top are the clue. Tap only the cards below.",
                  },
                  {
                    place: "b2",
                    mark: "cross_out",
                    text: "The Bips and the not-Bips up top are the clue. Tap only the cards below.",
                  },
                  {
                    place: "b3",
                    mark: "cross_out",
                    text: "The Bips and the not-Bips up top are the clue. Tap only the cards below.",
                  },
                  {
                    place: "n1",
                    mark: "cross_out",
                    text: "The Bips and the not-Bips up top are the clue. Tap only the cards below.",
                  },
                  {
                    place: "n2",
                    mark: "cross_out",
                    text: "The Bips and the not-Bips up top are the clue. Tap only the cards below.",
                  },
                  {
                    place: "A",
                    mark: "none",
                    text: "One that is not a Bip is still there. What do all three Bips have? Check each sign on each card.",
                  },
                  {
                    place: "B",
                    mark: "none",
                    text: "One that is not a Bip is still there. What do all three Bips have? Check each sign on each card.",
                  },
                  {
                    place: "D",
                    mark: "none",
                    text: "One that is not a Bip is still there. What do all three Bips have? Check each sign on each card.",
                  },
                  {
                    place: "E",
                    mark: "none",
                    text: "One that is not a Bip is still there. What do all three Bips have? Check each sign on each card.",
                  },
                ],
                otherwise: "Tap every one that is not a Bip. Check each sign on each card.",
              },
            },
            {
              stage: "box",
              lines: ["Why is C a Bip? Tell your grown-up — or choose the reason."],
              view: {
                scene: "box",
                moves: [],
              },
              fork: {
                options: [
                  {
                    text: "It’s green, like a Bip",
                    feedback: "Bips come in every colour. What do all three have?",
                  },
                  {
                    text: "It has stripes and two eyes, like every Bip",
                    right: true,
                    feedback: "That’s it — stripes and two eyes, checked one at a time.",
                  },
                  {
                    text: "It has stripes, so it’s a Bip",
                    feedback: "The purple not-Bip has stripes too. What else do Bips have?",
                  },
                  {
                    text: "I told my grown-up",
                    right: true,
                    feedback: "That’s it — say the signs, one at a time.",
                  },
                ],
              },
            },
          ],
        },
      },
    },
  ],
};

export const SIGNS_TASK: open.Task = {
  id: "attributes-cards-odd-three-legs",
  statement: [
    {
      text: "Which creature is the odd one out?",
    },
  ],
  canvas: {
    kind: "handwriting_sheet",
  },
  widget: {
    kind: "cards",
    scene_schema: 1,
    scene: {
      signs: [
        {
          id: "colour",
          label: "colour",
          values: [
            {
              id: "blue",
              label: "blue",
            },
            {
              id: "pink",
              label: "pink",
            },
            {
              id: "yellow",
              label: "yellow",
            },
            {
              id: "purple",
              label: "purple",
            },
            {
              id: "green",
              label: "green",
            },
            {
              id: "orange",
              label: "orange",
            },
          ],
        },
        {
          id: "pattern",
          label: "pattern",
          values: [
            {
              id: "plain",
              label: "plain",
            },
            {
              id: "stripes",
              label: "stripes",
            },
            {
              id: "spots",
              label: "spots",
            },
          ],
        },
        {
          id: "eyes",
          label: "eyes",
          values: [
            {
              id: "1",
              label: "one eye",
            },
            {
              id: "2",
              label: "two eyes",
            },
            {
              id: "3",
              label: "three eyes",
            },
          ],
        },
        {
          id: "horns",
          label: "horns",
          values: [
            {
              id: "no",
              label: "no horns",
            },
            {
              id: "yes",
              label: "horns",
            },
          ],
        },
        {
          id: "hat",
          label: "hat",
          values: [
            {
              id: "no",
              label: "no hat",
            },
            {
              id: "yes",
              label: "a hat",
            },
          ],
        },
        {
          id: "legs",
          label: "legs",
          values: [
            {
              id: "2",
              label: "two legs",
            },
            {
              id: "3",
              label: "three legs",
            },
          ],
        },
      ],
      groups: [
        {
          id: "cards",
          cards: [
            {
              id: "A",
              signs: {
                colour: "green",
                pattern: "plain",
                eyes: "2",
                horns: "no",
                hat: "yes",
                legs: "2",
              },
            },
            {
              id: "B",
              signs: {
                colour: "blue",
                pattern: "spots",
                eyes: "2",
                horns: "no",
                hat: "no",
                legs: "2",
              },
            },
            {
              id: "C",
              signs: {
                colour: "pink",
                pattern: "spots",
                eyes: "2",
                horns: "no",
                hat: "no",
                legs: "2",
              },
            },
            {
              id: "D",
              signs: {
                colour: "yellow",
                pattern: "plain",
                eyes: "2",
                horns: "no",
                hat: "no",
                legs: "3",
              },
            },
            {
              id: "E",
              signs: {
                colour: "purple",
                pattern: "plain",
                eyes: "2",
                horns: "no",
                hat: "yes",
                legs: "2",
              },
            },
          ],
        },
      ],
      goal: {
        differs: ["pattern", "eyes", "horns", "hat", "legs"],
      },
    },
  },
  items: [
    {
      answer_slots: [
        {
          binding: "choice",
          options: ["A", "B", "C", "D", "E"],
        },
      ],
    },
  ],
};

export const SIGNS_CLASSES: open.Classes = {
  classes: {
    "find-by-signs": {
      title: "Tasks on signs",
      description:
        "Several signs name the thing to find — a colour, a pattern, a part it has or has not — and each thing is checked against every sign, one sign at a time.",
      signals: [
        "several signs at once",
        "a “no” among them",
        "which one? how many such?",
        "the odd one out · who belongs",
      ],
    },
  },
};

export const SIGNS_TECHNIQUES: open.Techniques = {
  techniques: {
    "mark-off": {
      title: "Tick them off",
      description:
        "Tick or cross out each thing once it is counted, added or done. It helps when the things are mixed, and when a long list is to be followed.",
      picture: {
        picture: "techniques/mark-off.png",
        alt: "A row of apples and pears; the pen has put a tick over each apple counted so far.",
        width: 350,
        height: 112,
      },
    },
    "point-say": {
      title: "Point and say",
      description:
        "Touch each thing in turn with a finger and say it aloud. It helps with every first try.",
      picture: {
        picture: "techniques/point-say.png",
        alt: "A row of toys; the pen puts a dot under each toy touched so far.",
        width: 350,
        height: 112,
      },
    },
    swap: {
      title: "Swap it",
      description:
        "Put in place of a thing what it is equal to, so that the balance stays true and gets easier.",
      picture: {
        picture: "techniques/swap.png",
        alt: "A pear drawn equal to a pair of apples.",
        width: 350,
        height: 112,
      },
    },
  },
};

export const SIGNS_MEMO: open.Memo = {
  parts: [
    {
      text: "Sit beside the child, and let the child hold the pen or the stylus. The child marks the sheet; you ask.",
    },
    {
      numbered_list: [
        "Ask what the task says, in the child's own words.",
        "Ask what the child will try first.",
        "Ask how the child knows it is right.",
      ],
    },
    {
      text: "Ask, rather than tell. A question that points at a place on the sheet — “What about this one?” — helps more than the answer.",
    },
    {
      text: "A mistake is a step, not a failure. Ask the child to check the choice against the task again, and let the tutor's hint come first.",
    },
    {
      text: "Praise the way the child took — “You checked each one in turn” —, not the child.",
    },
  ],
};
