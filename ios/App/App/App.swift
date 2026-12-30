import Capacitor
import SwiftUI

@main
struct NovaTrailApp: App {
    /// What the last run left, before there is a page to use the folder.
    init() {
        TemporaryFiles.empty()
    }

    var body: some Scene {
        WindowGroup {
            ShellView().ignoresSafeArea()
        }
    }
}

/// Capacitor's own controller, with the app's own parts of the bridge beside Capacitor's.
final class ShellController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(Dictation())
        bridge?.registerPluginInstance(GoogleSignIn())
        bridge?.registerPluginInstance(SystemSettings())
        bridge?.registerPluginInstance(TemporaryFiles())
        bridge?.registerPluginInstance(TestFlight())
        bridge?.registerPluginInstance(WorkFiles())
    }
}

/// The shell itself: the controller, which opens the folder public/ of the app.
struct ShellView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> ShellController {
        ShellController()
    }

    func updateUIViewController(_ controller: ShellController, context: Context) {}
}
