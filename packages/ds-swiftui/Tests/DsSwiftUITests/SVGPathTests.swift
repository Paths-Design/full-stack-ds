import XCTest
import SwiftUI
@testable import DsSwiftUI

final class GlyphTests: XCTestCase {
    // Synthetic paths exercise arcs, horizontal/vertical commands and multiple subpaths.
    let parserPaths: [(String, CGFloat)] = [
        ("M10 4A6 6 0 1 1 10 16A6 6 0 1 1 10 4", 1.5),
        ("M4 6H18V20L4 6", 1.5),
        ("M1 2L4 6M8 3L11 7M14 4L17 8", 1.5),
    ]

    func testSyntheticPathsParseWithCorrectBounds() {
        for (d, _) in parserPaths {
            let path = SVGPath.parse(d)
            let bounds = path.boundingRect
            XCTAssertFalse(bounds.isEmpty, "path for \(d) should not be empty")
            XCTAssertGreaterThanOrEqual(bounds.minX, -1, "within viewBox tolerance")
            XCTAssertLessThanOrEqual(bounds.maxX, 25, "within viewBox tolerance")
            XCTAssertGreaterThanOrEqual(bounds.minY, -1)
            XCTAssertLessThanOrEqual(bounds.maxY, 25)
        }
    }

    func testCircleArcClosesBackOnStart() {
        // Two half arcs return the pen to the synthetic start point (10,4).
        let path = SVGPath.parse("M10 4A6 6 0 1 1 10 16A6 6 0 1 1 10 4")
        let bounds = path.boundingRect
        XCTAssertEqual(bounds.width, 12, accuracy: 0.35, "6pt radius circle ⇒ ~12 wide")
        XCTAssertEqual(bounds.height, 12, accuracy: 0.35, "6pt radius circle ⇒ ~12 tall")
        XCTAssertEqual(bounds.midX, 10, accuracy: 0.2)
        XCTAssertEqual(bounds.midY, 10, accuracy: 0.2)
    }

    func testRelativeAndHorizontalVerticalForms() {
        let path = SVGPath.parse("m2 2h4v4h-4z")
        let b = path.boundingRect
        XCTAssertEqual(b.width, 4, accuracy: 0.001)
        XCTAssertEqual(b.height, 4, accuracy: 0.001)
    }
}

final class GlyphCatalogTests: XCTestCase {
    func testCatalogContainsCheckWithBothGrids() {
        let grids = GlyphCatalog.variants["check"]?.keys.sorted()
        XCTAssertEqual(grids, [16, 24])
        let variant = GlyphCatalog.variants["check"]?[24]
        XCTAssertEqual(variant?.viewBox, 24)
        XCTAssertEqual(variant?.paths.count, 1)
    }

    func testDecorativeDefaultsCarryCatalogSemantics() {
        // decorativeDefault: true is the corpus convention — spot-check a
        // known glyph and the flag's existence as a set.
        XCTAssertTrue(GlyphCatalog.decorativeDefaults.contains("check"))
        XCTAssertFalse(GlyphCatalog.decorativeDefaults.isEmpty)
    }
}
