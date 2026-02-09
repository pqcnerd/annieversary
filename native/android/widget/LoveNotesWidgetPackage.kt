// android/widget/LoveNotesWidgetPackage.kt
// React Native package to register the widget native module
//
// SETUP: Add this package to your MainApplication.kt:
//
// override fun getPackages(): List<ReactPackage> =
//     PackageList(this).packages.apply {
//         add(LoveNotesWidgetPackage())
//     }

package com.lovenotes.app.widget

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class LoveNotesWidgetPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
        return listOf(LoveNotesWidgetModule(reactContext))
    }

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
        return emptyList()
    }
}
