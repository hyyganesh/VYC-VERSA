import WidgetKit
import SwiftUI
import AppIntents

@available(iOS 16.0, *)
struct VycQuickOpenIntent: AppIntent {
    static var title: LocalizedStringResource = "Open Vyc Versa"
    @Parameter(title: "Tool ID")
    var toolId: String

    init() {
        self.toolId = "todo-list"
    }

    init(toolId: String) {
        self.toolId = toolId
    }

    func perform() async throws -> some IntentResult {
        return .result()
    }
}

struct VycWidgetEntry: TimelineEntry {
    let date: Date
    let pendingTasks: Int
    let timerLabel: String
}

struct VycWidgetProvider: TimelineProvider {
    func placeholder(in context: Context) -> VycWidgetEntry {
        VycWidgetEntry(date: Date(), pendingTasks: 3, timerLabel: "25:00 Focus")
    }

    func getSnapshot(in context: Context, completion: @escaping (VycWidgetEntry) -> Void) {
        completion(VycWidgetEntry(date: Date(), pendingTasks: 0, timerLabel: "Ready"))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<VycWidgetEntry>) -> Void) {
        let entry = VycWidgetEntry(date: Date(), pendingTasks: 0, timerLabel: "Ready")
        let nextUpdate = Calendar.current.date(byAdding: .minute, value: 15, to: Date()) ?? Date()
        completion(Timeline(entries: [entry], policy: .after(nextUpdate)))
    }
}

struct VycWidgetView: View {
    var entry: VycWidgetProvider.Entry

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("VYC VERSA")
                .font(.caption2)
                .foregroundColor(.secondary)
            Text(entry.timerLabel)
                .font(.headline)
            Text("\(entry.pendingTasks) pending tasks")
                .font(.caption)
                .foregroundColor(.secondary)
        }
        .padding()
    }
}

@main
struct VycVersaWidgets: WidgetBundle {
    var body: some Widget {
        VycSummaryWidget()
    }
}

struct VycSummaryWidget: Widget {
    let kind: String = "VycSummaryWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: VycWidgetProvider()) { entry in
            VycWidgetView(entry: entry)
        }
        .configurationDisplayName("Vyc Versa Workspace")
        .description("Quick timer and today's task summary.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
