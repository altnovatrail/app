import XCTest

// The app on a simulator, each test on a copy of it that ios/test.sh lays out: as it was built,
// without /deployment.json, and with the page that tries the bridge. The waits are in minutes: a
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

    /// The sign-in stands behind the deployment configuration: it comes only once that is read.
    func testOpens() {
        _ = open("opens") { $0.buttons["Sign in with Google"] }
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
