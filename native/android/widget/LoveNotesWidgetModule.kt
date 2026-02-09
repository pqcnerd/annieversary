// android/widget/LoveNotesWidgetModule.kt
// React Native native module to update the Android widget
//
// SETUP:
// 1. Place in android/app/src/main/java/com/lovenotes/app/widget/
// 2. Register in a ReactPackage (see LoveNotesWidgetPackage.kt)
// 3. Add the package to MainApplication

package com.lovenotes.app.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import com.facebook.react.bridge.*
import com.lovenotes.app.R

class LoveNotesWidgetModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "LoveNotesWidgetModule"

    @ReactMethod
    fun updateWidget(
        imageUrl: String,
        fromName: String,
        timestamp: Double,
        backgroundColor: String,
        promise: Promise
    ) {
        try {
            val context = reactApplicationContext
            val prefs = context.getSharedPreferences("LoveNotesWidgetPrefs", Context.MODE_PRIVATE)
            
            prefs.edit()
                .putString("latestDrawingUrl", imageUrl)
                .putString("latestDrawingFrom", fromName)
                .putLong("latestDrawingTimestamp", timestamp.toLong())
                .putString("latestDrawingBg", backgroundColor)
                .apply()

            // Trigger widget update
            val appWidgetManager = AppWidgetManager.getInstance(context)
            val widgetComponent = ComponentName(context, LoveNotesWidget::class.java)
            val widgetIds = appWidgetManager.getAppWidgetIds(widgetComponent)
            
            for (widgetId in widgetIds) {
                LoveNotesWidget.updateAppWidget(context, appWidgetManager, widgetId)
            }

            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("WIDGET_ERROR", "Failed to update widget: ${e.message}")
        }
    }
}
