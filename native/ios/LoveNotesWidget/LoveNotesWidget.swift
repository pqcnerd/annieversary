// ios/LoveNotesWidget/LoveNotesWidget.swift
// iOS WidgetKit extension that displays the latest drawing from your partner
//
// SETUP:
// 1. In Xcode: File → New → Target → Widget Extension
// 2. Name it "LoveNotesWidget"
// 3. Enable "App Groups" capability for BOTH the main app and widget extension
//    - Use group identifier: "group.com.lovenotes.app"
// 4. Replace the generated widget code with this file

import WidgetKit
import SwiftUI

// MARK: - Data Model

struct LoveNoteEntry: TimelineEntry {
    let date: Date
    let imageUrl: String?
    let fromName: String
    let backgroundColor: String
    let isEmpty: Bool
    
    static var placeholder: LoveNoteEntry {
        LoveNoteEntry(
            date: Date(),
            imageUrl: nil,
            fromName: "Your love",
            backgroundColor: "#FFF5F5",
            isEmpty: true
        )
    }
}

// MARK: - Data Provider

struct LoveNoteProvider: TimelineProvider {
    
    let appGroupId = "group.com.lovenotes.app"
    
    func placeholder(in context: Context) -> LoveNoteEntry {
        .placeholder
    }
    
    func getSnapshot(in context: Context, completion: @escaping (LoveNoteEntry) -> Void) {
        let entry = loadLatestEntry()
        completion(entry)
    }
    
    func getTimeline(in context: Context, completion: @escaping (Timeline<LoveNoteEntry>) -> Void) {
        let entry = loadLatestEntry()
        
        // Refresh every 15 minutes (iOS minimum)
        // Push notifications can trigger earlier refreshes
        let nextUpdate = Calendar.current.date(byAdding: .minute, value: 15, to: Date())!
        let timeline = Timeline(entries: [entry], policy: .after(nextUpdate))
        completion(timeline)
    }
    
    private func loadLatestEntry() -> LoveNoteEntry {
        guard let defaults = UserDefaults(suiteName: appGroupId) else {
            return .placeholder
        }
        
        let imageUrl = defaults.string(forKey: "latestDrawingUrl")
        let fromName = defaults.string(forKey: "latestDrawingFrom") ?? "Your love"
        let bgColor = defaults.string(forKey: "latestDrawingBg") ?? "#FFF5F5"
        let timestamp = defaults.double(forKey: "latestDrawingTimestamp")
        
        return LoveNoteEntry(
            date: Date(timeIntervalSince1970: timestamp / 1000),
            imageUrl: imageUrl,
            fromName: fromName,
            backgroundColor: bgColor,
            isEmpty: imageUrl == nil
        )
    }
}

// MARK: - Widget View

struct LoveNoteWidgetView: View {
    var entry: LoveNoteEntry
    @Environment(\.widgetFamily) var family
    
    var body: some View {
        ZStack {
            // Background
            Color(hex: entry.backgroundColor)
            
            if entry.isEmpty {
                emptyState
            } else {
                drawingContent
            }
        }
    }
    
    private var emptyState: some View {
        VStack(spacing: 8) {
            Text("💌")
                .font(.system(size: family == .systemSmall ? 32 : 48))
            
            Text("LoveNotes")
                .font(.system(size: 14, weight: .bold))
                .foregroundColor(Color(hex: "#E8587A"))
            
            if family != .systemSmall {
                Text("Waiting for a note...")
                    .font(.system(size: 12))
                    .foregroundColor(.gray)
            }
        }
    }
    
    private var drawingContent: some View {
        VStack(spacing: 0) {
            // Drawing image
            if let urlString = entry.imageUrl, let url = URL(string: urlString) {
                AsyncImage(url: url) { phase in
                    switch phase {
                    case .success(let image):
                        image
                            .resizable()
                            .aspectRatio(1, contentMode: .fit)
                            .cornerRadius(family == .systemSmall ? 8 : 12)
                    case .failure:
                        Image(systemName: "heart.fill")
                            .foregroundColor(Color(hex: "#E8587A"))
                            .font(.largeTitle)
                    default:
                        ProgressView()
                            .tint(Color(hex: "#E8587A"))
                    }
                }
            }
            
            // Footer with name + time (medium/large only)
            if family != .systemSmall {
                HStack {
                    Text("From \(entry.fromName)")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundColor(Color(hex: "#E8587A"))
                    
                    Spacer()
                    
                    Text(entry.date.timeAgoDisplay())
                        .font(.system(size: 10))
                        .foregroundColor(.gray)
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 6)
            }
        }
        .padding(family == .systemSmall ? 8 : 12)
    }
}

// MARK: - Widget Definition

@main
struct LoveNotesWidget: Widget {
    let kind: String = "LoveNotesWidget"
    
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: LoveNoteProvider()) { entry in
            LoveNoteWidgetView(entry: entry)
        }
        .configurationDisplayName("LoveNotes")
        .description("See drawings from your partner 💕")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

// MARK: - Helpers

extension Color {
    init(hex: String) {
        let hex = hex.trimmingCharacters(in: .init(charactersIn: "#"))
        var int: UInt64 = 0
        Scanner(string: hex).scanHexInt64(&int)
        let a, r, g, b: UInt64
        switch hex.count {
        case 6:
            (a, r, g, b) = (255, int >> 16, int >> 8 & 0xFF, int & 0xFF)
        case 8:
            (a, r, g, b) = (int >> 24, int >> 16 & 0xFF, int >> 8 & 0xFF, int & 0xFF)
        default:
            (a, r, g, b) = (255, 255, 245, 245) // fallback to light pink
        }
        self.init(
            .sRGB,
            red: Double(r) / 255,
            green: Double(g) / 255,
            blue: Double(b) / 255,
            opacity: Double(a) / 255
        )
    }
}

extension Date {
    func timeAgoDisplay() -> String {
        let formatter = RelativeDateTimeFormatter()
        formatter.unitsStyle = .abbreviated
        return formatter.localizedString(for: self, relativeTo: Date())
    }
}

// MARK: - Previews

struct LoveNotesWidget_Previews: PreviewProvider {
    static var previews: some View {
        Group {
            LoveNoteWidgetView(entry: .placeholder)
                .previewContext(WidgetPreviewContext(family: .systemSmall))
            
            LoveNoteWidgetView(entry: .placeholder)
                .previewContext(WidgetPreviewContext(family: .systemMedium))
        }
    }
}
