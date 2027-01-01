import Capacitor
import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        // What the last run left, before there is a page to use the folder.
        TemporaryFiles.empty()
        return true
    }
}

/// The app's one window, whose root is the shell's own controller: the system asks the root alone
/// for the look of the clock and for the edges whose gestures wait. Info.plist names the class.
final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = ShellController()
        window.makeKeyAndVisible()
        self.window = window
    }
}

/// Capacitor's own controller, which opens the folder public/ of the app, with the app's own parts
/// of the bridge beside Capacitor's.
final class ShellController: CAPBridgeViewController {
    /// The launch screen, kept over the page until its first screen stands: a page not drawn yet is a
    /// blank between the two.
    private var cover: UIViewController?
    /// The screen is the sheet of a task, where the pen and the fingers write.
    private var sheet = false

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(Dictation())
        bridge?.registerPluginInstance(GoogleSignIn())
        bridge?.registerPluginInstance(ShellScreen())
        bridge?.registerPluginInstance(SystemSettings())
        bridge?.registerPluginInstance(TemporaryFiles())
        bridge?.registerPluginInstance(TestFlight())
        bridge?.registerPluginInstance(WorkFiles())
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        // The page keeps its own strip under the clock, in the colour of its screen: the system's
        // blurs what stands there.
        webView?.scrollView.topEdgeEffect.isHidden = true
        webView?.allowsBackForwardNavigationGestures = false
        coverPage()
    }

    /// By the page, src/shell/screen.ts: over the sky the clock is white, elsewhere dark, whatever
    /// the look of the device. On the sheet the first swipe from the top or the foot is the pen's, and
    /// the page's zoom, left from another screen, goes: the styles let no pinch zoom the page there.
    func show(sky: Bool, sheet: Bool) {
        setStatusBarStyle(sky ? .lightContent : .darkContent)
        self.sheet = sheet
        setNeedsUpdateOfScreenEdgesDeferringSystemGestures()
        if sheet, let scroll = webView?.scrollView {
            scroll.setZoomScale(scroll.minimumZoomScale, animated: false)
        }
        uncover()
    }

    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge {
        sheet ? [.top, .bottom] : []
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        clearWindowControls()
    }

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        clearWindowControls()
    }

    /// An iPad's window that is not the whole screen has the system's own buttons in its corner, and
    /// the safe area leaves them out: the page's top is moved under them. Reckoned from the window,
    /// which what is added here does not change.
    private func clearWindowControls() {
        guard let window = view.window else { return }
        let clear = window.edgeInsets(for: .safeArea(cornerAdaptation: .vertical)).top
        let more = max(0, clear - window.safeAreaInsets.top)
        if abs(additionalSafeAreaInsets.top - more) > 0.5 { additionalSafeAreaInsets.top = more }
    }

    private func coverPage() {
        // A child in full, not its view alone: the launch screen's own sizes for a phone come with the
        // traits of its controller.
        guard let cover = UIStoryboard(name: "LaunchScreen", bundle: nil).instantiateInitialViewController(),
              let picture = cover.view else { return }
        picture.isUserInteractionEnabled = false
        picture.accessibilityElementsHidden = true
        picture.frame = view.bounds
        picture.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        addChild(cover)
        view.addSubview(picture)
        cover.didMove(toParent: self)
        self.cover = cover
        // A page that never tells of a screen must be seen too, as it may say what failed; with no
        // word on it yet it would be a blank sheet, and the launch screen stays, however long that is.
        Task { [weak self] in
            while self?.webView?.isLoading == true { try? await Task.sleep(for: .milliseconds(500)) }
            try? await Task.sleep(for: .seconds(5))
            while self?.cover != nil, await self?.pageHasWords() == false {
                try? await Task.sleep(for: .seconds(1))
            }
            self?.uncover()
        }
    }

    private func pageHasWords() async -> Bool {
        let said = try? await webView?.evaluateJavaScript("document.body.innerText.trim() !== ''")
        return said as? Bool ?? false
    }

    private func uncover() {
        guard let cover else { return }
        self.cover = nil
        // The page's first picture comes a moment after its word of it.
        UIView.animate(withDuration: 0.2, delay: 0.1) {
            cover.view.alpha = 0
        } completion: { _ in
            cover.willMove(toParent: nil)
            cover.view.removeFromSuperview()
            cover.removeFromParent()
        }
    }
}
