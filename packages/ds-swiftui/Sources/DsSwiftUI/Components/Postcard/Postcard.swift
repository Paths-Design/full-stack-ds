// @generated:start imports
import SwiftUI
// @generated:end

// @generated:start types

// @generated:end

// @generated:start component
/// Token scope data for Postcard (ir.tokenScopes → RN normal form: data consumed through FsdsTheme at render, never resolved constants). A caseless enum namespace because generic types cannot hold static stored properties.
enum PostcardTokens {
    public static let scopes: FsdsComponentTokenScopes = [
        "root": [
            "box-model.padding-block-start": FsdsComponentTokenDefinition(cssVar: "--fsds-box-model-padding-block-start", name: "box-model.padding-block-start", ref: "semantic.surface.size.padding-block", fallback: .string("16px")),
            "box-model.padding-inline-start": FsdsComponentTokenDefinition(cssVar: "--fsds-box-model-padding-inline-start", name: "box-model.padding-inline-start", ref: "semantic.surface.size.padding-inline", fallback: .string("16px")),
            "box-model.gap": FsdsComponentTokenDefinition(cssVar: "--fsds-box-model-gap", name: "box-model.gap", ref: "semantic.surface.size.gap", fallback: .string("8px")),
            "box-model.min-height": FsdsComponentTokenDefinition(cssVar: "--fsds-box-model-min-height", name: "box-model.min-height", literal: .string("0")),
            "postcard.color.background.default": FsdsComponentTokenDefinition(cssVar: "--fsds-postcard-color-background-default", name: "postcard.color.background.default", ref: "semantic.color.background.primary", fallback: .adaptive(light: "#ffffff", dark: "#000000")),
            "postcard.color.border.default": FsdsComponentTokenDefinition(cssVar: "--fsds-postcard-color-border-default", name: "postcard.color.border.default", ref: "semantic.surface.border.subtle", fallback: .adaptive(light: "#d0d0d0", dark: "#474647")),
            "postcard.color.foreground.primary": FsdsComponentTokenDefinition(cssVar: "--fsds-postcard-color-foreground-primary", name: "postcard.color.foreground.primary", ref: "semantic.color.foreground.primary", fallback: .adaptive(light: "#141414", dark: "#fafafa")),
            "postcard.size.radius": FsdsComponentTokenDefinition(cssVar: "--fsds-postcard-size-radius", name: "postcard.size.radius", ref: "semantic.shape.control.radius.default", fallback: .string("6px")),
            "postcard.size.border": FsdsComponentTokenDefinition(cssVar: "--fsds-postcard-size-border", name: "postcard.size.border", ref: "semantic.shape.control.border.defaultWidth", fallback: .string("1px")),
        ],
        "part_handle": [
            "postcard.color.foreground.primary": FsdsComponentTokenDefinition(cssVar: "--fsds-postcard-color-foreground-primary", name: "postcard.color.foreground.primary", ref: "semantic.color.foreground.secondary", fallback: .adaptive(light: "#474647", dark: "#a0a0a1")),
        ],
        "part_timestamp": [
            "postcard.color.foreground.primary": FsdsComponentTokenDefinition(cssVar: "--fsds-postcard-color-foreground-primary", name: "postcard.color.foreground.primary", ref: "semantic.color.foreground.secondary", fallback: .adaptive(light: "#474647", dark: "#a0a0a1")),
        ],
        "part_stat": [
            "postcard.color.foreground.primary": FsdsComponentTokenDefinition(cssVar: "--fsds-postcard-color-foreground-primary", name: "postcard.color.foreground.primary", ref: "semantic.color.foreground.secondary", fallback: .adaptive(light: "#474647", dark: "#a0a0a1")),
        ],
    ]
}
enum PostcardNativeTextRules {
    static let rules: [FsdsNativeTextRule] = [
        .init(part: "root", predicates: [], declarations: [.init(property: "postcard.color.foreground.primary", value: "#141414", token: "semantic.color.foreground.primary"), .init(property: "postcard.typography.content.fontSize", value: "16px", token: "semantic.typography.body.02")]),
        .init(part: "root", predicates: [], declarations: [.init(property: "color", value: "#141414", token: "postcard.color.foreground.primary", designSlot: "postcard.design.root.foreground.color")]),
        .init(part: "content", predicates: [], declarations: [.init(property: "color", value: "#141414", token: "postcard.color.foreground.primary", designSlot: "postcard.design.content.foreground.color"), .init(property: "font-size", value: "16px", token: "postcard.typography.content.fontSize", designSlot: "postcard.design.content.typography.size")]),
    ]
    static let omissions: [String] = []
}

