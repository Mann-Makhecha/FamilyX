package com.familyx.app

import android.app.admin.DeviceAdminReceiver
import android.content.Context
import android.content.Intent
import androidx.work.Data
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import com.familyx.app.workers.AlertWorker
import android.content.SharedPreferences

class DeviceAdminRcvr : DeviceAdminReceiver() {
    
    override fun onDisableRequested(context: Context, intent: Intent): CharSequence {
        // This fires BEFORE the prompt to disable is actually accepted.
        // It's our chance to alert the admin that a disable was attempted.
        
        val prefs = context.getSharedPreferences("FamilyXPrefs", Context.MODE_PRIVATE)
        val deviceId = prefs.getInt("DEVICE_ID", -1)
        
        if (deviceId != -1) {
            val alertData = Data.Builder()
                .putInt("device_id", deviceId)
                .putString("type", "tamper_admin_disable_attempt")
                .putString("message", "User attempted to disable Device Admin")
                .build()

            val workRequest = OneTimeWorkRequestBuilder<AlertWorker>()
                .setInputData(alertData)
                .build()

            WorkManager.getInstance(context).enqueue(workRequest)
        }
        
        return "Disabling this will remove your family safety protections."
    }
}
