import AppKit
import CryptoKit
import DsSwiftUI
import Foundation
import MachO
import JavaScriptCore
import SwiftUI
import UniformTypeIdentifiers

typealias Object = [String: Any]

// The build validates the closed node vocabulary before linking this section.
func section(_ name: String) -> Data {
    let header = UnsafeRawPointer(_dyld_get_image_header(0)!).assumingMemoryBound(to: mach_header_64.self)
    var size: UInt = 0
    let bytes = getsectiondata(header, "__TEXT", name, &size)!
    return Data(bytes: bytes, count: Int(size))
}

final class NoRedirect: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest,
                    completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

@MainActor final class Session: ObservableObject {
    var layout: [String: CGFloat] = [:]
    func size(_ key: String) -> CGFloat { layout[key]! }
    var palettes: [String: [String: String]] = [:]
    var scenes: [String: NSImage] = [:]
    @Published var night = false
    var mode: String { night ? "night" : "day" }
    var colors: [String: String] { palettes[mode]! }
    func color(_ key: String) -> Color { FsdsTokenValue.string(colors[key]!).color! }
    var theme: FsdsTheme {
        let mapping = [
            "semantic.color.action.background.primary.default": "accent",
            "semantic.color.action.background.secondary.default": "surface",
            "semantic.color.foreground.primary": "ink",
            "semantic.color.foreground.inverse": "contrast",
            "semantic.color.border.default": "line"
        ]
        var theme = FsdsTheme(tokens: mapping.mapValues { .string(colors[$0]!) })
        theme.tokens["button.size.radius"] = .string(String(Int(size("controlRadius"))) + "px")
        return theme
    }

    var confirmationTheme: FsdsTheme {
        var tokens = theme
        tokens.tokens["button.color.background.default"] = .string(colors["surface"]!)
        tokens.tokens["dialog.color.background"] = .string(colors["surface"]!)
        return tokens
    }

    @Published var invalidField: String?
    @Published var conflictOpen = false
    @Published var toastOpen = false
    @Published var feedback: Object = [:]
    var toast: Object? { (feedback["saved"] as? Object)?["fsds.Toast"] as? Object }
    @Published private(set) var loading = false
    var busy: Bool { loading || saving }

    private func navigateRemote(_ url: URL) {
        // Reserve the editor synchronously, before the new task can yield.
        loading = true
        remoteTask = Task {
            defer { loading = false }
            await load(url)
        }
    }

    func activate(_ body: Object) {
        guard !busy else { return }
        if body["action"] as? String == "reload", let url = serverURL {
            conflictOpen = false
            navigateRemote(url)
            return
        }
        if body["action"] as? String == "save" {
            remoteTask = Task { await save() }
            return
        }
        if let href = body["href"] as? String, let base = serverURL {
            guard href.hasPrefix("/"), !href.hasPrefix("//"),
                  let next = URL(string: href, relativeTo: base)?.absoluteURL,
                  next.host == base.host, next.port == base.port, next.scheme == base.scheme else { return }
            navigateRemote(next)
            return
        }
        if let action = body["action"] as? String {
            switch action {
            case "theme": night.toggle()
            case "open":
                let picker = NSOpenPanel()
                picker.allowedContentTypes = [.json]
                if picker.runModal() == .OK, let url = picker.url { watch(url) }
            default:
                if action == "reset" { watcher?.cancel(); status = "" }
                apply(action)
            }
            return
        }
        for (key, value) in body["set"] as? [String: String] ?? [:] { strings[key] = value }
        navigate(body["goto"] as! String)
    }

    private let dispatch: JSValue
    private(set) var remoteTask: Task<Void, Never>?
    private var generation = 0
    private var draftRecord: String?
    private(set) var serverURL: URL?
    private(set) var version = ""
    private let http = URLSession(configuration: .ephemeral, delegate: NoRedirect(), delegateQueue: nil)

