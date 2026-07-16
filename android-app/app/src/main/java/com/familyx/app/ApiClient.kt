package com.familyx.app

import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.Body
import retrofit2.http.POST
import retrofit2.Response

data class PairRequest(
    val pairing_code: String,
    val fcm_token: String,
    val platform: String = "android"
)

data class PairResponse(
    val message: String,
    val device_id: Int,
    val device_name: String
)

data class LocationRequest(
    val device_id: Int,
    val request_id: String?,
    val lat: Double,
    val lng: Double,
    val accuracy: Float?,
    val battery_pct: Int?
)

data class AlertRequest(
    val device_id: Int,
    val type: String,
    val message: String? = null,
    val lat: Double? = null,
    val lng: Double? = null
)

interface FamilyXApi {
    @POST("/api/devices/pair")
    suspend fun pairDevice(@Body request: PairRequest): Response<PairResponse>

    @POST("/api/locations")
    suspend fun sendLocation(@Body request: LocationRequest): Response<Void>

    @POST("/api/alerts")
    suspend fun sendAlert(@Body request: AlertRequest): Response<Void>
}

object ApiClient {
    // Note: change this to your actual server IP/domain when deploying.
    // Use 10.0.2.2 for Android emulator testing against localhost.
    private const val BASE_URL = "https://mic-canberra-twist-portfolio.trycloudflare.com"

    val api: FamilyXApi by lazy {
        Retrofit.Builder()
            .baseUrl(BASE_URL)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(FamilyXApi::class.java)
    }
}
