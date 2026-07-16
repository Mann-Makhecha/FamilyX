package com.familyx.app

import android.annotation.SuppressLint
import android.os.Bundle
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity

class AdminWebViewActivity : AppCompatActivity() {
    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        
        val webView = WebView(this)
        setContentView(webView)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
        }
        
        webView.webViewClient = WebViewClient()
        
        // Use the same base URL as API client
        val baseUrl = ApiClient.api.javaClass.interfaces.firstOrNull()?.let {
            // Retrofit base url is private, so we just hardcode the reference or fetch from a config.
            // For simplicity, we hardcode the fallback or read from strings.
            "http://10.0.2.2:3000" // Update this for production
        } ?: "http://10.0.2.2:3000"

        webView.loadUrl(baseUrl)
    }
}