    @discardableResult
    func load(_ url: URL, polling: Bool = false) async -> Bool {
        guard url.scheme == "http", url.host == "127.0.0.1", url.user == nil,
              url.password == nil, url.fragment == nil else {
            status = "Cannot load page. Use a local Trailbook server."
            return false
        }
        // A cancelled sleeper must not supersede the explicit navigation that cancelled it.
        guard !Task.isCancelled else { return false }
        generation += 1
        let requestID = generation
        if !polling {
            observer?.cancel()
            status = "Loading page"
        }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
        authorize(&request)
        if polling { request.setValue("\"" + version + "\"", forHTTPHeaderField: "If-None-Match") }
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue("1", forHTTPHeaderField: "X-Trail-Schema")
        do {
            let (bytes, response) = try await http.bytes(for: request)
            guard response.expectedContentLength <= 2097152 else { throw URLError(.dataLengthExceedsMaximum) }
            var data = Data()
            for try await byte in bytes {
                guard data.count < 2097152 else { throw URLError(.dataLengthExceedsMaximum) }
                data.append(byte)
            }
            guard !Task.isCancelled, requestID == generation else { return false }
            if polling, (response as? HTTPURLResponse)?.statusCode == 304 { return true }
            guard let response = response as? HTTPURLResponse, response.statusCode == 200,
                  response.mimeType == "application/json", data.count <= 2097152,
                  let raw = String(data: data, encoding: .utf8) else { throw URLError(.badServerResponse) }
            if polling && dirty {
                status = feedback["stale"] as? String ?? "Updated elsewhere."
                return false
            }
            let context = dispatch.context!
            context.exception = nil
            let validate = context.objectForKeyedSubscript("TrailRuntime")?.objectForKeyedSubscript("validateResolved")
            guard let value = validate?.call(withArguments: [raw]),
                  context.exception == nil, let app = value.toDictionary() as? Object,
                  install(app) else { throw URLError(.cannotParseResponse) }
            let nextVersion = app["version"] as! String
            let selected = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "selected" }?.value
            if version != nextVersion || selected != draftRecord || live {
                dirty = false
                strings.removeAll()
                flags.removeAll()
                draftRecord = selected
            }
            invalidField = nil
            feedback = app["feedback"] as? Object ?? [:]
            conflictOpen = false
            toastOpen = false
            serverURL = url
            page = app["start"] as! String
            night = app["mode"] as? String == "night"
            version = nextVersion
            live = response.value(forHTTPHeaderField: "X-Trail-Live") == "1"
            if live && !polling { observe(url) }
            status = polling ? feedback["updated"] as? String ?? "Updated" : ""
            return true
        } catch {
            guard !Task.isCancelled, requestID == generation else { return false }
            if live && !polling, let previous = serverURL { observe(previous) }
            status = "Cannot load page. Keeping the previous view."
            return false
        }
    }

    private var observer: Task<Void, Never>?
    private var live = false
    private var dirty = false
    @Published var saving = false

    private func authorize(_ request: inout URLRequest) {
        if let token = ProcessInfo.processInfo.environment["TRAILBOOK_SESSION"] {
            request.setValue("Bearer " + token, forHTTPHeaderField: "Authorization")
        }
    }

    private func observe(_ url: URL) {
        observer?.cancel()
        observer = Task { @MainActor [weak self] in
            while !Task.isCancelled {
                do { try await Task.sleep(for: .seconds(1)) } catch { return }
                guard !Task.isCancelled, let self, self.serverURL == url, self.live else { return }
                if !self.busy && !self.conflictOpen { await self.load(url, polling: true) }
            }
        }
    }

    func editableValues() -> Object {
        var values = Object()
        func visit(_ node: Object) {
            if let field = node["fsds.Field"] as? Object, let props = field["props"] as? Object,
               let name = props["name"] as? String {
                if let value = field["initial"] as? Bool { values[name] = flags[name] ?? value }
                if let value = field["initial"] as? String { values[name] = strings[name] ?? value }
            }
            if let stack = node["fsds.Stack"] as? Object, let props = stack["props"] as? Object,
               let children = props["children"] as? [Object] { children.forEach(visit) }
        }
        if let tree = pages[page] { visit(tree) }
        return values
    }

    func save() async {
        guard let url = serverURL, live, !busy else { return }
        generation += 1
        invalidField = nil
        saving = true
        toastOpen = false
        status = feedback["pending"] as? String ?? "Saving…"
        defer { saving = false }
        var request = URLRequest(url: url, timeoutInterval: 10)
        authorize(&request)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        do {
            request.httpBody = try JSONSerialization.data(withJSONObject: ["version": version, "values": editableValues()])
            let (bytes, response) = try await http.bytes(for: request)
            guard let response = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
            guard [200,409,422].contains(response.statusCode) else { throw URLError(.badServerResponse) }
            var data = Data()
            for try await byte in bytes {
                guard data.count < 4096 else { throw URLError(.dataLengthExceedsMaximum) }
                data.append(byte)
            }
            if response.statusCode == 409 {
                conflictOpen = feedback["dialog"] != nil
                status = feedback["stale"] as? String ?? "Updated elsewhere."
                return
            }
            let result = try JSONDecoder().decode([String:String].self, from: data)
            if response.statusCode == 422 {
                invalidField = result["field"]
                status = result["rule"] == "date" ? "Enter a valid date in YYYY-MM-DD format." : "Check the highlighted field."
                return
            }
            guard let path = result["location"], path.hasPrefix("/"), !path.hasPrefix("//"),
                  let next = URL(string: path, relativeTo: url)?.absoluteURL, next.host == url.host,
                  next.port == url.port, next.scheme == url.scheme else { throw URLError(.badURL) }
            if await load(next) {
                status = (toast?["props"] as? Object)?["title"] as? String ?? "Saved"
                toastOpen = toast != nil
            }
        } catch { status = feedback["failed"] as? String ?? "Save failed. Your edits are still here." }
    }

    private var watcher: Task<Void, Never>?
    private var lastData: Data?
    @Published var status = ""
    @Published var title = ""
    @Published var pages: [String: Object] = [:]
    @Published var page = ""
    @Published private var strings: [String: String] = [:]
    @Published private var flags: [String: Bool] = [:]

    init(_ data: Data) {
        let context = JSContext()!
        context.evaluateScript(String(decoding: section("__trail_js"), as: UTF8.self))
        let create = context.objectForKeyedSubscript("TrailRuntime")!.objectForKeyedSubscript("createRuntime")!
        dispatch = create.call(withArguments: [String(decoding: data, as: UTF8.self)])!
        precondition(apply("read"))
    }

    @discardableResult
    func apply(_ action: String, _ json: String = "") -> Bool {
        dispatch.context.exception = nil
        guard let result = dispatch.call(withArguments: [action, json]),
              dispatch.context.exception == nil, let app = result.toDictionary() as? Object else { return false }
        return install(app)
    }

    private func install(_ app: Object) -> Bool {
        guard let palette = app["themes"] as? [String: [String: String]],
              let geometry = app["layout"] as? [String: NSNumber],
              let artwork = app["artwork"] as? [String: String],
              let title = app["title"] as? String,
              let entries = app["pages"] as? [Object],
              let start = app["start"] as? String else { return false }
        var images: [String: NSImage] = [:]
        for (mode, svg) in artwork {
            guard let image = NSImage(data: Data(svg.utf8)) else { return false }
            images[mode] = image
        }
        layout = geometry.mapValues { CGFloat($0.doubleValue) }
        palettes = palette
        scenes = images
        self.title = title
        pages = Dictionary(uniqueKeysWithValues: entries.map {
            ($0["name"] as! String, $0["tree"] as! Object)
        })
        if pages[page] == nil { page = start }
        return true
    }

    func refresh(_ url: URL) {
        let error = "Cannot load JSON. Keeping the previous view."
        guard let file = try? FileHandle(forReadingFrom: url) else {
            lastData = nil
            status = error
            return
        }
        defer { try? file.close() }
        guard let data = try? file.read(upToCount: 2097153), data.count <= 2097152 else {
            lastData = nil
            status = error
            return
        }
        if data == lastData { return }
        lastData = data
        guard let raw = String(data: data, encoding: .utf8), apply("replace", raw) else {
            status = error
            return
        }
        status = "Watching " + url.lastPathComponent
    }

    func watch(_ url: URL) {
        watcher?.cancel()
        lastData = nil
        refresh(url)
        watcher = Task { @MainActor [weak self] in
            while !Task.isCancelled {
                do { try await Task.sleep(for: .milliseconds(800)) } catch { return }
                self?.refresh(url)
            }
        }
    }

    func navigate(_ name: String) {
        precondition(pages[name] != nil)
        page = name
    }

    private func edited(_ name: String) {
        dirty = live
        if invalidField == name { invalidField = nil }
        if live {
            toastOpen = false
            status = feedback["dirty"] as? String ?? "Unsaved changes"
        }
    }

    func input(_ name: String, _ initial: String = "") -> Binding<String> {
        Binding(get: { self.strings[name] ?? initial }, set: { self.strings[name] = $0; self.edited(name) })
    }

    func toggle(_ name: String, _ initial: Bool) -> Binding<Bool> {
        Binding(get: { self.flags[name] ?? initial }, set: { self.flags[name] = $0; self.edited(name) })
    }
}

