// android/widget/LoveNotesWidget.kt
// Android AppWidget that displays the latest drawing from your partner
//
// SETUP:
// 1. Place this in android/app/src/main/java/com/lovenotes/app/widget/
// 2. Add the widget provider XML (see lovenotes_widget_info.xml)
// 3. Register in AndroidManifest.xml (see below)
// 4. Add the layout XML (see lovenotes_widget_layout.xml)

package com.lovenotes.app.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.widget.RemoteViews
import com.lovenotes.app.R
import com.lovenotes.app.MainActivity
import java.net.URL
import kotlinx.coroutines.*

class LoveNotesWidget : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId)
        }
    }

    companion object {
        private const val PREFS_NAME = "LoveNotesWidgetPrefs"
        private const val KEY_IMAGE_URL = "latestDrawingUrl"
        private const val KEY_FROM_NAME = "latestDrawingFrom"
        private const val KEY_TIMESTAMP = "latestDrawingTimestamp"
        private const val KEY_BG_COLOR = "latestDrawingBg"

        fun updateAppWidget(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetId: Int
        ) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val imageUrl = prefs.getString(KEY_IMAGE_URL, null)
            val fromName = prefs.getString(KEY_FROM_NAME, "Your love") ?: "Your love"
            val bgColor = prefs.getString(KEY_BG_COLOR, "#FFF5F5") ?: "#FFF5F5"

            val views = RemoteViews(context.packageName, R.layout.lovenotes_widget_layout)

            // Set background color
            try {
                val color = android.graphics.Color.parseColor(bgColor)
                views.setInt(R.id.widget_background, "setBackgroundColor", color)
            } catch (e: Exception) {
                // fallback
            }

            if (imageUrl != null) {
                // Load image in background
                CoroutineScope(Dispatchers.IO).launch {
                    try {
                        val url = URL(imageUrl)
                        val bitmap = BitmapFactory.decodeStream(url.openStream())
                        
                        withContext(Dispatchers.Main) {
                            views.setImageViewBitmap(R.id.widget_image, bitmap)
                            views.setTextViewText(R.id.widget_from, "From $fromName 💕")
                            views.setViewVisibility(R.id.widget_image, android.view.View.VISIBLE)
                            views.setViewVisibility(R.id.widget_empty, android.view.View.GONE)
                            
                            appWidgetManager.updateAppWidget(appWidgetId, views)
                        }
                    } catch (e: Exception) {
                        withContext(Dispatchers.Main) {
                            views.setViewVisibility(R.id.widget_empty, android.view.View.VISIBLE)
                            views.setViewVisibility(R.id.widget_image, android.view.View.GONE)
                            appWidgetManager.updateAppWidget(appWidgetId, views)
                        }
                    }
                }
            } else {
                // Show empty state
                views.setViewVisibility(R.id.widget_empty, android.view.View.VISIBLE)
                views.setViewVisibility(R.id.widget_image, android.view.View.GONE)
            }

            // Tap to open app
            val intent = Intent(context, MainActivity::class.java)
            val pendingIntent = PendingIntent.getActivity(
                context, 0, intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_background, pendingIntent)

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }
}
