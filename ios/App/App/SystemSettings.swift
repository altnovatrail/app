import Capacitor
import UIKit

/// The app's own page in the system's Settings, for the page of the app alone, which calls it by
/// src/shell/settings.ts: the one place where a refused camera is allowed again.
final class SystemSettings: CAPPlugin, CAPBridgedPlugin {
    let identifier = "SystemSettings"
    let jsName = "SystemSettings"
    let pluginMethods = [CAPPluginMethod(#selector(open(_:)), returnType: .promise)]

    @objc func open(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let settings = URL(string: UIApplication.openSettingsURLString) else { return call.resolve() }
            UIApplication.shared.open(settings) { _ in call.resolve() }
        }
    }
}
