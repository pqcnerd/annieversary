// ios/LoveNotes/LoveNotesWidgetBridge.swift
// Native bridge module to update the iOS widget from React Native
//
// SETUP:
// 1. Add this file to your main app target in Xcode
// 2. Create a bridging header if one doesn't exist
// 3. Ensure App Groups capability is enabled with "group.com.lovenotes.app"

import Foundation
import WidgetKit

@objc(LoveNotesWidgetBridge)
class LoveNotesWidgetBridge: NSObject {
    
    let appGroupId = "group.com.lovenotes.app"
    
    @objc
    func updateWidget(
        _ imageUrl: String,
        fromName: String,
        timestamp: Double,
        backgroundColor: String
    ) {
        guard let defaults = UserDefaults(suiteName: appGroupId) else {
            return
        }
        
        // Write data to shared App Group UserDefaults
        defaults.set(imageUrl, forKey: "latestDrawingUrl")
        defaults.set(fromName, forKey: "latestDrawingFrom")
        defaults.set(timestamp, forKey: "latestDrawingTimestamp")
        defaults.set(backgroundColor, forKey: "latestDrawingBg")
        defaults.synchronize()
        
        // Tell WidgetKit to refresh the widget timeline
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
    }
    
    // Expose to React Native
    @objc
    static func requiresMainQueueSetup() -> Bool {
        return false
    }
}
