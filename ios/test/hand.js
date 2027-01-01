// What a page hands to the system and takes from it, in the page of the app as it was built, by the
// calls app makes: a photo picked and its copy erased, a file given to the window "Share", the app's
// page of Settings, a link out and one of app's own, the voices, the languages whose speech the device
// recognizes itself, and a listening to one. Each has a button at the page's bottom, and what came of the last
// stands under them, with the count of the presses: a test makes again only one that is not in it.
// No simulator has a camera.
addEventListener("DOMContentLoaded", () => {
  const box = document.createElement("div");
  const said = document.createElement("p");
  const heard = document.createElement("p");
  let presses = 0;
  heard.textContent = "heard 0";
  Object.assign(box.style, {
    position: "fixed",
    insetInline: "0",
    bottom: "40px",
    zIndex: "9",
    background: "white",
    textAlign: "center",
    // A long press on a photo may bring a menu, never a selection, which would take the next press.
    webkitUserSelect: "none",
  });
  const say = (words) => {
    said.textContent = `hand: ${words}`;
  };
  say("ready");
  const press = (name, act) => {
    const button = document.createElement("button");
    button.textContent = name;
    button.addEventListener("click", () => {
      presses += 1;
      heard.textContent = `heard ${presses}`;
      act();
    });
    box.append(button);
  };

  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = "image/jpeg,image/png,image/heic,image/webp,image/*";
  picker.hidden = true;
  picker.addEventListener("change", async () => {
    const file = picker.files[0];
    const { width, height } = await createImageBitmap(file);
    // By its bytes, as app keeps and shows one.
    const photo = new Blob([await file.arrayBuffer()], { type: "image/jpeg" });
    // The photo as app shows one, and the same with the menu of the system let back.
    for (const alt of ["as in app", "with its menu"]) {
      const image = document.createElement("img");
      image.src = URL.createObjectURL(photo);
      image.alt = alt;
      Object.assign(image.style, { width: "120px", height: "120px", margin: "8px" });
      if (alt === "with its menu") image.style.webkitTouchCallout = "default";
      box.prepend(image);
      await image.decode();
    }
    say(`a photo, ${width > 1000 && height > 1000 ? "whole" : `${width} × ${height}`}`);
  });
  press("pick a photo", () => picker.click());

  press("share a file", () => {
    const file = new File(["PK"], "novatrail-test.zip", { type: "application/zip" });
    navigator.share({ files: [file] }).then(
      () => say("shared"),
      (error) => say(`share ended by ${error.name}`),
    );
  });
  press("empty the folder", async () => {
    await window.Capacitor.nativePromise("TemporaryFiles", "empty", {});
    say("emptied");
  });
  press("open settings", () => window.Capacitor.nativePromise("SystemSettings", "open", {}));

  const link = (name, href, target) =>
    press(name, () => {
      const a = document.createElement("a");
      a.href = href;
      a.target = target;
      a.click();
      say(`pressed ${name}`);
    });
  link("link out", "https://example.org/", "");
  link("link out in a new window", "https://example.org/", "_blank");
  // A page of app that needs no sign-in. The address the shell opens ends without a slash, so the
  // origin and the route are said apart.
  link("link inside", "#/legal", "");
  addEventListener("hashchange", () =>
    say(`at ${location.protocol}//${location.host}, ${location.hash}`),
  );
  press("list the voices", async () => {
    // The list comes some time after the page.
    while (speechSynthesis.getVoices().length === 0) await new Promise((r) => setTimeout(r, 200));
    const voices = speechSynthesis.getVoices();
    const count = (language) => voices.filter((voice) => voice.lang.startsWith(language)).length;
    const away = voices.filter((voice) => !voice.localService).length;
    say(`voices of en ${count("en") > 0}, of ru ${count("ru") > 0}, not on the device ${away}`);
  });
  press("ask what it recognizes", async () => {
    const answers = [];
    // No device recognizes Latin.
    for (const language of ["en", "ru", "la"]) {
      const { available } = await window.Capacitor.nativePromise("Dictation", "available", { language });
      answers.push(`${language} ${available}`);
    }
    say(`recognizes ${answers.join(", ")}`);
  });
  press("listen", () => {
    say("listening");
    window.Capacitor.nativeCallback("Dictation", "listen", { language: "en" }, (answer) =>
      say(answer.event === "end" ? `listened: ${answer.why ?? "no reason"}` : answer.event),
    );
  });
  box.append(said, heard, picker);
  document.body.append(box);
});
