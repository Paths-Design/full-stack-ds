import AppKit
import CryptoKit
import DsSwiftUI
import Foundation
import MachO
import SwiftUI

typealias Object = [String: Any]

// The build validates the closed node vocabulary before linking this section.
func embeddedDocument() -> Data {
    let header = UnsafeRawPointer(_dyld_get_image_header(0)!).assumingMemoryBound(to: mach_header_64.self)
    var size: UInt = 0
    let bytes = getsectiondata(header, "__TEXT", "__app_json", &size)!
    return try! (NSData(bytes: bytes, length: Int(size))).decompressed(using: .zlib) as Data
}

@MainActor final class Session: ObservableObject {
    let layout: [String: CGFloat]
    func size(_ key: String) -> CGFloat { layout[key]! }
    let palettes: [String: [String: String]]
    let scenes: [String: NSImage]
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

    func activate(_ body: Object) {
        if body["action"] as? String == "theme" { night.toggle(); return }
        for (key, value) in body["set"] as? [String: String] ?? [:] { strings[key] = value }
        navigate(body["goto"] as! String)
    }

    let title: String
    let pages: [String: Object]
    @Published var page: String
    @Published private var strings: [String: String] = [:]
    @Published private var flags: [String: Bool] = [:]

    init(_ data: Data) {
        let app = try! JSONSerialization.jsonObject(with: data) as! Object
        layout = (app["layout"] as! [String: Int]).mapValues { CGFloat($0) }
        palettes = app["themes"] as! [String: [String: String]]
        scenes = (app["artwork"] as! [String: String]).mapValues {
            NSImage(data: Data(base64Encoded: $0)!)!
        }
        title = app["title"] as! String
        page = app["start"] as! String
        pages = Dictionary(uniqueKeysWithValues: (app["pages"] as! [Object]).map {
            ($0["name"] as! String, $0["tree"] as! Object)
        })
    }

    func navigate(_ name: String) {
        precondition(pages[name] != nil)
        page = name
    }

    func input(_ name: String) -> Binding<String> {
        Binding(get: { self.strings[name] ?? "" }, set: { self.strings[name] = $0 })
    }

    func toggle(_ name: String, _ initial: Bool) -> Binding<Bool> {
        Binding(get: { self.flags[name] ?? initial }, set: { self.flags[name] = $0 })
    }
}

struct Tree: View {
    let node: Object
    @ObservedObject var session: Session
    var label: String = ""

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
            return AnyView(Stack(variant: horizontal ? .horizontal : .vertical, spacing: gap) {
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
            let size: CGFloat = variant == "headline" ? session.size("headline") : ["sm": 14, "md": 16, "xl": 20][props["size"] as! String]!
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
                Tree(node: slots["control"] as! Object, session: session, label: title)
                    .frame(maxWidth: .infinity, alignment: .leading)
            })
        case "fsds.Input":
            return AnyView(Input(value: session.input(props["name"] as! String),
                                 placeholder: props["placeholder"] as? String).accessibilityLabel(label))
        case "fsds.Switch":
            return AnyView(Switch(checked: session.toggle(props["name"] as! String, props["defaultChecked"] as! Bool),
                                  name: props["name"] as? String, accessibilityLabel: label))
        case "fsds.Divider":
            return AnyView(DsSwiftUI.FsdsDivider())
        default:
            preconditionFailure("Unsupported node \(ref)")
        }
    }
}

struct PageView: View {
    @ObservedObject var session: Session
    var body: some View {
        Tree(node: session.pages[session.page]!, session: session)
            .padding(session.size("inset")).frame(maxWidth: session.size("width")).frame(maxWidth: .infinity)
            .background(session.color("paper"))
            .foregroundStyle(session.color("ink"))
            .environment(\.fsdsTheme, session.theme)
            .environment(\.colorScheme, session.night ? .dark : .light)
            .tint(session.color("accent"))
    }
}

@main struct Trailbook: App {
    @StateObject private var session: Session

    init() {
        let data = embeddedDocument()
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
            for dark in [false, true] {
                model.night = dark
                for name in model.pages.keys.sorted() {
                    model.navigate(name)
                    let tree = model.pages[name]!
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
                    visit(tree)
                }
            }
            print(model.title, digest)
            exit(0)
        }
        _session = StateObject(wrappedValue: model)
    }

    var body: some Scene {
        Window(session.title, id: "application") {
            ScrollView {
                PageView(session: session)
            }.id(session.page).frame(minWidth: 480, minHeight: 500)
                .background(session.color("paper"))
                .preferredColorScheme(session.night ? .dark : .light)
        }.defaultSize(width: 640, height: 830)
    }
}
