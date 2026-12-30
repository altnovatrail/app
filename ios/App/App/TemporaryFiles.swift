import Capacitor
import Foundation

/// The app's temporary folder, for the page of the app alone, which calls it by
/// src/shell/temporary.ts. WebKit leaves a picked photo of a page there, whole and with its metadata,
/// for as long as the app runs, and an export too when the app was stopped with the window "Share"
/// open: the folder is emptied once the page has read a photo, and at every launch. The system
/// empties it only in its own time.
final class TemporaryFiles: CAPPlugin, CAPBridgedPlugin {
    let identifier = "TemporaryFiles"
    let jsName = "TemporaryFiles"
    let pluginMethods = [CAPPluginMethod(#selector(empty(_:)), returnType: .promise)]

    @objc func empty(_ call: CAPPluginCall) {
        DispatchQueue.global(qos: .utility).async {
            Self.empty()
            call.resolve()
        }
    }

    static func empty() {
        let files = FileManager.default
        let left = try? files.contentsOfDirectory(at: files.temporaryDirectory, includingPropertiesForKeys: nil)
        for file in left ?? [] { try? files.removeItem(at: file) }
    }
}
