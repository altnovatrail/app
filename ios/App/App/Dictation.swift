import AVFAudio
import Capacitor
import Speech
import UIKit

/// Speech recognized on the device alone, for the page of the app alone, which calls it by
/// src/shell/dictation.ts: the microphone's sound goes to Apple's analyzer in the app itself, whose
/// models lie on the device, and the page gets text. Apple's older recognizer sends the sound to
/// Apple for a language without such a model, and is not used. Nothing of the sound is kept.
final class Dictation: CAPPlugin, CAPBridgedPlugin {
    let identifier = "Dictation"
    let jsName = "Dictation"
    let pluginMethods = [
        CAPPluginMethod(#selector(available(_:)), returnType: .promise),
        CAPPluginMethod(#selector(listen(_:)), returnType: .callback),
        CAPPluginMethod(#selector(stop(_:)), returnType: .promise),
        CAPPluginMethod(#selector(cancel(_:)), returnType: .promise),
    ]

    /// The last listening asked for, on the main thread alone.
    private var listening: Listening?

    /// Whether the device recognizes a language itself, its model there already or still to download.
    @objc func available(_ call: CAPPluginCall) {
        let language = call.getString("language") ?? ""
        Task {
            let transcriber = await Self.transcriber(of: language)
            call.resolve(["available": transcriber != nil])
        }
    }

    /// Listens in a language until `stop` or `cancel`, and answers many times: `audio` once the
    /// microphone gives sound, `text` with all that was heard so far, and one `end`, with `why` where
    /// the device could not listen.
    @objc func listen(_ call: CAPPluginCall) {
        call.keepAlive = true
        let language = call.getString("language") ?? ""
        DispatchQueue.main.async {
            self.listening?.end()
            let listening = Listening { [weak self] answer, last in
                call.keepAlive = !last
                call.resolve(answer)
                if last { self?.bridge?.releaseCall(call) }
            } awaited: { [weak self] in
                // The bridge forgets the calls of a page that has gone.
                self?.bridge?.savedCall(withID: call.callbackId) != nil
            }
            self.listening = listening
            listening.start(in: language)
        }
    }

    /// Ends the listening with the last words of what was heard.
    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.listening?.stop()
            call.resolve()
        }
    }

    /// Ends the listening at once.
    @objc func cancel(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.listening?.end()
            call.resolve()
        }
    }

    /// The transcriber of a language, in the region the device itself speaks it where it does; none
    /// where the device has no model for it. Punctuation is not there for every language.
    static func transcriber(of language: String) async -> DictationTranscriber? {
        let code = Locale(identifier: language).language.languageCode
        let own = Locale.preferredLanguages.first { Locale(identifier: $0).language.languageCode == code }
        let wanted = Locale(identifier: own ?? language)
        guard let locale = await DictationTranscriber.supportedLocale(equivalentTo: wanted) else { return nil }
        let options: [Set<DictationTranscriber.TranscriptionOption>] = [[.punctuation], []]
        for option in options {
            let transcriber = DictationTranscriber(
                locale: locale,
                contentHints: [],
                transcriptionOptions: option,
                reportingOptions: [.volatileResults],
                attributeOptions: []
            )
            if await AssetInventory.status(forModules: [transcriber]) != .unsupported { return transcriber }
        }
        return nil
    }
}

/// One listening, from the page's press to its end.
@MainActor
private final class Listening {
    private let tell: ([String: Any], Bool) -> Void
    private let awaited: () -> Bool
    private let engine = AVAudioEngine()
    private var over = false
    /// Stopped, with the last words still to come.
    private var stopping = false
    /// Whether the model asked for came: nothing while it is on its way.
    private var downloaded: Bool?
    /// The microphone is on, and the app's audio session is set for it.
    private var recording = false
    private var sound: AsyncStream<AnalyzerInput>.Continuation?
    private var analyzer: SpeechAnalyzer?
    private var reading: Task<Void, Never>?
    private var observers: [NSObjectProtocol] = []

    /// `tell` gets each answer to the page, and whether it is the last; `awaited` says whether the
    /// page that asked is still there.
    init(tell: @escaping ([String: Any], Bool) -> Void, awaited: @escaping () -> Bool) {
        self.tell = tell
        self.awaited = awaited
    }

    func start(in language: String) {
        Task {
            do {
                guard let transcriber = await Dictation.transcriber(of: language) else { return end() }
                // Put away meanwhile, it neither downloads nor asks.
                guard !over else { return }
                if let why = try await unready(transcriber) { return end(why) }
                guard !over else { return }
                // Asked once by the system, which gives the same answer at once from then on.
                guard await AVAudioApplication.requestRecordPermission() else { return end("refused") }
                guard !over else { return }
                try await hear(transcriber)
            } catch {
                end()
            }
        }
    }

    /// What was heard so far stands, and the last words of it come before the end.
    func stop() {
        guard !stopping else { return }
        guard recording, let analyzer else { return end() }
        stopping = true
        silence()
        sound?.finish()
        Task {
            try? await analyzer.finalizeAndFinishThroughEndOfInput()
            await reading?.value
            end()
        }
    }

    func end(_ why: String? = nil) {
        guard !over else { return }
        over = true
        silence()
        sound?.finish()
        reading?.cancel()
        if let analyzer { Task { await analyzer.cancelAndFinishNow() } }
        for observer in observers { NotificationCenter.default.removeObserver(observer) }
        observers = []
        var answer: [String: Any] = ["event": "end"]
        if let why { answer["why"] = why }
        tell(answer, true)
    }

