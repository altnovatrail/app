import Capacitor
import Foundation

/// The app's own files for the copy of the work the server does not have, for the page of the app
/// alone, which calls it by src/shell/files.ts: texts by folder and name, all in one folder. The
/// system clears the page's own storage when space runs short; these files it does not. What the
/// texts hold is the page's matter.
///
/// Learners' data goes into no backup, iCloud's or a computer's: neither this folder nor the page's
/// own storage, which WebKit leaves out of a backup only while it is new.
final class WorkFiles: CAPPlugin, CAPBridgedPlugin {
    let identifier = "WorkFiles"
    let jsName = "WorkFiles"
    let pluginMethods = [
        CAPPluginMethod(#selector(list(_:)), returnType: .promise),
        CAPPluginMethod(#selector(read(_:)), returnType: .promise),
        CAPPluginMethod(#selector(write(_:)), returnType: .promise),
        CAPPluginMethod(#selector(remove(_:)), returnType: .promise),
    ]

    private struct BadName: Error {}

    /// One call after another, off the main thread.
    private let queue = DispatchQueue(label: "WorkFiles")
    private let manager = FileManager.default

    override func load() {
        queue.async {
            guard let library = self.manager.urls(for: .libraryDirectory, in: .userDomainMask).first else { return }
            try? self.keepOutOfBackup(library.appendingPathComponent("WebKit", isDirectory: true))
        }
    }

    @objc func list(_ call: CAPPluginCall) {
        answer(call) {
            let root = try self.root()
            var files: [[String: Any]] = []
            for inside in try self.manager.contentsOfDirectory(at: root, includingPropertiesForKeys: [.isDirectoryKey]) {
                guard try inside.resourceValues(forKeys: [.isDirectoryKey]).isDirectory == true else { continue }
                for file in try self.manager.contentsOfDirectory(at: inside, includingPropertiesForKeys: nil) {
                    // What a write the system stopped left beside its file: no write is under way here.
                    guard (try? self.checked(file.lastPathComponent)) != nil else {
                        try? self.manager.removeItem(at: file)
                        continue
                    }
                    files.append(["folder": inside.lastPathComponent, "name": file.lastPathComponent])
                }
            }
            return ["files": files]
        }
    }

    @objc func read(_ call: CAPPluginCall) {
        answer(call) {
            // Bytes that are no text come as a text that is no copy, which the page leaves out.
            let bytes = try Data(contentsOf: self.file(call))
            return ["text": String(decoding: bytes, as: UTF8.self)]
        }
    }

    @objc func write(_ call: CAPPluginCall) {
        answer(call) {
            let file = try self.file(call)
            guard let text = call.getString("text") else { throw BadName() }
            try self.manager.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
            try Data(text.utf8).write(to: file, options: .atomic)
            return [:]
        }
    }

    /// Erases a file, or, with no name, the folder with all it holds.
    @objc func remove(_ call: CAPPluginCall) {
        answer(call) {
            let target = call.getString("name") == nil
                ? try self.root().appendingPathComponent(self.checked(call.getString("folder")), isDirectory: true)
                : try self.file(call)
            if self.manager.fileExists(atPath: target.path) { try self.manager.removeItem(at: target) }
            return [:]
        }
    }

    private func answer(_ call: CAPPluginCall, _ work: @escaping () throws -> [String: Any]) {
        queue.async {
            do {
                call.resolve(try work())
            } catch {
                // The error of the system names the path: the page gets its number alone.
                let error = error as NSError
                call.reject("the files did not go through", "\(error.domain) \(error.code)")
            }
        }
    }

    /// The folder of all the copies. Out of every backup before anything is written into it.
    private func root() throws -> URL {
        let support = try manager.url(
            for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true
        )
        return try keepOutOfBackup(support.appendingPathComponent("Work", isDirectory: true))
    }

    private func file(_ call: CAPPluginCall) throws -> URL {
        try root()
            .appendingPathComponent(checked(call.getString("folder")), isDirectory: true)
            .appendingPathComponent(checked(call.getString("name")), isDirectory: false)
    }

    /// A name of one part: no path leads out of the folder.
    private func checked(_ name: String?) throws -> String {
        guard let name, name.range(of: "^[A-Za-z0-9][A-Za-z0-9._~!'()*%-]*$", options: .regularExpression) != nil
        else { throw BadName() }
        return name
    }

    @discardableResult
    private func keepOutOfBackup(_ folder: URL) throws -> URL {
        var folder = folder
        try manager.createDirectory(at: folder, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try folder.setResourceValues(values)
        return folder
    }
}
