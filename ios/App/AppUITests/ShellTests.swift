import AVFoundation
import UIKit
import XCTest

// The app on a simulator, each test on a copy of it that ios/test.sh lays out: with no client of
// Google's, with a synthetic one, with stand-ins for Google and the sign-in service, with a service
// gone ahead of the build, without /deployment.json, with work laid in its storage, with buttons for
// what is handed to the system, with the page that tries the bridge, and with the screens of
// src/test/scenes.tsx. The waits are in minutes: a machine of GitHub's with a simulator running may
// take that long for what is instant elsewhere.
final class ShellTests: XCTestCase {
    private let patience: TimeInterval = 300
    /// Where the app keeps the copies of the work, in its Library.
    private let work = "Application Support/Work"

    override func setUp() {
        continueAfterFailure = false
    }

    /// Whether an app is being opened now, and whether XCTest has given its launch up.
    private var opening = false
    private var givenUp = false

    /// Opens an app and comes back once the system shows it. XCTest gives a launch up after minutes of its
    /// own while a loaded machine is still at it, and the app opens a moment later: that is no failure,
    /// and the app is waited for with no limit but the machine's for the whole run. A launch that failed
    /// in another way is told of at once, and so is an app that closes as it opens.
    private func launch(_ app: XCUIApplication) {
        let goesOn = continueAfterFailure
        continueAfterFailure = true
        opening = true
        givenUp = false
        app.launch()
        opening = false
        continueAfterFailure = goesOn
        guard givenUp else { return }
        var ran = false
        while app.state != .runningForeground {
            if app.state != .notRunning { ran = true } else if ran { return XCTFail("the app closed as it opened") }
            RunLoop.current.run(until: Date().addingTimeInterval(0.5))
        }
        print("the app is open")
    }

    /// Opens the app and waits for an element of its page, with a picture of what came.
    private func open(_ name: String, until element: (XCUIElement) -> XCUIElement) -> XCUIApplication {
        let app = XCUIApplication()
        launch(app)
        let came = waitUntil(patience) { element(app.webViews.firstMatch).exists }
        keep(name, app)
        XCTAssertTrue(came, "\(name): what the page shows never came")
        return app
    }