    /// Why the model is not on the device, and nothing where it is. The system downloads it for every
    /// app of the device, and goes on once this listening has ended. The wait is for a download that
    /// is over at once, or fails at once.
    private func unready(_ transcriber: DictationTranscriber) async throws -> String? {
        if await AssetInventory.status(forModules: [transcriber]) == .downloading { return "preparing" }
        guard let request = try await AssetInventory.assetInstallationRequest(supporting: [transcriber]) else {
            return nil
        }
        Task {
            do {
                try await request.downloadAndInstall()
                downloaded = true
            } catch {
                downloaded = false
            }
        }
        for _ in 0 ..< 30 where downloaded == nil { try await Task.sleep(for: .milliseconds(100)) }
        guard let downloaded else { return "preparing" }
        return downloaded ? nil : "unprepared"
    }

    private func hear(_ transcriber: DictationTranscriber) async throws {
        guard let format = await SpeechAnalyzer.bestAvailableAudioFormat(compatibleWith: [transcriber]) else {
            return end("preparing")
        }
        guard !over else { return }
        let analyzer = SpeechAnalyzer(modules: [transcriber])
        self.analyzer = analyzer
        let (inputs, sound) = AsyncStream.makeStream(of: AnalyzerInput.self)
        self.sound = sound
        read(transcriber)
        try await analyzer.start(inputSequence: inputs)
        guard !over else { return }
        watch()
        // The page's voice may speak a reply meanwhile. An iPhone would give it to the receiver, as in a
        // call; the option .defaultToSpeaker would take it, and the microphone, from headphones too.
        recording = true
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playAndRecord, options: [.allowBluetoothHFP, .allowBluetoothA2DP])
        try session.setActive(true)
        if session.currentRoute.outputs.contains(where: { $0.portType == .builtInReceiver }) {
            try session.overrideOutputAudioPort(.speaker)
        }
        // A tap on an input that gives no sound would stop the app with an exception.
        let input = engine.inputNode.outputFormat(forBus: 0)
        guard input.sampleRate > 0, input.channelCount > 0 else { return end() }
        Self.tap(engine.inputNode, Converter(to: format), sound)
        engine.prepare()
        try engine.start()
        tell(["event": "audio"], false)
        stayWhileAwaited()
    }

    /// A page that went, reloaded or ended by the system, stops nothing itself: the microphone is not
    /// left on after it.
    private func stayWhileAwaited() {
        Task {
            while !over {
                try? await Task.sleep(for: .seconds(1))
                if !awaited() { end() }
            }
        }
    }

    /// The words as they come: a phrase is said anew, better each time, until it is final, and the next
    /// one follows it.
    private func read(_ transcriber: DictationTranscriber) {
        reading = Task {
            var kept = ""
            do {
                for try await result in transcriber.results {
                    guard !over else { return }
                    let heard = Self.joined(kept, String(result.text.characters))
                    if result.isFinal { kept = heard }
                    tell(["event": "text", "text": heard], false)
                }
            } catch {
                end()
            }
        }
    }

    /// A phrase after what stands before it, with a space between two words that have none.
    private static func joined(_ before: String, _ phrase: String) -> String {
        guard let last = before.last, let first = phrase.first else { return before + phrase }
        let apart = !last.isWhitespace && (first.isLetter || first.isNumber)
        return before + (apart ? " " : "") + phrase
    }

    /// A call, another app that takes the sound, the app out of sight, headphones that change the
    /// microphone: the listening ends as by Stop, and what was heard stays in the field.
    private func watch() {
        let center = NotificationCenter.default
        let session = AVAudioSession.sharedInstance()
        observers = [
            center.addObserver(forName: AVAudioSession.interruptionNotification, object: session, queue: .main) { [weak self] note in
                let type = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
                guard type == AVAudioSession.InterruptionType.began.rawValue else { return }
                MainActor.assumeIsolated { self?.stop() }
            },
            center.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in
                MainActor.assumeIsolated { self?.stop() }
            },
            center.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: .main) { [weak self] _ in
                MainActor.assumeIsolated {
                    guard let self, self.recording, !self.engine.isRunning else { return }
                    self.stop()
                }
            },
        ]
    }

    /// The microphone off, and the audio session as the app had it. It is not made inactive: the voice
    /// of the page may be speaking by it.
    private func silence() {
        guard recording else { return }
        recording = false
        engine.stop()
        try? AVAudioSession.sharedInstance().setCategory(.soloAmbient)
    }

    /// Apart from the main actor: the system calls the tap on a thread of its own.
    private nonisolated static func tap(
        _ input: AVAudioInputNode,
        _ converter: Converter,
        _ sound: AsyncStream<AnalyzerInput>.Continuation
    ) {
        input.installTap(onBus: 0, bufferSize: 4096, format: nil) { buffer, _ in
            if let converted = converter.convert(buffer) { sound.yield(AnalyzerInput(buffer: converted)) }
        }
    }
}

/// The microphone's sound in the format the analyzer takes, on the tap's thread alone.
private final class Converter {
    private let format: AVAudioFormat
    private var converter: AVAudioConverter?
    private var given = false

    init(to format: AVAudioFormat) {
        self.format = format
    }

    func convert(_ buffer: AVAudioPCMBuffer) -> AVAudioPCMBuffer? {
        if converter?.inputFormat != buffer.format {
            converter = AVAudioConverter(from: buffer.format, to: format)
            converter?.primeMethod = .none
        }
        let frames = Double(buffer.frameLength) * format.sampleRate / buffer.format.sampleRate
        guard let converter, buffer.frameLength > 0,
              let converted = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(frames.rounded(.up)) + 1)
        else { return nil }
        given = false
        var failure: NSError?
        let status = converter.convert(to: converted, error: &failure) { _, state in
            state.pointee = self.given ? .noDataNow : .haveData
            defer { self.given = true }
            return self.given ? nil : buffer
        }
        return status == .error || converted.frameLength == 0 ? nil : converted
    }
}
