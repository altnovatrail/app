import Capacitor

/// What the screen shown is to the shell, for the page of the app alone, which tells it by
/// src/shell/screen.ts: the look of the clock, whose the gestures are, and that there is a screen.
final class ShellScreen: CAPPlugin, CAPBridgedPlugin {
    let identifier = "ShellScreen"
    let jsName = "ShellScreen"
    let pluginMethods = [CAPPluginMethod(#selector(shown(_:)), returnType: .promise)]

    @objc func shown(_ call: CAPPluginCall) {
        let sky = call.getBool("sky") ?? false
        let sheet = call.getBool("sheet") ?? false
        DispatchQueue.main.async { [weak self] in
            (self?.bridge?.viewController as? ShellController)?.show(sky: sky, sheet: sheet)
            call.resolve()
        }
    }
}
