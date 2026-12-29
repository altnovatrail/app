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

/// The shell itself: Capacitor's own controller, which opens the folder public/ of the app.
struct ShellView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> CAPBridgeViewController {
        CAPBridgeViewController()
    }

    func updateUIViewController(_ controller: CAPBridgeViewController, context: Context) {}
}
