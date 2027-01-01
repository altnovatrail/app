// The first load of a widget on a slow device. Canvas counts a widget's time from the moment it places
// its frame, and takes the frame out once the time is over: what the browser had begun for it — a process
// of its own, the connection to the widgets' domain — may go with it, and the next try begins from
// nothing. So once a widget has been silent, its page is opened out of sight too, in a frame that
// stays, and the widget is loaded anew till that one has come and the widget had its time after it.

/** How long the tries go on, from the first silence or the learner's own "Try again", ms. */
const PATIENCE = 60_000;
/** How long before a silence the page out of sight must have come for the widget to have had its time. */
const HAD = 5_000;

/** The widget of one step's segment that has been silent. */
export interface Slow {
  /** Whether a widget silent now is to be loaded once more, rather than told of as failed. */
  readonly again: () => boolean;
  /** The learner asks for it: the tries begin anew. */
  readonly asked: () => void;
  readonly end: () => void;
}

/** Opens the page of the widget that has been silent out of sight. */
export function slowWidget(src: string): Slow {
  let began = Date.now();
  let came: number | undefined;
  const frame = document.createElement("iframe");
  // As canvas has its own.
  frame.setAttribute("sandbox", "allow-scripts");
  frame.hidden = true;
  frame.src = src;
  frame.addEventListener("load", () => {
    came ??= Date.now();
  });
  document.body.append(frame);
  return {
    again: () => {
      const now = Date.now();
      return now - began < PATIENCE && (came === undefined || now - came < HAD);
    },
    asked: () => {
      began = Date.now();
    },
    end: () => frame.remove(),
  };
}
