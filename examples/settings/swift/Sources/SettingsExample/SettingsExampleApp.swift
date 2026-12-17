// Settings example — swift lane.
//
// Realizes the framework-neutral examples/settings/spec.md against the
// generated DsSwiftUI package. Only the Switch component exists on this
// target today (native-collapse path), so the Preferences section is the
// fully realized region; every other region is composed from plain SwiftUI
// and marked `NOT FSDS` so the partial-realization boundary is visible in
// source. See README.md for the claim/non-claim ledger.

import SwiftUI
import DsSwiftUI

@main
struct SettingsExampleApp: App {
    var body: some Scene {
        WindowGroup {
            SettingsView()
                // Graph-derived semantic defaults: component slots resolve
                // through the ref arm, so FSDS components paint graph colors
                // and respond to theme overrides (FEAT-SWIFTUI-SEMANTIC-DEFAULTS-01).
                .environment(\.fsdsTheme, FsdsTheme(tokens: FsdsSemanticDefaults.light))
        }
    }
}

struct SettingsView: View {
    // Channel-shaped consumer state (contract: controlled `checked` +
    // `onChange`). DsSwiftUI.Switch accepts a Binding — the controlled form.
    @State private var darkMode = false
    @State private var emailNotifications = true
    @State private var displayName = "Ada Lovelace"
    @State private var email = "ada@example.com"
    @State private var confirmOpen = false

    var body: some View {
        ScrollView {
            VStack(spacing: 24) {
                profileSection
                preferencesSection
                dangerZoneSection
            }
            .padding(24)
            .frame(maxWidth: 560, alignment: .leading)
        }
    }

    private var profileSection: some View {
        Card {
            Text("Profile").font(.headline)
        } content: {
            // FSDS: FsdsField (named-slot composer; `Field` is reserved
            // by the SwiftUI table) hosting the FSDS value-channel text
            // control Input (controlled Binding + onChange through the
            // controllable-state projection).
            FsdsField {
                Text("Display name")
            } control: {
                Input(value: $displayName, onChange: { _ in })
            }
            FsdsField {
                Text("Email")
            } control: {
                Input(
                    value: $email,
                    placeholder: "ada@example.com"
                )
            }
        } footer: {
            // FSDS: emitted through the multi-part action path. The export
            // is FsdsButton — SwiftUI reserves the Button type name.
            FsdsButton(
                variant: .primary,
                onTap: { print("save profile: \(displayName) <\(email)>") }
            ) {
                Text("Save profile")
            }
        }
    }

    /// Fully realized region: every switch row is the FSDS `Switch` from
    /// `import DsSwiftUI`, driven through its controlled channel, and row
    /// layout composes the FSDS `Stack` primitive (the spec mandates Stack
    /// for all multi-child layout).
    private var preferencesSection: some View {
        Card {
            Text("Preferences").font(.headline)
        } content: {
            Stack(variant: .horizontal) {
                Text("Dark mode")
                Spacer()
                Switch(
                    checked: $darkMode,
                    onChange: { value in print("dark mode:", value) }
                )
            }
            Stack(variant: .horizontal) {
                // FSDS: anchored-tooltip surface — hover the label to see
                // the spec's tooltip content in a token-styled popover.
                Tooltip(placement: .bottom) {
                    Text("Email notifications")
                } content: {
                    Text("Product announcements and security alerts only.")
                }
                Spacer()
                Switch(
                    checked: $emailNotifications,
                    onChange: { value in print("email notifications:", value) }
                )
            }
        }
    }

    private var dangerZoneSection: some View {
        Group {
        Card {
            Text("Danger zone").font(.headline)
        } content: {
            Text("Permanently delete your account. This cannot be undone.")
            // FSDS: destructive action through the multi-part FsdsButton,
            // opening the FSDS centered-modal surface Dialog. Native sheet
            // dismissal (Esc/overlay click) drives onOpenChange.
            FsdsButton(
                variant: .destructive,
                onTap: { confirmOpen = true }
            ) {
                Text("Delete account")
            }
        }
        Dialog(closeLabel: "Close dialog", open: $confirmOpen, title: { Text("Delete account?") }, bodyContent: { Text("This action cannot be undone.") }, footer: {
                FsdsButton(
                    variant: .destructive,
                    onTap: {
                        print("account deleted (no-op)")
                        confirmOpen = false
                    }
                ) {
                    Text("Confirm deletion")
                }
            })
        }
    }
}
