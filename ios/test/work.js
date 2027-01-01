// Work in the storage of the app as it was built, and what became of it, said at the page's bottom.
// The first launch lays an unfinished task and a page from paper into the databases as an old build
// left them, without the app's own code, and opens the page anew: the app brings the databases up to
// its schema and copies the work into its files. A launch that finds the files and no trace of the
// first one in the page's storage waits for the app to bring the work back. The button asks for the
// erasure the way the app does, by the mark in the registry, and the next opening goes through with it.
{
  const PROFILE = "novatrail-profile-synthetic";
  const STORES = ["attempts", "history", "submissions", "pages", "photos", "paperTasks"];
  const list = async () => (await window.Capacitor.nativePromise("WorkFiles", "list", {})).files;
  const failed = ({ error }) => new Error(String(error), { cause: error });
  const open = (name, stores) =>
    new Promise((resolve, reject) => {
      const request = indexedDB.open(name);
      request.onupgradeneeded = () => {
        for (const store of stores) request.result.createObjectStore(store);
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => request.result.close();
        resolve(request.result);
      };
      request.onerror = () => reject(failed(request));
    });
  const done = (tx) =>
    new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(failed(tx));
    });
  const got = (request) =>
    new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(failed(request));
    });
  /** Marks the profile in the registry: to be kept, or to be erased. */
  const register = async (erase) => {
    const db = await open("novatrail-registry", ["registry", "databases"]);
    const tx = db.transaction("databases", "readwrite");
    tx.objectStore("databases").put({ kind: "profile", profileId: "synthetic", erase }, PROFILE);
    await done(tx);
    db.close();
  };
  const lay = async () => {
    const db = await open(PROFILE, STORES);
    const tx = db.transaction(STORES, "readwrite");
    const put = (store, key, value) => tx.objectStore(store).put(value, key);
    const bytes = Uint8Array.from({ length: 256 }, (_, i) => i).buffer;
    const frame = { ymin: 0, xmin: 0, ymax: 10, xmax: 10 };
    put("attempts", "a1", { attemptId: "a1", digest: "synthetic", changedAt: Date.now() });
    for (const n of [0, 1]) put("history", ["a1", n], { kind: "clear", t: n, ids: [n] });
    put("pages", "page", { pageId: "page", takenAt: 1, frames: [{ id: "f", frame, drawn: true }] });
    put("photos", "page", { bytes, type: "image/jpeg", width: 16, height: 16 });
    const crop = { bytes, type: "image/png" };
    const task = { attemptId: "p1", pageId: "page", taskId: "f", frame, drawn: true, crop, n: 0 };
    put("paperTasks", "p1", { ...task, history: [], sent: [], over: false });
    await done(tx);
    db.close();
    // Last: the app of this opening, still starting, opens no database the registry does not name.
    await register(false);
  };
  const until = async (test) => {
    while (!(await test())) await new Promise((resolve) => setTimeout(resolve, 500));
  };
  const there = async () => (await indexedDB.databases()).some(({ name }) => name === PROFILE);
  /**
   * The database once the app has made it. An opening of our own never makes it: that one would have
   * no stores, and the app would take it for its own and bring nothing back.
   */
  const made = async () => {
    for (;;) {
      await until(there);
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open(PROFILE);
        let absent = false;
        request.onupgradeneeded = () => {
          absent = true;
          request.transaction.abort();
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => (absent ? resolve(undefined) : reject(failed(request)));
      });
      if (db !== undefined) return db;
    }
  };
  const read = async () => {
    const db = await made();
    const stores = [...db.objectStoreNames];
    if (!STORES.every((store) => stores.includes(store))) {
      throw new Error(`version ${db.version} has only the stores [${stores}]`);
    }
    const tx = db.transaction(STORES);
    const [events, photo, tasks] = await Promise.all([
      got(tx.objectStore("history").count()),
      got(tx.objectStore("photos").get("page")),
      got(tx.objectStore("paperTasks").count()),
    ]);
    db.close();
    return `${events} events, a photo of ${photo?.bytes.byteLength} bytes, ${tasks} task`;
  };
  const step = async () => {
    const laid = localStorage.getItem("work");
    if (laid === "erase") {
      await until(async () => !(await there()) && (await list()).length === 0);
      return "erased";
    }
    if (laid === "laid") {
      await until(async () => (await list()).length === 4);
      return "copied";
    }
    if ((await list()).length === 0) {
      await lay();
      localStorage.setItem("work", "laid");
      location.reload();
      return "laid";
    }
    return `back, ${await read()}`;
  };
  addEventListener("DOMContentLoaded", () => {
    const box = document.createElement("div");
    const said = document.createElement("p");
    const erase = document.createElement("button");
    Object.assign(box.style, { position: "fixed", insetInline: "0", bottom: "40px", zIndex: "9", textAlign: "center" });
    erase.textContent = "erase the work";
    erase.addEventListener("click", async () => {
      await register(true);
      localStorage.setItem("work", "erase");
      location.reload();
    });
    box.append(said, erase);
    document.body.append(box);
    step().then(
      (what) => {
        said.textContent = `work: ${what}`;
      },
      (error) => {
        said.textContent = `work failed: ${error}`;
      },
    );
  });
}
