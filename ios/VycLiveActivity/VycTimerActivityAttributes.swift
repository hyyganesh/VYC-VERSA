import Foundation
import ActivityKit

@available(iOS 16.2, *)
public struct VycTimerActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        public var status: String
        public var remainingSeconds: Int
        public var endDate: Date

        public init(status: String, remainingSeconds: Int, endDate: Date) {
            self.status = status
            self.remainingSeconds = remainingSeconds
            self.endDate = endDate
        }
    }

    public var sessionId: String
    public var title: String
    public var toolId: String

    public init(sessionId: String, title: String, toolId: String) {
        self.sessionId = sessionId
        self.title = title
        self.toolId = toolId
    }
}
