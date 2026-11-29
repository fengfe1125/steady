import Foundation
import Testing
@testable import SteadyCore

struct ActionLibraryTests {
    private static let repo = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()

    @Test func chestLibraryLoadsAllApprovedMoves() throws {
        let rows = try ActionLibrary.entries(part: "chest")
        #expect(rows.count == 280)
        #expect(Set(rows.map(\.id)).count == rows.count)
        let groups = try ActionLibrary.groups(part: "chest")
        #expect(groups.map(\.title) == ["俯卧撑", "其他徒手", "哑铃与壶铃", "杠铃", "器械与绳索", "弹力带与悬挂带", "球与小器材", "拉伸放松"])
        #expect(groups.reduce(0) { $0 + $1.entries.count } == rows.count)
    }

    @Test func backLibraryLoadsAllApprovedMoves() throws {
        let rows = try ActionLibrary.entries(part: "back")
        let reviews = try JSONSerialization.jsonObject(with: Data(contentsOf: Self.repo.appendingPathComponent("tools/action-library/reviews/back.json"))) as! [String: [String: Any]]
        #expect(rows.count == reviews.values.filter { $0["status"] as? String == "approved" }.count)
        #expect(Set(rows.map(\.id)).count == rows.count)
        #expect(Set(rows.map(\.id)).isDisjoint(with: try ActionLibrary.entries(part: "chest").map(\.id)), "icon names are keyed by source ID")
        let groups = try ActionLibrary.groups(part: "back")
        #expect(groups.first?.title == "引体与悬垂")
        #expect(groups.reduce(0) { $0 + $1.entries.count } == rows.count)
        #expect(ActionLibrary.title(part: "back") == "背部")
    }

    @Test(arguments: ActionLibrary.parts)
    func everyPageUsesTheBundledRuntimeAndNeverCitesTheSourceVideo(part: String) throws {
        for row in try ActionLibrary.entries(part: part) {
            let url = try #require(row.artworkURL, "\(row.id) has no page")
            #expect(try TrainingArtworkDocument.usesBundledAnatomy(at: url), "\(row.id)")
            let html = try String(contentsOf: url, encoding: .utf8)
            #expect(!html.contains("原片") && !html.contains("视频") && !html.contains("Keep") && !html.contains("sourceSeconds"), "\(row.id) mentions the source video")
            #expect(row.animation.steps.allSatisfy { $0.startSeconds <= $0.endSeconds && $0.endSeconds <= row.animation.durationSeconds + 0.001 }, "\(row.id)")
        }
    }

    @Test(arguments: ActionLibrary.parts)
    func everyMoveHasLightAndDarkIcons(part: String) throws {
        let icons = Self.repo.appendingPathComponent("Steady/Assets.xcassets/ActionLibraryIcons")
        for row in try ActionLibrary.entries(part: part) {
            let set = icons.appendingPathComponent("\(row.iconName).imageset")
            for name in ["light.png", "dark.png", "Contents.json"] {
                #expect(FileManager.default.fileExists(atPath: set.appendingPathComponent(name).path), "\(row.iconName)/\(name)")
            }
        }
    }

    @Test func unknownPartsAreRejected() {
        #expect(throws: TrainingCollectionLoadError.self) { try ActionLibrary.entries(part: "../chest") }
    }
}
