package com.familyx.app

import android.annotation.SuppressLint
import android.content.Context
import android.os.BatteryManager
import androidx.work.Data
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import com.familyx.app.workers.LocationWorker

class FcmService : FirebaseMessagingService() {

    @SuppressLint("MissingPermission")
    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)

        val prefs = getSharedPreferences("FamilyXPrefs", Context.MODE_PRIVATE)
        val deviceId = prefs.getInt("DEVICE_ID", -1)
        if (deviceId == -1) return

        val type = message.data["type"]
        val reqId = message.data["request_id"]

        if (type == "location_request") {
            // High priority FCM message wakes the app. 
            // We request a single location update here.
            val fusedLocationClient = LocationServices.getFusedLocationProviderClient(this)
            val cancelTokenSource = CancellationTokenSource()

            fusedLocationClient.getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, cancelTokenSource.token)
                .addOnSuccessListener { location ->
                    if (location != null) {
                        val bm = getSystemService(BATTERY_SERVICE) as BatteryManager
                        val batLevel = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)

                        val locData = Data.Builder()
                            .putInt("device_id", deviceId)
                            .putString("request_id", reqId)
                            .putDouble("lat", location.latitude)
                            .putDouble("lng", location.longitude)
                            .putFloat("accuracy", location.accuracy)
                            .putInt("battery_pct", batLevel)
                            .build()

                        val workRequest = OneTimeWorkRequestBuilder<LocationWorker>()
                            .setInputData(locData)
                            .build()

                        WorkManager.getInstance(applicationContext).enqueue(workRequest)
                    }
                }
        }
    }

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        // Token could be saved to prefs and sent to backend if it changes after pairing.
        // For simplicity in v1, we assume the token at pairing remains valid.
        val prefs = getSharedPreferences("FamilyXPrefs", Context.MODE_PRIVATE)
        prefs.edit().putString("FCM_TOKEN", token).apply()
    }
}