struct Tree: View {
    let node: Object
    @ObservedObject var session: Session
    var label: String = ""
    var initial: Any? = nil

    var body: AnyView {
        let (ref, value) = node.first!
        let body = value as! Object
        let props = body["props"] as? Object ?? [:]
        switch ref {
        case "fsds.Stack":
            let children = props["children"] as! [Object]
            let horizontal = (props["variant"] as! String) == "horizontal"
            let frame = body["frame"] as? String
            let surface = frame == "panel" || frame == "sheet"
            let gap: CGFloat = session.size(frame == "group" ? "tight" : horizontal ? "inline" : "gap")
            return AnyView(ViewThatFits(in: .horizontal) {
                Stack(variant: horizontal ? .horizontal : .vertical, spacing: gap) {
                ForEach(children.indices, id: \.self) { i in
                    let child = Tree(node: children[i], session: session)
                    if horizontal {
                        if i == 0 && (frame == "panel" || frame == "bar") {
                            child.frame(maxWidth: .infinity, alignment: .leading)
                        } else {
                            child.fixedSize(horizontal: true, vertical: false)
                        }
                    } else {
                        child.frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
                }
                if horizontal {
                    Stack(variant: .vertical, spacing: gap) {
                        ForEach(children.indices, id: \.self) { i in
                            Tree(node: children[i], session: session).frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                }
            }
            .padding(surface ? session.size("padding") : 0)
            .background(surface ? session.color("surface") : Color.clear)
            .clipShape(RoundedRectangle(cornerRadius: surface ? session.size("radius") : 0)))
        case "app.Panorama":
            return AnyView(Image(nsImage: session.scenes[session.mode]!)
                .resizable().scaledToFill().frame(height: session.size("banner"))
                .frame(maxWidth: .infinity).clipped().clipShape(RoundedRectangle(cornerRadius: session.size("radius")))
                .accessibilityHidden(true))
        case "fsds.Text":
            let variant = props["variant"] as! String
            let size: CGFloat = variant == "headline" ? session.size("headline") : ["sm": session.layout["caption"] ?? 14, "md": session.layout["body"] ?? 16, "xl": 20][props["size"] as! String]!
            return AnyView(DsSwiftUI.Text(
                variant: TextVariant(rawValue: props["variant"] as! String)!,
                size: TextSize(rawValue: props["size"] as! String)!,
                weight: TextWeight(rawValue: props["weight"] as! String)!
            ) {
                SwiftUI.Text(verbatim: props["children"] as! String)
                    .font(.system(size: size, weight: props["weight"] as! String == "semibold" ? .semibold : .regular))
                    .foregroundStyle(session.color(variant == "caption" ? "muted" : "ink"))
                    .fixedSize(horizontal: false, vertical: true)
            })
        case "fsds.Button":
            return AnyView(FsdsButton(
                variant: ButtonVariant(rawValue: props["variant"] as! String)!,
                onTap: { session.activate(body) }
            ) { SwiftUI.Text(verbatim: props["children"] as! String) })
        case "fsds.Field":
            let slots = body["slots"] as! Object
            let title = slots["label"] as! String
            return AnyView(FsdsField {
                SwiftUI.Text(verbatim: title).font(.system(size: 14, weight: .medium))
                    .foregroundStyle(session.color("muted"))
                    .frame(maxWidth: .infinity, alignment: .leading)
            } control: {
                Tree(node: slots["control"] as! Object, session: session, label: title, initial: body["initial"])
                    .frame(maxWidth: .infinity, alignment: .leading)
            })
        case "fsds.Input":
            let invalid = session.invalidField == props["name"] as? String
            return AnyView(Input(value: session.input(props["name"] as! String, initial as? String ?? ""),
                                 placeholder: props["placeholder"] as? String).accessibilityLabel(label)
                .accessibilityHint(invalid ? session.status : "")
                .overlay { if invalid { RoundedRectangle(cornerRadius: 4).stroke(.red, lineWidth: 2) } })
        case "fsds.Switch":
            return AnyView(Switch(checked: session.toggle(props["name"] as! String, initial as? Bool ?? props["defaultChecked"] as! Bool),
                                  name: props["name"] as? String, accessibilityLabel: label))
        case "fsds.Progress":
            let label = props["label"] as! String
            return AnyView(DsSwiftUI.Progress(value: props["value"] as? Double, label: label).accessibilityLabel(label))
        case "fsds.Divider":
            return AnyView(DsSwiftUI.FsdsDivider())
        default:
            preconditionFailure("Unsupported node \(ref)")
        }
    }
}

struct ConflictSheet: View {
    @ObservedObject var session: Session

    var body: some View {
        if session.conflictOpen, let tree = session.feedback["dialog"] as? Object,
           let dialog = tree["fsds.Dialog"] as? Object {
            let props = dialog["props"] as! Object
            let slots = dialog["slots"] as! Object
            let text = (props["children"] as! Object)["fsds.Text"] as! Object
            DsSwiftUI.Dialog(closeLabel: props["closeLabel"] as! String, defaultOpen: props["open"] as! Bool,
                onOpenChange: { if !$0 { session.conflictOpen = false } },
                dismissible: props["dismissible"] as! Bool,
                title: { SwiftUI.Text(verbatim: slots["title"] as! String).font(.headline) },
                bodyContent: {
                    SwiftUI.Text(verbatim: (text["props"] as! Object)["children"] as! String)
                        .frame(width: 340).fixedSize(horizontal: false, vertical: true)
                },
                footer: { Tree(node: slots["footer"] as! Object, session: session) })
                .environment(\.fsdsTheme, session.confirmationTheme)
        }
    }
}

struct PageView: View {
    @ObservedObject var session: Session
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            if session.toastOpen {
                DsSwiftUI.Toast(open: $session.toastOpen, title: { SwiftUI.Text(verbatim: session.status) })
                    .task {
                        try? await Task.sleep(for: .seconds(3))
                        if !Task.isCancelled { session.toastOpen = false }
                    }
            } else if !session.status.isEmpty {
                SwiftUI.Text(verbatim: session.status).font(.system(size: 14)).foregroundStyle(session.color("muted"))
            }
            Tree(node: session.pages[session.page]!, session: session).disabled(session.busy)

        }
            .padding(session.size("inset")).frame(maxWidth: session.size("width")).frame(maxWidth: .infinity)
            .background(session.color("paper"))
            .foregroundStyle(session.color("ink"))
            .environment(\.fsdsTheme, session.theme)
            .environment(\.colorScheme, session.night ? .dark : .light)
            .tint(session.color("accent"))
            .onChange(of: session.status) { _, message in
                if !message.isEmpty {
                    Task { @MainActor in
                        await Task.yield()
                        NSAccessibility.post(element: NSApp as Any, notification: .announcementRequested,
                            userInfo: [.announcement: message, .priority: NSAccessibilityPriorityLevel.medium.rawValue])
                    }
                }
            }
    }
}

@main struct Trailbook: App {
    @StateObject private var session: Session

    init() {
        let data = try! (section("__app_json") as NSData).decompressed(using: .zlib) as Data
        let model = Session(data)
        if CommandLine.arguments.contains("--smoke") {
            let digest = SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
            precondition(digest == CommandLine.arguments.last)
            let start = model.page
            func visit(_ node: Object) {
                let (ref, raw) = node.first!
                let body = raw as! Object
                let props = body["props"] as? Object ?? [:]
                switch ref {
                case "fsds.Stack":
                    for child in props["children"] as! [Object] { visit(child) }
                case "fsds.Field":
                    visit((body["slots"] as! Object)["control"] as! Object)
                case "fsds.Button":
                    if let action = body["action"] as? String, action != "theme" { return }
                    let mode = model.night
                    model.activate(body)
                    if body["action"] != nil {
                        precondition(model.night != mode)
                        model.activate(body)
                    } else {
                        precondition(model.page == body["goto"] as! String)
                        for (key, value) in body["set"] as? [String: String] ?? [:] {
                            precondition(model.input(key).wrappedValue == value)
                        }
                    }
                case "fsds.Input":
                    let name = props["name"] as! String
                    model.input(name).wrappedValue = name
                    model.navigate(start)
                    precondition(model.input(name).wrappedValue == name)
                case "fsds.Switch":
                    let name = props["name"] as! String
                    let initial = props["defaultChecked"] as! Bool
                    model.toggle(name, initial).wrappedValue = !initial
                    model.navigate(start)
                    precondition(model.toggle(name, initial).wrappedValue != initial)
                default: break
                }
            }
            func capture(_ name: String) {
                let host = NSHostingView(rootView: PageView(session: model).frame(width: 640))
                host.frame.size = host.fittingSize
                host.layoutSubtreeIfNeeded()
                precondition(host.bounds.height > 0)
                print(name, host.bounds.size)
                if let path = ProcessInfo.processInfo.environment["TRAILBOOK_CAPTURE"] {
                    let file = URL(fileURLWithPath: path).appendingPathComponent(model.mode + "-" + name + ".png")
                    let bitmap = host.bitmapImageRepForCachingDisplay(in: host.bounds)!
                    host.cacheDisplay(in: host.bounds, to: bitmap)
                    try! bitmap.representation(using: .png, properties: [:])!.write(to: file)
                }
            }
            for dark in [false, true] {
                model.night = dark
                for name in model.pages.keys.sorted() {
                    model.navigate(name)
                    let tree = model.pages[name]!
                    capture(name)
                    visit(tree)
                }
                model.navigate(start)
                precondition(model.apply("sort"))
                capture("sorted")
                precondition(model.apply("filter"))
                capture("filtered")
                precondition(model.apply("reset"))
            }
            print(model.title, digest)
            exit(0)
        }
        for option in ["--server", "--server-smoke"] {
            if let index = CommandLine.arguments.firstIndex(of: option), index + 1 < CommandLine.arguments.count {
                let target = CommandLine.arguments[index + 1]
                Task { @MainActor in
                    guard let url = URL(string: target), await model.load(url) else {
                        print("server rejected", model.status)
                        if option == "--server-smoke" { exit(1) }
                        return
                    }
                    if option == "--server-smoke" {
                        if let key = ProcessInfo.processInfo.environment["TRAILBOOK_PROBE_DRAFT"] {
                            model.input(key).wrappedValue = "Native draft"
                            print("draft ready")
                            fflush(stdout)
                            for _ in 0..<100 where !model.status.hasPrefix("Updated elsewhere") {
                                try? await Task.sleep(for: .milliseconds(150))
                            }
                            guard model.status.hasPrefix("Updated elsewhere"),
                                  model.editableValues()[key] as? String == "Native draft" else { exit(4) }
                            await model.save()
                            guard model.conflictOpen, model.status.hasPrefix("Updated elsewhere"),
                                  model.editableValues()[key] as? String == "Native draft" else { exit(5) }
                            for _ in 0..<30 where NSApp.windows.allSatisfy({ $0.attachedSheet == nil }) {
                                try? await Task.sleep(for: .milliseconds(100))
                            }
                            guard let sheet = NSApp.windows.compactMap({ $0.attachedSheet }).first,
                                  let panel = sheet.contentView else { print("No attached sheet"); exit(6) }
                            try? await Task.sleep(for: .milliseconds(400))
                            let image = panel.bitmapImageRepForCachingDisplay(in: panel.bounds)!
                            panel.cacheDisplay(in: panel.bounds, to: image)
                            if let path = ProcessInfo.processInfo.environment["TRAILBOOK_CAPTURE"] {
                                let file = URL(fileURLWithPath: path).appendingPathComponent("native-sheet.png")
                                try! image.representation(using: .png, properties: [:])!.write(to: file)
                            }
                            print("retained native draft", panel.bounds.size)
                            fflush(stdout)
                        } else if let key = ProcessInfo.processInfo.environment["TRAILBOOK_PROBE_FIELD"] {
                            let before = model.version
                            print("watching", before)
                            fflush(stdout)
                            for _ in 0..<100 where before == model.version { try? await Task.sleep(for: .milliseconds(150)) }
                            guard model.version != before, let received = model.editableValues()[key] as? String else { exit(2) }
                            print("observed", received)
                            model.input(key).wrappedValue = received + " via native"
                            await model.save()
                            guard model.status == "Saved" else { print(model.status); exit(3) }
                        }
                        let width = Double(ProcessInfo.processInfo.environment["TRAILBOOK_WIDTH"] ?? "") ?? 640
                        let host = NSHostingView(rootView: PageView(session: model).frame(width: width))
                        host.frame.size = host.fittingSize
                        host.layoutSubtreeIfNeeded()
                        precondition(host.bounds.height > 0)
                        let bitmap = host.bitmapImageRepForCachingDisplay(in: host.bounds)!
                        host.cacheDisplay(in: host.bounds, to: bitmap)
                        if let path = ProcessInfo.processInfo.environment["TRAILBOOK_CAPTURE"] {
                            let file = URL(fileURLWithPath: path).appendingPathComponent("native-server.png")
                            try! bitmap.representation(using: .png, properties: [:])!.write(to: file)
                        }
                        if let key = ProcessInfo.processInfo.environment["TRAILBOOK_PROBE_DRAFT"] {
                            let before = model.version
                            model.activate(["action":"reload"])
                            guard model.loading else { exit(11) }
                            let loading = model.remoteTask
                            try? await Task.sleep(for: .milliseconds(250))
                            model.activate(["action":"save"])
                            await loading?.value
                            await model.remoteTask?.value
                            print("after overlapping save", model.status)
                            guard !model.busy, model.status.hasPrefix("Cannot load page"), model.version == before else { exit(8) }
                            for _ in 0..<60 where !model.status.hasPrefix("Updated elsewhere") {
                                try? await Task.sleep(for: .milliseconds(100))
                            }
                            guard model.status.hasPrefix("Updated elsewhere"),
                                  model.editableValues()[key] as? String == "Native draft" else { exit(9) }
                            print("recovered poll with draft")
                            await model.save()
                            guard model.conflictOpen else { exit(10) }
                            model.activate(["action":"reload"])
                            await model.remoteTask?.value
                            guard before != model.version, !model.conflictOpen,
                                let received = model.editableValues()[key] as? String, received != "Native draft" else { exit(7) }
                            print("reloaded",received)
                        }
                        print("server", model.title, model.page, model.version, model.mode, host.bounds.size)
                        print(String(data: try! JSONSerialization.data(withJSONObject: model.pages[model.page]!, options: [.sortedKeys]), encoding: .utf8)!)
                        exit(0)
                    }
                }
            }
        }
        if let index = CommandLine.arguments.firstIndex(of: "--watch"), index + 1 < CommandLine.arguments.count {
            model.watch(URL(fileURLWithPath: CommandLine.arguments[index + 1]))
        }
        _session = StateObject(wrappedValue: model)
    }

    var body: some Scene {
        Window(session.title, id: "application") {
            ScrollView {
                PageView(session: session)
            }.id(session.page).frame(minWidth: 320, minHeight: 500)
                .background(session.color("paper"))
                .preferredColorScheme(session.night ? .dark : .light)
                .background {
                    ConflictSheet(session: session)
                }
        }.defaultSize(width: 640, height: 830)
    }
}
