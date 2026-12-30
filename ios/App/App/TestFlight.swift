import Capacitor
import UIKit

/// The way to a newer build of the app, for the page of the app alone, which calls it by
/// src/shell/testflight.ts: opens TestFlight, or, on a device without it, its page in the App Store.
/// The answer says whether either opened, which a link of the page could not learn.
final class TestFlight: CAPPlugin, CAPBridgedPlugin {
    let identifier = "TestFlight"
    let jsName = "TestFlight"
    let pluginMethods = [CAPPluginMethod(#selector(open(_:)), returnType: .promise)]

    /// Apple's own page of an invitation opens TestFlight by this scheme, but no text of Apple's
    /// promises it: hence the second address.
    private static let app = URL(string: "itms-beta://")!
    private static let store = URL(string: "https://apps.apple.com/app/testflight/id899247664")!

    @objc func open(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            UIApplication.shared.open(Self.app) { opened in
                if opened { return call.resolve(["opened": true]) }
                UIApplication.shared.open(Self.store) { call.resolve(["opened": $0]) }
            }
        }
    }
}
