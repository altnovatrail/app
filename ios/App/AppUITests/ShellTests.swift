import XCTest

// The app on a simulator, each test on a copy of it that ios/test.sh lays out: with no client of
// Google's, with a synthetic one, with stand-ins for Google and the sign-in service, with a service
// gone ahead of the build, without /deployment.json, with work laid in its storage, and with the page that tries the bridge. The waits
// are in minutes: a machine of GitHub's with a simulator running may take that long for what is
// instant elsewhere.
final class ShellTests: XCTestCase {
    private let patience: TimeInterval = 300
    /// Where the app keeps the copies of the work, in its Library.
    private let work = "Application Support/Work"

    override func setUp() {
        continueAfterFailure = false
    }

    /// Opens the app and waits for an element of its page, with a picture of what came.
    private func open(_ name: String, until element: (XCUIElement) -> XCUIElement) -> XCUIApplication {
        let app = XCUIApplication()
        app.launch()
        let came = element(app.webViews.firstMatch).waitForExistence(timeout: patience)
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
        if came.waitForExistence(timeout: 30) { return true }
        if button.exists {
            print("the press was lost: once more")
            button.tap()
        }
        return came.waitForExistence(timeout: patience)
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
        let back = button.waitForExistence(timeout: patience)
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
        app.launch()
        let still = past.waitForExistence(timeout: patience)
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
        XCTAssertTrue(later.waitForExistence(timeout: patience), "the window did not wait")
        later.tap()
        let closed = later.waitForNonExistence(timeout: patience)
        keep("old-put-off", app)
        XCTAssertTrue(closed, "the window did not close")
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
        app.launch()
        let back = app.webViews.staticTexts["work: back, 2 events, a photo of 256 bytes, 1 task"]
        let came = back.waitForExistence(timeout: patience)
        keep("work-back", app)
        XCTAssertTrue(came, "the work did not come back")
        app.webViews.buttons["erase the work"].tap()
        let gone = app.webViews.staticTexts["work: erased"].waitForExistence(timeout: patience)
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
            app.webViews.staticTexts["answered: page, page again; files of a frame: 0"].waitForExistence(timeout: patience),
            "the bridge answered otherwise than the page alone"
        )
    }
}
