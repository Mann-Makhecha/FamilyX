package com.familyx.app.workers

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.familyx.app.ApiClient
import com.familyx.app.LocationRequest

class LocationWorker(appContext: Context, workerParams: WorkerParameters) :
    CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val deviceId = inputData.getInt("device_id", -1)
        val lat = inputData.getDouble("lat", 0.0)
        val lng = inputData.getDouble("lng", 0.0)
        val accuracy = inputData.getFloat("accuracy", -1f)
        val reqId = inputData.getString("request_id")
        // Battery skipped for simplicity, but could be passed here

        if (deviceId == -1 || lat == 0.0) return Result.failure()

        val req = LocationRequest(
            device_id = deviceId,
            request_id = reqId,
            lat = lat,
            lng = lng,
            accuracy = if (accuracy >= 0) accuracy else null,
            battery_pct = null
        )

        return try {
            val response = ApiClient.api.sendLocation(req)
            if (response.isSuccessful) {
                Result.success()
            } else {
                Result.retry() // will retry automatically based on backoff
            }
        } catch (e: Exception) {
            Result.retry()
        }
    }
}
