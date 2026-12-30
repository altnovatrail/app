import Capacitor
import SwiftUI

@main
struct NovaTrailApp: App {
    var body: some Scene {
        WindowGroup {
            ShellView().ignoresSafeArea()
        }
    }
}

/// Capacitor's own controller, with the app's own parts of the bridge beside Capacitor's.
final class ShellController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(GoogleSignIn())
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
