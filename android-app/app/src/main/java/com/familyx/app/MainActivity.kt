package com.familyx.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import androidx.work.Data
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import com.familyx.app.workers.AlertWorker
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {

    private lateinit var prefs: SharedPreferences
    private lateinit var pairingLayout: LinearLayout
    private lateinit var homeLayout: LinearLayout
    private lateinit var pairingCodeInput: EditText
    private lateinit var pairButton: Button
    private lateinit var pairingProgress: ProgressBar
    private lateinit var statusText: TextView
    private lateinit var sosButton: Button
    private lateinit var adminLoginBtn: Button

    private val requestPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { permissions ->
        if (permissions[Manifest.permission.ACCESS_FINE_LOCATION] == true) {
            // Foreground granted. If Android 10+, request background location separately per OS rules.
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_BACKGROUND_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    requestBackgroundLocationLauncher.launch(Manifest.permission.ACCESS_BACKGROUND_LOCATION)
                }
            }
        } else {
            Toast.makeText(this, "Location permission is required for FamilyX.", Toast.LENGTH_LONG).show()
        }
    }

    private val requestBackgroundLocationLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { isGranted ->
        if (!isGranted) {
            Toast.makeText(this, "Background location is recommended for reliable updates.", Toast.LENGTH_LONG).show()
        }
    }

    private val deviceAdminLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) {
        // Result of device admin prompt
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        prefs = getSharedPreferences("FamilyXPrefs", Context.MODE_PRIVATE)

        pairingLayout = findViewById(R.id.pairingLayout)
        homeLayout = findViewById(R.id.homeLayout)
        pairingCodeInput = findViewById(R.id.pairingCodeInput)
        pairButton = findViewById(R.id.pairButton)
        pairingProgress = findViewById(R.id.pairingProgress)
        statusText = findViewById(R.id.statusText)
        sosButton = findViewById(R.id.sosButton)
        adminLoginBtn = findViewById(R.id.adminLoginBtn)

        if (isPaired()) {
            showHome()
        } else {
            showPairing()
        }

        pairButton.setOnClickListener {
            val code = pairingCodeInput.text.toString().trim().uppercase()
            if (code.length == 6) {
                performPairing(code)
            } else {
                Toast.makeText(this, "Enter 6-character code", Toast.LENGTH_SHORT).show()
            }
        }

        sosButton.setOnClickListener {
            triggerSos()
        }

        adminLoginBtn.setOnClickListener {
            startActivity(Intent(this, AdminWebViewActivity::class.java))
        }
    }

    private fun isPaired(): Boolean {
        return prefs.getInt("DEVICE_ID", -1) != -1
    }

    private fun showPairing() {
        pairingLayout.visibility = View.VISIBLE
        homeLayout.visibility = View.GONE
    }

    private fun showHome() {
        pairingLayout.visibility = View.GONE
        homeLayout.visibility = View.VISIBLE
        statusText.text = "Connected as ${prefs.getString("DEVICE_NAME", "Device")}"

        checkPermissionsAndAdmin()
    }

    private fun performPairing(code: String) {
        pairButton.isEnabled = false
        pairingProgress.visibility = View.VISIBLE

        // Get FCM token first
        FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
            if (!task.isSuccessful) {
                Toast.makeText(this, "FCM Error", Toast.LENGTH_SHORT).show()
                resetPairingUI()
                return@addOnCompleteListener
            }

            val token = task.result
            prefs.edit().putString("FCM_TOKEN", token).apply()

            lifecycleScope.launch {
                try {
                    val req = PairRequest(code, token)
                    val res = ApiClient.api.pairDevice(req)
                    
                    if (res.isSuccessful && res.body() != null) {
                        val body = res.body()!!
                        prefs.edit()
                            .putInt("DEVICE_ID", body.device_id)
                            .putString("DEVICE_NAME", body.device_name)
                            .apply()
                        showHome()
                    } else {
                        Toast.makeText(this@MainActivity, "Pairing failed: ${res.code()}", Toast.LENGTH_SHORT).show()
                        resetPairingUI()
                    }
                } catch (e: Exception) {
                    Toast.makeText(this@MainActivity, "Network error", Toast.LENGTH_SHORT).show()
                    resetPairingUI()
                }
            }
        }
    }

    private fun resetPairingUI() {
        pairButton.isEnabled = true
        pairingProgress.visibility = View.GONE
    }

    private fun checkPermissionsAndAdmin() {
        // Location permissions
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            requestPermissionLauncher.launch(arrayOf(
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION
            ))
        }

        // Device Admin
        val componentName = ComponentName(this, DeviceAdminRcvr::class.java)
        val dpm = getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
        if (!dpm.isAdminActive(componentName)) {
            val intent = Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
                putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, componentName)
                putExtra(DevicePolicyManager.EXTRA_ADD_EXPLANATION, getString(R.string.device_admin_description))
            }
            deviceAdminLauncher.launch(intent)
        }
    }

    @SuppressLint("MissingPermission")
    private fun triggerSos() {
        Toast.makeText(this, "SOS Triggered", Toast.LENGTH_SHORT).show()
        val deviceId = prefs.getInt("DEVICE_ID", -1)
        if (deviceId == -1) return

        // 1. Get location to attach to alert
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
            val fusedLocationClient = LocationServices.getFusedLocationProviderClient(this)
            fusedLocationClient.getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, CancellationTokenSource().token)
                .addOnSuccessListener { location ->
                    enqueueAlert(deviceId, location?.latitude, location?.longitude)
                }
                .addOnFailureListener {
                    enqueueAlert(deviceId, null, null)
                }
        } else {
            enqueueAlert(deviceId, null, null)
        }
    }

    private fun enqueueAlert(deviceId: Int, lat: Double?, lng: Double?) {
        val alertData = Data.Builder()
            .putInt("device_id", deviceId)
            .putString("type", "sos")
            .putString("message", "SOS Button Pressed!")
        
        if (lat != null && lng != null) {
            alertData.putDouble("lat", lat)
            alertData.putDouble("lng", lng)
        }

        val workRequest = OneTimeWorkRequestBuilder<AlertWorker>()
            .setInputData(alertData.build())
            .build()

        WorkManager.getInstance(applicationContext).enqueue(workRequest)
    }
}