    /// The screen and the tree of its elements, in the folder SHOTS names on the machine.
    private func keep(_ name: String, _ app: XCUIApplication) {
        guard let folder = ProcessInfo.processInfo.environment["SHOTS"] else { return }
        let file = URL(fileURLWithPath: folder).appendingPathComponent(name)
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: file.appendingPathExtension("png"))
        try? app.debugDescription.write(to: file.appendingPathExtension("txt"), atomically: true, encoding: .utf8)
    }

    /// Presses "Sign in with Google" and waits for what comes of it. A press on a page that has only
    /// just come may be lost on an overloaded machine: one the page took changes the button's words at
    /// once, so a button that still says the same half a minute later was not pressed, and is once more.
    private func signIn(_ app: XCUIApplication, until came: XCUIElement) -> Bool {
        let button = app.webViews.buttons["Sign in with Google"]
        button.tap()
        if waitUntil(30, { came.exists }) { return true }
        if button.exists {
            print("the press was lost: once more")
            button.tap()
        }
        return waitUntil(patience) { came.exists }
    }

    /// The sign-in stands behind the deployment configuration: it comes only once that is read. With
    /// no client of Google's the app says so, and opens no window.
    func testNoClient() {
        let app = open("opens") { $0.buttons["Sign in with Google"] }
        let said = signIn(app, until: app.webViews.staticTexts["This app isn't set up"])
        keep("no-client", app)
        XCTAssertTrue(said, "the sign-in with no client said nothing")
    }

    /// The button asks for the system's window; closed at the system's own question, before anything
    /// goes to Google, it leaves the sign-in as it was, with nothing said.
    func testAsks() {
        let app = open("asks") { $0.buttons["Sign in with Google"] }
        let button = app.webViews.buttons["Sign in with Google"]
        let question = XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch
        let asked = signIn(app, until: question)
        keep("asks-question", app)
        XCTAssertTrue(asked, "the system never asked about the sign-in")
        XCTAssertTrue(question.label.contains("google.com"), "the system asks: \(question.label)")
        XCTAssertTrue(question.label.contains("NovaTrail"), "the system asks: \(question.label)")
        question.buttons["Cancel"].tap()
        let back = waitUntil(patience) { button.exists }
        keep("asks-closed", app)
        XCTAssertTrue(back, "the button never came back")
        XCTAssertFalse(app.webViews.alerts.firstMatch.exists, "a closed window is said as a failure")
        XCTAssertFalse(app.webViews.staticTexts["The sign-in didn't go through. Try again"].exists)
    }

    /// Google's tokens sign in, and a new launch finds the person signed in: past the sign-in
    /// stands the wait for api, which is not there.
    func testSignsIn() {
        let app = open("signs-in") { $0.buttons["Sign in with Google"] }
        let past = app.webViews.staticTexts["No connection"]
        let signed = signIn(app, until: past)
        keep("signs-in-past", app)
        XCTAssertTrue(signed, "the sign-in went nowhere")
        app.terminate()
        launch(app)
        let still = waitUntil(patience) { past.exists }
        keep("signs-in-again", app)
        XCTAssertTrue(still, "the new launch did not keep the sign-in")
    }

    /// A service that no longer knows what this build asks: the app asks to be updated, over the
    /// screen, and its button leads out of the app. No simulator has TestFlight, so what opens is the
    /// second address, TestFlight's page in the App Store. Back in the app the window still stands, and
    /// "Not now" closes it.
    func testOld() {
        // The launch after testSignsIn finds the person signed in, and one with nothing kept does not.
        let either = NSPredicate(format: "label IN %@", ["Open TestFlight", "Sign in with Google"])
        let app = open("old") { $0.buttons.matching(either).firstMatch }
        let button = app.webViews.buttons["Open TestFlight"].firstMatch
        let asked = button.exists || signIn(app, until: button)
        keep("old-update", app)
        XCTAssertTrue(asked, "the app never asked to be updated")
        XCTAssertFalse(app.webViews.buttons["Reload"].exists, "a reload opens the same build")
        button.tap()
        let left = expectation(for: NSPredicate { _, _ in app.state != .runningForeground }, evaluatedWith: nil)
        let went = XCTWaiter.wait(for: [left], timeout: patience) == .completed
        keep("old-opened", app)
        XCTAssertTrue(went, "the button opened nothing")
        app.activate()
        let later = app.webViews.buttons["Not now"]
        XCTAssertTrue(waitUntil(patience) { later.exists }, "the window did not wait")
        later.tap()
        let closed = waitUntil(patience) { !later.exists }
        keep("old-put-off", app)
        XCTAssertTrue(closed, "the window did not close")
    }

    /// Presses a button of ios/test/hand.js and waits for what it brings. A press may be lost, and one the
    /// page has counted was not: only one it has not is made again, however long the rest takes.
    private func press(_ name: String, _ app: XCUIApplication, until came: () -> Bool) -> Bool {
        let button = app.webViews.buttons[name]
        let counts = app.webViews.staticTexts
        let last = counts.matching(NSPredicate(format: "label BEGINSWITH %@", "heard ")).firstMatch.label
        let heard = counts.matching(NSPredicate(format: "label BEGINSWITH %@ AND label != %@", "heard ", last)).firstMatch
        for _ in 0 ..< 4 {
            if button.isHittable { button.tap() }
            if waitUntil(30, { came() || heard.exists }) { return waitUntil(patience, came) }
        }
        return false
    }

    /// Presses a button that opens another app, and waits for that app by what it shows: on an iPad XCTest
    /// may go on saying that the app under test is in front. It is closed first, so that it runs by the
    /// press alone.
    private func opens(_ other: XCUIApplication, showing words: [String], by name: String, _ app: XCUIApplication) -> Bool {
        if other.state != .notRunning { other.terminate() }
        let content = other.descendants(matching: .any).matching(NSPredicate(format: "label IN %@", words)).firstMatch
        let came = press(name, app) { other.state != .notRunning } && waitUntil(patience) { content.exists }
        print("\(name): \(came ? "came" : "never came"), its state \(other.state.rawValue), app's own \(app.state.rawValue)")
        return came
    }

    private func said(_ words: String, _ app: XCUIApplication) -> XCUIElement {
        app.webViews.staticTexts["hand: \(words)"]
    }

    /// The files in the temporary folder of any app of this simulator, by their names.
    private func temporary(_ name: String) -> [String] {
        let containers = URL(fileURLWithPath: NSHomeDirectory()).deletingLastPathComponent()
        let files = FileManager.default
        let homes = (try? files.contentsOfDirectory(at: containers, includingPropertiesForKeys: nil)) ?? []
        return homes.flatMap { home -> [String] in
            let left = files.enumerator(atPath: home.appendingPathComponent("tmp").path)
            return left?.compactMap { $0 as? String }.filter { $0.contains(name) } ?? []
        }
    }

    /// A photo comes from the library whole, and the system asks for no access to it. A long press on
    /// it in the page brings no menu, so none that would save it to Photos. Whether that is the page's own
    /// doing the log says, by the same press on a photo whose menu is let back: a simulator has shown none
    /// there either. The copy WebKit made of the photo goes by the call the page makes once it has read it.
    func testPhoto() {
        let app = open("photo") { $0.staticTexts["hand: ready"] }
        let library = app.buttons["Photo Library"]
        XCTAssertTrue(press("pick a photo", app) { library.exists }, "no choice of where the photo is from")
        keep("photo-choice", app)
        library.tap()
        let first = app.images.matching(NSPredicate(format: "label BEGINSWITH %@", "Photo, ")).firstMatch
        let photo = said("a photo, whole", app)
        XCTAssertTrue(waitUntil(patience) { first.exists }, "the library never came")
        keep("photo-library", app)
        XCTAssertFalse(XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch.exists, "the system asked")
        // The picker takes no tap while it still slides in, and a photo tapped comes at once or opens a
        // window over the library, whose tick gives it to the page: iOS 26 the photo large, iOS 27 the
        // list of the photos picked, where a second tap on it would take it out.
        let tick = app.buttons["Done"].firstMatch
        for _ in 0 ..< 5 where !photo.exists {
            if !tick.exists {
                pick(first, app)
                _ = waitUntil(20) { photo.exists || tick.exists }
            }
            if tick.exists {
                keep("photo-looked-at", app)
                tick.tap()
                _ = waitUntil(30) { photo.exists }
            }
        }
        let whole = waitUntil(30) { photo.exists }
        keep("photo-came", app)
        XCTAssertTrue(whole, "no photo came, or not whole")
        XCTAssertFalse(temporary("WKFileUploadPanel").isEmpty, "the copy of the photo is elsewhere")
        let emptied = said("emptied", app)
        XCTAssertTrue(press("empty the folder", app) { emptied.exists }, "the folder was not emptied")
        XCTAssertEqual(temporary("WKFileUploadPanel"), [])

        let menu = app.descendants(matching: .any).matching(
            NSPredicate(format: "label CONTAINS %@ OR label == %@ OR label BEGINSWITH %@", "Photos", "Copy", "Share")
        ).firstMatch
        XCTAssertFalse(menu.exists, "the page has the words of a menu itself: \(menu.debugDescription)")
        app.webViews.images["as in app"].press(forDuration: 3)
        let offered = waitUntil(15) { menu.exists }
        keep("photo-held", app)
        XCTAssertFalse(offered, "a photo of the page has a menu")
        app.webViews.images["with its menu"].press(forDuration: 3)
        let shown = waitUntil(30) { menu.exists }
        keep("photo-menu", app)
        print("a photo with its menu let back: \(shown ? "a menu, with \(menu.label)" : "no menu")")
    }

    /// A file goes to the system's window, which can save it to Files and offers no Photos for it;
    /// closed, the window leaves the page as it was and nothing in the temporary folder. What an app
    /// stopped with the window open leaves there goes at the next launch.
    func testShares() {
        let app = open("share") { $0.staticTexts["hand: ready"] }
        let files = app.staticTexts["Save to Files"].firstMatch
        let came = press("share a file", app) { files.exists }
        keep("share-window", app)
        XCTAssertTrue(came, "the window never came with Save to Files")
        XCTAssertFalse(app.staticTexts["Save Image"].exists, "the file is offered to Photos")
        XCTAssertFalse(temporary("novatrail-test.zip").isEmpty, "the file for the window is elsewhere")
        let closed = said("share ended by AbortError", app)
        for _ in 0 ..< 3 where !closed.exists {
            app.otherElements["PopoverDismissRegion"].firstMatch
                .coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.1)).tap()
            _ = waitUntil(30) { closed.exists }
        }
        keep("share-closed", app)
        XCTAssertTrue(closed.exists, "the window did not close")
        XCTAssertEqual(temporary("novatrail-test.zip"), [])

        XCTAssertTrue(press("share a file", app) { files.exists }, "the window never came again")
        app.terminate()
        XCTAssertFalse(temporary("novatrail-test.zip").isEmpty, "nothing was left to erase")
        launch(app)
        XCTAssertTrue(waitUntil(patience) { said("ready", app).exists })
        XCTAssertEqual(temporary("novatrail-test.zip"), [])
    }

    /// The app's page of Settings and a link out open outside the app, and the page stays as it was; a
    /// link of app's own stays inside.
    func testLeaves() {
        let app = open("leaves") { $0.staticTexts["hand: ready"] }
        let safari = "com.apple.mobilesafari"
        // Settings open on their list or on the app's own page, Safari with its field of the address.
        for (name, id, words) in [
            ("open settings", "com.apple.Preferences", ["General", "Microphone"]),
            ("link out", safari, ["Address"]), ("link out in a new window", safari, ["Address"]),
        ] {
            let other = XCUIApplication(bundleIdentifier: id)
            let left = opens(other, showing: words, by: name, app)
            keep("leaves-\(name.replacingOccurrences(of: " ", with: "-"))", other)
            XCTAssertTrue(left, "\(name) opened nothing")
            app.activate()
            let words = name == "open settings" ? "ready" : "pressed \(name)"
            XCTAssertTrue(waitUntil(patience) { said(words, app).exists }, "\(name) took the page away")
            // So that the next link brings Safari anew.
            other.terminate()
        }
        let inside = said("at capacitor://localhost, #/legal", app)
        let stayed = press("link inside", app) { inside.exists }
        keep("leaves-inside", app)
        XCTAssertTrue(stayed, "app's own link led elsewhere")
        XCTAssertEqual(XCUIApplication(bundleIdentifier: safari).state, .notRunning, "app's own link opened Safari too")
    }

    /// The voices come, of both languages of the app and all on the device. A language the device does
    /// not recognize is said so, and a listening there ends with the microphone not asked for. Where
    /// it does recognize one, the system downloads what it needs or asks for the microphone in the
    /// app's words, and a refusal reaches the page. No simulator is spoken to.
    func testListens() {
        let app = open("listens") { $0.staticTexts["hand: ready"] }
        let voices = said("voices of en true, of ru true, not on the device 0", app)
        let listed = press("list the voices", app) { voices.exists }
        keep("listens-voices", app)
        XCTAssertTrue(listed, "the voices are not those of both languages, all on the device")

        let saying = { (words: String) in
            app.webViews.staticTexts.matching(NSPredicate(format: "label BEGINSWITH %@", "hand: \(words)")).firstMatch
        }
        let recognizes = saying("recognizes ")
        XCTAssertTrue(press("ask what it recognizes", app) { recognizes.exists }, "the device never said")
        keep("listens-languages", app)
        let languages = recognizes.label
        print(languages)
        XCTAssertTrue(languages.hasSuffix("la false"), languages)

        let question = XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch
        let ended = saying("listened: ")
        XCTAssertTrue(press("listen", app) { ended.exists || question.exists }, "the listening went nowhere")
        keep("listens-asked", app)
        guard languages.contains("en true") else {
            XCTAssertFalse(question.exists, "the microphone is asked for where nothing is recognized")
            XCTAssertEqual(ended.label, "hand: listened: no reason")
            return
        }
        if question.exists {
            let reason = question.staticTexts
                .matching(NSPredicate(format: "label CONTAINS %@", "the sound never leaves it")).firstMatch
            XCTAssertTrue(reason.exists, "the system asks in other words: \(question.debugDescription)")
            question.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "Don")).firstMatch.tap()
            XCTAssertTrue(waitUntil(patience) { ended.exists }, "the refusal never reached the page")
            keep("listens-refused", app)
            XCTAssertEqual(ended.label, "hand: listened: refused")
            // An app that has asked for nothing has no page in Settings, and the list of them opens. With
            // a microphone refused it has one: said here, and no failure, for no text of Apple's promises
            // where Settings open.
            let settings = XCUIApplication(bundleIdentifier: "com.apple.Preferences")
            XCTAssertTrue(opens(settings, showing: ["General", "Microphone"], by: "open settings", app), "no Settings")
            let microphone = settings.switches.matching(NSPredicate(format: "label CONTAINS %@", "Microphone")).firstMatch
            let own = waitUntil(15) { microphone.exists }
            keep("listens-settings", settings)
            print("Settings after a refusal: \(own ? "the app's own page, with its microphone" : "another page")")
        } else {
            let ends = ["preparing", "unprepared", "refused"].map { "hand: listened: \($0)" }
            XCTAssertTrue(ends.contains(ended.label), ended.label)
        }
    }

    func testNotSetUp() {
        let app = open("not-set-up") { $0.staticTexts["This app isn't set up"] }
        let line = app.webViews.staticTexts
            .containing(NSPredicate(format: "label CONTAINS %@", "/deployment.json is not in the app"))
        XCTAssertTrue(line.firstMatch.exists, "the line for whoever deployed the copy is not there")
    }

    /// The work the server does not have outlives the system's erasure of the page's storage: the app
    /// copies it into its own files, a launch with no storage left brings it back, and an erasure in the
    /// app takes both. None of it goes into a backup. ios/test/work.js lays the work and says what is there.
    func testKeepsWork() throws {
        let app = open("work-copied") { $0.staticTexts["work: copied"] }
        let containers = URL(fileURLWithPath: NSHomeDirectory()).deletingLastPathComponent()
        let libraries = try FileManager.default.contentsOfDirectory(at: containers, includingPropertiesForKeys: nil)
            .map { $0.appendingPathComponent("Library", isDirectory: true) }
        let library = try XCTUnwrap(
            libraries.first { FileManager.default.fileExists(atPath: $0.appendingPathComponent(work).path) },
            "no app here has the folder of the copies"
        )
        for folder in [work, "WebKit"] {
            let values = try library.appendingPathComponent(folder).resourceValues(forKeys: [.isExcludedFromBackupKey])
            XCTAssertEqual(values.isExcludedFromBackup, true, "\(folder) goes into a backup")
        }
        app.terminate()
        // The page's processes go a moment after the app.
        sleep(10)
        try FileManager.default.removeItem(at: library.appendingPathComponent("WebKit"))
        launch(app)
        let back = app.webViews.staticTexts["work: back, 2 events, a photo of 256 bytes, 1 task"]
        let came = waitUntil(patience) { back.exists }
        keep("work-back", app)
        XCTAssertTrue(came, "the work did not come back")
        app.webViews.buttons["erase the work"].tap()
        let gone = waitUntil(patience) { app.webViews.staticTexts["work: erased"].exists }
        keep("work-erased", app)
        XCTAssertTrue(gone, "the erasure left the work in the databases or in the files")
        let folder = library.appendingPathComponent(work)
        XCTAssertEqual(try FileManager.default.contentsOfDirectory(atPath: folder.path), [])
    }

    /// The bridge to the system answers app's page and no frame, not even one of app's own address,
    /// and makes no request to the network for the page either.
    func testBridge() {
        let app = open("bridge") { $0.staticTexts["tried: own, sandboxed"] }
        XCTAssertTrue(
            waitUntil(patience) { app.webViews.staticTexts["answered: page, page again; files of a frame: 0"].exists },
            "the bridge answered otherwise than the page alone"
        )
    }

    /// The button of ios/test/scenes.html, whose name says the scene and the window as app counts it.
    private func scene(_ page: XCUIElement) -> XCUIElement {
        page.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "scene: ")).firstMatch
    }

    /// The number, or numbers, the scene's button says after a word, as "kept 24 0 20 0".
    private func told(_ word: String, _ app: XCUIApplication) -> [Double] {
        let parts = scene(app.webViews.firstMatch).label.components(separatedBy: "; ")
        let part = parts.first { $0.hasPrefix("\(word) ") } ?? ""
        return part.split(whereSeparator: { !"0123456789.-".contains($0) }).compactMap { Double($0) }
    }

    /// Whether something is being waited for now, and whether the system had no time to answer.
    private var waiting = false
    private var late = false

    /// Waits for what is asked of the screen, and every wait here is this one. XCTest gives a question up
    /// after half a minute of its own, while an app that opens on a loaded machine has no time to answer:
    /// that is no failure and no answer, and the question is put again. The pause runs the main loop: a
    /// sleep would hold it, and with it the news that another app has opened, which XCTest takes there.
    private func waitUntil(_ limit: TimeInterval, _ came: () -> Bool) -> Bool {
        let goesOn = continueAfterFailure
        continueAfterFailure = true
        waiting = true
        defer {
            waiting = false
            continueAfterFailure = goesOn
        }
        let until = Date().addingTimeInterval(limit)
        while true {
            late = false
            let seen = came()
            if seen, !late { return true }
            if Date() > until { return false }
            RunLoop.current.run(until: Date().addingTimeInterval(0.5))
        }
    }

    private func at(_ x: CGFloat, _ y: CGFloat, _ app: XCUIApplication) -> XCUICoordinate {
        app.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y))
    }

    /// Taps a photo of the library where it stands now. A library that is closing takes its photos away
    /// between the question and the tap, and a tap on a photo that is gone ends the whole test, by an
    /// exception of XCTest's that nothing here can catch: the app's own coordinates are always there.
    private func pick(_ photo: XCUIElement, _ app: XCUIApplication) {
        guard let frame = try? photo.snapshot().frame, !frame.isEmpty, !frame.isInfinite else { return }
        at(0, 0, app).withOffset(CGVector(dx: frame.midX, dy: frame.midY)).tap()
    }

    /// Goes on to a scene. A press may be lost, and one that is only late is not made again too soon.
    private func show(_ name: String, _ app: XCUIApplication) {
        let button = scene(app.webViews.firstMatch)
        for _ in 0 ..< 5 where !button.label.hasPrefix("scene: \(name);") {
            button.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
            _ = waitUntil(patience / 5) { button.label.hasPrefix("scene: \(name);") }
        }
        XCTAssertTrue(button.label.hasPrefix("scene: \(name);"), "\(name) never came: \(button.label)")
        sleep(3)
    }

    /// Turns the device and waits until the page has the new window.
    private func turn(_ to: UIDeviceOrientation, _ app: XCUIApplication) {
        XCUIDevice.shared.orientation = to
        let wide = to.isLandscape
        let turned = waitUntil(patience) {
            let window = told("window", app)
            return window.count == 2 && (window[0] > window[1]) == wide
        }
        XCTAssertTrue(turned, "the page did not turn: \(scene(app.webViews.firstMatch).label)")
        sleep(3)
        XCTAssertEqual(told("edge", app).first, told("window", app).first, "the right edge is not the window's")
    }

    /// A picture under this name, with what app counts of the window beside it in the log.
    private func picture(_ name: String, _ app: XCUIApplication) {
        print("\(name): \(scene(app.webViews.firstMatch).label); screen \(app.frame.size)")
        keep(name, app)
    }

    /// Takes the keyboard up by a field and holds the field above its keys.
    private func keyboard(by field: XCUIElement, as name: String, _ app: XCUIApplication) {
        XCTAssertTrue(waitUntil(patience) { field.exists }, "\(name): no field")
        let keys = app.keyboards.firstMatch
        for _ in 0 ..< 3 where !keys.exists {
            field.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
            _ = waitUntil(patience / 5) { keys.exists }
        }
        let covered = waitUntil(patience / 5) { (told("keys", app).first ?? 0) > 0 }
        sleep(2)
        XCTAssertTrue(covered, "\(name): app counts no keyboard")
        overKeys(field, as: name, app)
    }

    /// A picture with the keyboard up: the field stands above it, and the page where it stood.
    private func overKeys(_ field: XCUIElement, as name: String, _ app: XCUIApplication) {
        let keys = app.keyboards.firstMatch
        picture(name, app)
        print("\(name): the keyboard \(keys.exists ? "\(keys.frame)" : "is not there"), the field \(field.frame)")
        XCTAssertTrue(keys.exists, "\(name): the keyboard never came")
        // The bar over the keys of an iPhone is no part of the keyboard's frame, but nothing is seen
        // under it either.
        let seen = told("seen", app).first.map { CGFloat($0) } ?? 0
        XCTAssertLessThanOrEqual(field.frame.maxY, min(keys.frame.minY, seen), "\(name): the field is under the keys")
        XCTAssertEqual(told("page", app).first, 0, "\(name): the system moved the page")
    }

    /// The screens in the window of this device, up and on its side: pictures for a person to look at,
    /// with what the system keeps at each edge as app counts it. A stroke is on the sheet before the
    /// device turns, and the keyboard is up in the fields of the code and of the tutor.
    func testScreens() {
        // One screen that fails leaves the pictures of the others.
        continueAfterFailure = true
        XCUIDevice.shared.orientation = .portrait
        let app = open("screens-none") { self.scene($0) }
        for name in ["code", "home", "sheet", "lesson"] {
            show(name, app)
            if name == "sheet" {
                at(0.25, 0.6, app).press(forDuration: 0.1, thenDragTo: at(0.5, 0.7, app))
                sleep(2)
            }
            picture("\(name)-up", app)
            XCTAssertGreaterThan(told("kept", app).first ?? 0, 0, "the system keeps nothing over the page")
            turn(.landscapeLeft, app)
            picture("\(name)-side", app)
            if name == "sheet" { app.webViews.buttons["Ask"].firstMatch.tap() }
            let written = ["code": app.webViews.textFields, "sheet": app.webViews.textViews][name]?.firstMatch
            if let written { keyboard(by: written, as: "\(name)-side-keys", app) }
            turn(.portrait, app)
            if let written { overKeys(written, as: "\(name)-up-keys", app) }
        }
    }

    /// The app in a window of an iPad with windows on, as Settings turn them on: pictures alone, of the
    /// system's own buttons and app's beside them. Settings and the edges of a window change with
    /// iOS, so what is not found there is said and is no failure.
    func testWindow() {
        XCUIDevice.shared.orientation = .landscapeLeft
        turnWindowsOn()

        let app = open("window-opens") { self.scene($0) }
        show("code", app)
        let whole = app.frame
        narrow(app)
        print("the window: \(whole) before, \(app.frame) after")
        for name in ["code", "home", "sheet", "lesson"] {
            show(name, app)
            picture("window-\(name)", app)
        }
    }

    /// Windows on an iPad, as a person turns them on in Settings.
    private func turnWindowsOn() {
        let settings = XCUIApplication(bundleIdentifier: "com.apple.Preferences")
        launch(settings)
        let page = settings.descendants(matching: .any)
            .matching(NSPredicate(format: "label CONTAINS %@", "Multitasking & Gestures")).firstMatch
        for _ in 0 ..< 5 where !page.exists { settings.swipeUp() }
        if waitUntil(30, { page.exists }) { page.tap() }
        let windows = settings.descendants(matching: .any)
            .matching(NSPredicate(format: "label BEGINSWITH %@", "Windowed Apps")).firstMatch
        let offered = waitUntil(30) { windows.exists }
        if offered { windows.tap() }
        sleep(3)
        keep("window-settings", settings)
        print("windows in Settings: \(offered ? "turned on" : "not found")")
        settings.terminate()
    }

    /// The window made smaller by its corner, from the edge of the screen.
    private func narrow(_ app: XCUIApplication) {
        at(1, 1, app).withOffset(CGVector(dx: -3, dy: -3))
            .press(forDuration: 0.6, thenDragTo: at(0.52, 0.86, app))
        sleep(5)
    }

    // MARK: The walk

    /// What XCTest had to say against a thing the walk asked for: it goes back to the walk.
    private var walking = false
    private var troubles: [String] = []

    /// The windows are turned on, and the app's own has a corner off the screen's.
    private var windowed = false

    override func record(_ issue: XCTIssue) {
        // Xcode's own diagnosis of the threads of the test and of the system, by the machine's load.
        if issue.compactDescription.contains("Thread running at"),
           issue.compactDescription.contains("quality-of-service class") {
            print("not counted: \(issue.compactDescription)")
            return
        }
        // The tree of the screen, asked for on a machine loaded many times over: a wait goes on, and
        // `asking` asks once more.
        if waiting, issue.compactDescription.contains("Timed out while evaluating UI query") {
            late = true
            print("asked again: \(issue.compactDescription)")
            return
        }
        if asked == .first, issue.compactDescription.contains("Timed out while evaluating UI query") {
            asked = .late
            print("asked once more: \(issue.compactDescription)")
            return
        }
        if opening, issue.compactDescription.contains("Timed out while launching") {
            givenUp = true
            print("still waited for: \(issue.compactDescription)")
            return
        }
        if walking { troubles.append(issue.compactDescription) } else { super.record(issue) }
    }

    /// Whether what the walk asks of the screen now may be asked once more, and whether it is to be.
    private enum Asked { case no, first, late }
    private var asked = Asked.no

    /// What is asked of the screen, once more where the system had no time to answer.
    private func asking<Seen>(_ ask: () -> Seen) -> Seen {
        asked = .first
        let seen = ask()
        let late = asked == .late
        asked = .no
        return late ? ask() : seen
    }

    /// The hand of the walk: ios/walk/machine.ts says what to press, and holds what comes of it. The
    /// app is launched as it was built, with ios/walk/page.js in its page. What the walk finds is in its
    /// own list, walk.txt: here a failure is only that nobody asked for anything.
    func testWalk() {
        continueAfterFailure = true
        walking = true
        defer { walking = false }
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        var told: [String: Any] = [:]
        var silent = Date()
        while Date().timeIntervalSince(silent) < patience {
            // An answer that did not get there is sent again.
            guard let next = walk(told) else {
                sleep(1)
                continue
            }
            silent = Date()
            told = [:]
            guard let id = next["id"], let look = next["look"] as? String else { continue }
            if look == "end" { return }
            troubles = []
            let seen = act(look, next, app)
            // A window of the system that never came has taken all of that time, and is no silence.
            silent = Date()
            told = ["id": id, "seen": seen]
            if !troubles.isEmpty { told["failed"] = troubles.joined(separator: "; ") }
        }
        walking = false
        XCTFail("the walk went silent")
    }

    /// Brings the last answer and takes the next thing to do; nil where the server did not answer.
    private func walk(_ told: [String: Any]) -> [String: Any]? {
        guard let door = URL(string: "https://localhost:8443/walk/hand") else { return nil }
        var request = URLRequest(url: door, timeoutInterval: 60)
        request.httpMethod = "POST"
        request.httpBody = try? JSONSerialization.data(withJSONObject: told)
        final class Said: @unchecked Sendable { var words: [String: Any]? }
        let said = Said()
        let done = DispatchSemaphore(value: 0)
        URLSession.shared.dataTask(with: request) { data, answer, reason in
            defer { done.signal() }
            guard let status = (answer as? HTTPURLResponse)?.statusCode else {
                print("the walk's server: \(reason?.localizedDescription ?? "no answer")")
                return
            }
            let words = data.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
            said.words = words ?? ["status": status]
        }.resume()
        done.wait()
        return said.words
    }

    private func number(_ value: Any?) -> CGFloat { CGFloat((value as? NSNumber)?.doubleValue ?? 0) }

    /// A place of the page, in its px from the corner of its window. The frame of an app in a window of
    /// its own begins at the screen's corner all the same, and only the window's tells where it stands.
    private func place(_ x: Any?, _ y: Any?, _ app: XCUIApplication) -> XCUICoordinate {
        let corner = windowed
            ? app.windows.firstMatch.coordinate(withNormalizedOffset: CGVector(dx: 0, dy: 0))
            : at(0, 0, app)
        return corner.withOffset(CGVector(dx: number(x), dy: number(y)))
    }

    private func act(_ look: String, _ asked: [String: Any], _ app: XCUIApplication) -> [String: Any] {
        switch look {
        case "ready":
            return ["phone": UIDevice.current.userInterfaceIdiom == .phone]
        case "speak":
            return speak(asked["language"] as? String ?? "en", within: Double(number(asked["seconds"])))
        case "launch":
            let language = asked["language"] as? String ?? "en"
            app.terminate()
            app.launchArguments = ["-AppleLanguages", "(\(language))", "-AppleLocale", language == "ru" ? "ru_RU" : "en_US"]
            launch(app)
        case "tap":
            place(asked["x"], asked["y"], app).tap()
        case "drag":
            let from = asked["from"] as? [Any] ?? [], to = asked["to"] as? [Any] ?? []
            place(from.first, from.last, app).press(forDuration: 0.1, thenDragTo: place(to.first, to.last, app))
        case "type":
            app.typeText(asked["text"] as? String ?? "")
        case "shot":
            return shot(asked["name"] as? String ?? "shot", tree: asked["tree"] as? Bool == true, app)
        case "turn":
            XCUIDevice.shared.orientation = asked["side"] as? String == "side" ? .landscapeLeft : .portrait
            sleep(2)
        case "away":
            XCUIDevice.shared.press(.home)
            sleep(UInt32(number(asked["seconds"])))
            app.activate()
        case "photo":
            choosePhoto(app)
        case "share":
            closeShare(app)
        case "half":
            guard UIDevice.current.userInterfaceIdiom == .pad else { return ["done": false] }
            turnWindowsOn()
            XCUIDevice.shared.orientation = .landscapeLeft
            app.activate()
            sleep(3)
            narrow(app)
            windowed = true
            print("the window: \(app.windows.firstMatch.frame)")
            return ["done": true]
        default:
            troubles.append("no such thing: \(look)")
        }
        return [:]
    }

    /// A word said by the system's synthesis, waited for to its end: how long each part of it took, ms.
    private func speak(_ language: String, within seconds: TimeInterval) -> [String: Any] {
        final class Listener: NSObject, AVSpeechSynthesizerDelegate {
            var began: Date?
            var ended: Date?
            func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didStart utterance: AVSpeechUtterance) {
                began = Date()
            }
            func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
                ended = Date()
            }
        }
        let start = Date()
        func after(_ moment: Date) -> Int { Int(moment.timeIntervalSince(start) * 1000) }
        var seen: [String: Any] = ["voices": AVSpeechSynthesisVoice.speechVoices().count, "listed": after(Date())]
        let word = AVSpeechUtterance(string: language == "ru" ? "Привет" : "Hello")
        word.voice = AVSpeechSynthesisVoice(language: language == "ru" ? "ru-RU" : "en-US")
        let listener = Listener(), synthesizer = AVSpeechSynthesizer()
        synthesizer.delegate = listener
        synthesizer.speak(word)
        seen["returned"] = after(Date())
        // The system tells the listener on this thread, which so must not sleep.
        while listener.ended == nil, Date().timeIntervalSince(start) < seconds {
            RunLoop.current.run(until: Date().addingTimeInterval(0.2))
        }
        if let began = listener.began { seen["began"] = after(began) }
        if let ended = listener.ended { seen["ended"] = after(ended) }
        return seen
    }

    /// A picture, with the tree where it is asked for, which takes long. A question of the system over the
    /// app is seen in the picture, said and then agreed to, or the walk would press under it.
    private func shot(_ name: String, tree: Bool, _ app: XCUIApplication) -> [String: Any] {
        guard let folder = ProcessInfo.processInfo.environment["SHOTS"] else { return [:] }
        let file = URL(fileURLWithPath: folder).appendingPathComponent(name)
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: file.appendingPathExtension("png"))
        if tree {
            try? app.debugDescription.write(to: file.appendingPathExtension("txt"), atomically: true, encoding: .utf8)
        }
        let question = XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch
        guard asking({ question.exists }) else { return [:] }
        let words = question.label
        question.buttons.element(boundBy: question.buttons.count - 1).tap()
        return ["asked": words]
    }

    private func named(_ names: [String], in elements: XCUIElementQuery) -> XCUIElement {
        elements.matching(NSPredicate(format: "label IN %@", names)).firstMatch
    }

    /// The photo laid into the library last, which stands first there, by the system's own window in
    /// either language.
    private func choosePhoto(_ app: XCUIApplication) {
        let library = named(["Photo Library", "Медиатека", "Фототека"], in: app.buttons)
        XCTAssertTrue(waitUntil(patience) { library.exists }, "no choice of where the photo is from")
        library.tap()
        let photo = app.images.matching(identifier: "PXGGridLayout-Info").firstMatch
        XCTAssertTrue(waitUntil(patience) { photo.exists }, "the library never came")
        let tick = named(["Done", "Готово"], in: app.buttons)
        // As in testPhoto: a photo tapped comes at once, or a window over the library waits for its tick.
        // The library slides away after either, its photos still there: only one that stays is tapped again.
        for _ in 0 ..< 5 where asking({ photo.exists || tick.exists }) {
            if !asking({ tick.exists }) {
                pick(photo, app)
                _ = waitUntil(30) { !photo.exists || tick.exists }
            }
            if asking({ tick.exists }) {
                tick.tap()
                _ = waitUntil(30) { !photo.exists && !tick.exists }
            }
        }
        XCTAssertFalse(asking { photo.exists || tick.exists }, "the library did not close")
    }

    /// The window "Share" has come; it is pictured and closed, and nothing is sent.
    private func closeShare(_ app: XCUIApplication) {
        let window = app.otherElements["ActivityListView"].firstMatch
        XCTAssertTrue(waitUntil(patience) { window.exists }, "the window Share never came")
        for _ in 0 ..< 3 where asking({ window.exists }) {
            app.otherElements["PopoverDismissRegion"].firstMatch
                .coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.1)).tap()
            _ = waitUntil(30) { !window.exists }
        }
        XCTAssertFalse(asking { window.exists }, "the window Share did not close")
    }
}
