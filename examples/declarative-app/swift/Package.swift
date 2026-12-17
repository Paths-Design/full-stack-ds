// swift-tools-version:6.0
import PackageDescription

let package = Package(
    name: "declarative-app-swift",
    platforms: [.macOS(.v14)],
    dependencies: [.package(path: "../../../packages/ds-swiftui")],
    targets: [
        .executableTarget(name: "Trailbook", dependencies: [
            .product(name: "DsSwiftUI", package: "ds-swiftui")
        ])
    ]
)
