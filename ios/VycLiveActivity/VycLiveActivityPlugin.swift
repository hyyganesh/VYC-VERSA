import Foundation
import Capacitor
import ActivityKit
import WidgetKit

@objc(VycLiveActivityPlugin)
public class VycLiveActivityPlugin: CAPPlugin {

    @objc func getCapabilities(_ call: CAPPluginCall) {
        var supportsIsland = false
        if #available(iOS 16.2, *) {
            supportsIsland = ActivityAuthorizationInfo().areActivitiesEnabled
        }
        call.resolve([
            "manufacturer": "Apple",
            "sdkInt": 0,
            "isVivoOriginOsDevice": false,
            "supportsAndroidLiveUpdates": false,
            "supportsDynamicIsland": supportsIsland
        ])
    }

    @objc func startLiveActivity(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else {
            call.resolve(["active": false])
            return
        }
        let sessionId = call.getString("id") ?? "vyc-timer"
        let title = call.getString("title") ?? "Timer"
        let toolId = call.getString("toolId") ?? "countdown-timer"
        let remainingMs = call.getInt("remainingMs") ?? 60_000
        let remainingSec = max(1, remainingMs / 1000)
        let endDate = Date().addingTimeInterval(TimeInterval(remainingSec))

        let attributes = VycTimerActivityAttributes(sessionId: sessionId, title: title, toolId: toolId)
        let state = VycTimerActivityAttributes.ContentState(
            status: "running",
            remainingSeconds: remainingSec,
            endDate: endDate
        )

        do {
            _ = try Activity.request(
                attributes: attributes,
                content: .init(state: state, staleDate: endDate),
                pushType: nil
            )
            call.resolve(["active": true])
        } catch {
            call.resolve(["active": false])
        }
    }

    @objc func updateLiveActivity(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else {
            call.resolve(["ok": false])
            return
        }
        let sessionId = call.getString("id") ?? ""
        let status = call.getString("status") ?? "paused"
        let remainingMs = call.getInt("remainingMs") ?? 0
        let remainingSec = max(0, remainingMs / 1000)
        let endDate = Date().addingTimeInterval(TimeInterval(remainingSec))

        Task {
            for activity in Activity<VycTimerActivityAttributes>.activities where activity.attributes.sessionId == sessionId {
                let state = VycTimerActivityAttributes.ContentState(
                    status: status,
                    remainingSeconds: remainingSec,
                    endDate: endDate
                )
                await activity.update(.init(state: state, staleDate: endDate))
            }
            call.resolve(["ok": true])
        }
    }

    @objc func stopLiveActivity(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else {
            call.resolve(["ok": true])
            return
        }
        let sessionId = call.getString("id") ?? ""
        Task {
            for activity in Activity<VycTimerActivityAttributes>.activities where sessionId.isEmpty || activity.attributes.sessionId == sessionId {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
            call.resolve(["ok": true])
        }
    }

    @objc func refreshWidgets(_ call: CAPPluginCall) {
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
        call.resolve(["updated": 1])
    }
}