/// Emitted through the static-content path: passive article root with a single consumer content region.
public struct Postcard<Content: View>: View {
    private let `repostsLabel`: String
    private let `repliesLabel`: String
    private let `likesLabel`: String
    private let `postLabel`: String
    private var fsdsScopes: FsdsComponentTokenScopes {
        PostcardTokens.scopes
    }
    private let `authorName`: String
    private let `authorHandle`: String
    private let `timestamp`: String
    private let `statsLikes`: String
    private let `statsReplies`: String
    private let `statsReposts`: String
    private let content: Content
    @Environment(\.fsdsTheme) private var fsdsTheme
    private var nativeTextStyle: FsdsResolvedNativeTextStyle {
        var values: [String: String] = [:]
        do {
            return try resolveFsdsNativeTextStyle(PostcardNativeTextRules.rules, theme: fsdsTheme, variants: values, part: "content")
        } catch {
            preconditionFailure(String(describing: error))
        }
    }

    public init(
        `repostsLabel`: String,
        `repliesLabel`: String,
        `likesLabel`: String,
        `postLabel`: String,
        `authorName`: String = "",
        `authorHandle`: String = "",
        `timestamp`: String = "",
        `statsLikes`: String = "",
        `statsReplies`: String = "",
        `statsReposts`: String = "",
        @ViewBuilder content: () -> Content
    ) {
        self.`repostsLabel` = `repostsLabel`
        self.`repliesLabel` = `repliesLabel`
        self.`likesLabel` = `likesLabel`
        self.`postLabel` = `postLabel`
        self.`authorName` = `authorName`
        self.`authorHandle` = `authorHandle`
        self.`timestamp` = `timestamp`
        self.`statsLikes` = `statsLikes`
        self.`statsReplies` = `statsReplies`
        self.`statsReposts` = `statsReposts`
        self.content = content()
    }

    private var layered: [String: FsdsTokenValue?] {
        resolveFsdsLayeredTokens(
            fsdsScopes,
            fsdsTheme,
            layers: ["root"]
        )
    }

    private func colorSlot(_ suffix: String) -> Color? {
        layered.first { $0.key.hasSuffix(suffix) }?.value?.color
    }

    private func pxSlot(_ suffix: String) -> CGFloat? {
        layered.first { $0.key.hasSuffix(suffix) }?.value?.px
    }

    private var background: Color { colorSlot("color.background.default") ?? .accentColor }
    private var foreground: Color { colorSlot("color.foreground.primary") ?? .primary }
    private var borderColor: Color { colorSlot("color.border.default") ?? .clear }
    private var borderWidth: CGFloat { pxSlot("size.border") ?? 0 }
    private var radius: CGFloat { pxSlot("size.radius") ?? 0 }
    private var blockPadding: CGFloat { pxSlot("padding-block-start") ?? 0 }
    private var inlinePadding: CGFloat { pxSlot("padding-inline-start") ?? 0 }
    private var gap: CGFloat { pxSlot("box-model.gap") ?? 0 }
    private var minHeight: CGFloat { pxSlot("min-height") ?? 0 }

    public var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            SwiftUI.Text(verbatim: `authorName`)
            SwiftUI.Text(verbatim: `authorHandle`)
            SwiftUI.Text(verbatim: `timestamp`)
            content
            SwiftUI.Text(verbatim: FsdsMessages.format(`likesLabel`, ["count": `statsLikes`]))
            SwiftUI.Text(verbatim: FsdsMessages.format(`repliesLabel`, ["count": `statsReplies`]))
            SwiftUI.Text(verbatim: FsdsMessages.format(`repostsLabel`, ["count": `statsReposts`]))
        }
            .accessibilityElement(children: .contain)
            .accessibilityLabel(SwiftUI.Text(verbatim: FsdsMessages.format(`postLabel`, ["name": `authorName`])))
            .font(nativeTextStyle.fontSize.map { Font.system(size: $0) })
            .fontWeight(nativeTextStyle.fontWeight)
            .padding(.vertical, blockPadding)
            .padding(.horizontal, inlinePadding)
            .background(background)
            .clipShape(RoundedRectangle(cornerRadius: radius, style: .continuous))
            .foregroundStyle(nativeTextStyle.color ?? foreground)
    }
}
// @generated:end
