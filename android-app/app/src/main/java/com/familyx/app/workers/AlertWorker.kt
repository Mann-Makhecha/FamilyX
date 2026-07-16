package com.familyx.app.workers

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.familyx.app.ApiClient
import com.familyx.app.AlertRequest

class AlertWorker(appContext: Context, workerParams: WorkerParameters) :
    CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val deviceId = inputData.getInt("device_id", -1)
        val type = inputData.getString("type") ?: return Result.failure()
        val message = inputData.getString("message")
        
        val lat = inputData.getDouble("lat", Double.NaN)
        val lng = inputData.getDouble("lng", Double.NaN)

        if (deviceId == -1) return Result.failure()

        val req = AlertRequest(
            device_id = deviceId,
            type = type,
            message = message,
            lat = if (lat.isNaN()) null else lat,
            lng = if (lng.isNaN()) null else lng
        )

        return try {
            val response = ApiClient.api.sendAlert(req)
            if (response.isSuccessful) {
                Result.success()
            } else {
                Result.retry()
            }
        } catch (e: Exception) {
            Result.retry()
        }
    }
}
