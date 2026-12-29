import XCTest

// The app on a simulator, each test on a copy of it that ios/test.sh lays out: with no client of
// Google's, with a synthetic one, with stand-ins for Google and the sign-in service, without
// /deployment.json, and with the page that tries the bridge. The waits are in minutes: a
// machine of GitHub's with a simulator running may take that long for what is instant elsewhere.
final class ShellTests: XCTestCase {
    private let patience: TimeInterval = 300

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

    /// The sign-in stands behind the deployment configuration: it comes only once that is read. With
    /// no client of Google's the app says so, and opens no window.
    func testNoClient() {
        let app = open("opens") { $0.buttons["Sign in with Google"] }
        app.webViews.buttons["Sign in with Google"].tap()
        let said = app.webViews.staticTexts["This app isn't set up"].waitForExistence(timeout: patience)
        keep("no-client", app)
        XCTAssertTrue(said, "the sign-in with no client said nothing")
    }

    /// The button asks for the system's window; closed at the system's own question, before anything
    /// goes to Google, it leaves the sign-in as it was, with nothing said.
    func testAsks() {
        let app = open("asks") { $0.buttons["Sign in with Google"] }
        let button = app.webViews.buttons["Sign in with Google"]
        button.tap()
        let question = XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch
        let asked = question.waitForExistence(timeout: patience)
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
        app.webViews.buttons["Sign in with Google"].tap()
        let past = app.webViews.staticTexts["No connection"]
        let signed = past.waitForExistence(timeout: patience)
        keep("signs-in-past", app)
        XCTAssertTrue(signed, "the sign-in went nowhere")
        app.terminate()
        app.launch()
        let still = past.waitForExistence(timeout: patience)
        keep("signs-in-again", app)
        XCTAssertTrue(still, "the new launch did not keep the sign-in")
    }

    func testNotSetUp() {
        let app = open("not-set-up") { $0.staticTexts["This app isn't set up"] }
        let line = app.webViews.staticTexts
            .containing(NSPredicate(format: "label CONTAINS %@", "/deployment.json is not in the app"))
        XCTAssertTrue(line.firstMatch.exists, "the line for whoever deployed the copy is not there")
    }

    /// The bridge to the system answers app's page and no frame, not even one of app's own address,
    /// and makes no request to the network for the page either.
    func testBridge() {
        let app = open("bridge") { $0.staticTexts["tried: own, sandboxed"] }
        XCTAssertTrue(
            app.webViews.staticTexts["answered: page, page again"].waitForExistence(timeout: patience),
            "the bridge answered otherwise than the page alone"
        )
    }
}
