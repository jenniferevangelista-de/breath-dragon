package dev.jennifer.breathdragon

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.graphics.Outline
import android.os.Bundle
import android.util.Log
import android.webkit.ConsoleMessage
import android.webkit.WebChromeClient
import android.view.View
import android.view.ViewOutlineProvider
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.view.PreviewView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import androidx.webkit.WebViewAssetLoader
import com.presagetech.smartspectra.CameraSelection
import com.presagetech.smartspectra.SmartSpectraConfig
import com.presagetech.smartspectra.SmartSpectraError
import com.presagetech.smartspectra.SmartSpectraException
import com.presagetech.smartspectra.SmartSpectraSdk
import com.presagetech.smartspectra.proto.MetricTypesProto.MetricType
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject

/**
 * The game is the same web page as the desktop app, packed in assets/web.
 * Presage SmartSpectra runs natively on the front camera; each metrics payload is turned into
 * JSON and handed to the page. The page never receives camera frames, and nothing is stored
 * except the API key the player pastes in (SharedPreferences, this phone only).
 */
class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    private lateinit var preview: PreviewView
    private val prefs by lazy { getSharedPreferences("dragon", MODE_PRIVATE) }
    private var collect: Job? = null
    private var running = false
    private var starting = false

    private val askCamera = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) startSdk() else started("Camera permission was not given. You can still fly with touch.")
    }

    private var pendingWeb: PermissionRequest? = null
    private val askCameraForPage = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        val r = pendingWeb; pendingWeb = null
        if (r != null) { if (granted) r.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) else r.deny() }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowInsetsControllerCompat(window, window.decorView).apply {
            hide(WindowInsetsCompat.Type.systemBars())
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }

        val root = FrameLayout(this)
        web = WebView(this)
        root.addView(web, FrameLayout.LayoutParams(-1, -1))

        // a small mirror of the camera so the player can see they are in frame
        preview = PreviewView(this).apply {
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
            scaleType = PreviewView.ScaleType.FILL_CENTER
            visibility = View.GONE
            outlineProvider = object : ViewOutlineProvider() {
                override fun getOutline(view: View, outline: Outline) = outline.setRoundRect(0, 0, view.width, view.height, dp(10f))
            }
            clipToOutline = true
            elevation = dp(4f)
        }
        val d = resources.displayMetrics.density
        // top right, under the menu buttons: the form name sits top left, the score in the middle
        root.addView(preview, FrameLayout.LayoutParams((112 * d).toInt(), (84 * d).toInt(), android.view.Gravity.TOP or android.view.Gravity.END).apply {
            rightMargin = (12 * d).toInt(); topMargin = (48 * d).toInt()
        })
        setContentView(root)

        val loader = WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true
        }
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
        }
        // the page's console goes to logcat (tag DragonWeb), so a test run can read what the game received
        web.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(m: ConsoleMessage): Boolean { Log.i("DragonWeb", m.message()); return true }
            // the public app reads through the dragon server: the page opens the camera itself (video only)
            override fun onPermissionRequest(request: PermissionRequest) = runOnUiThread {
                val wanted = request.resources.filter { it == PermissionRequest.RESOURCE_VIDEO_CAPTURE }.toTypedArray()
                if (wanted.isEmpty() || request.origin.host != "appassets.androidplatform.net") return@runOnUiThread request.deny()
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) request.grant(wanted)
                else { pendingWeb = request; askCameraForPage.launch(Manifest.permission.CAMERA) }
            }
        }
        web.addJavascriptInterface(Bridge(), "DragonNative")
        // test runs can open straight into a flight: adb shell am start ... --es autoplay battle-camera
        val auto = intent?.getStringExtra("autoplay")?.takeIf { Regex("^(battle|zen)-(camera|touch|replay)$").matches(it) }
        web.loadUrl("https://appassets.androidplatform.net/assets/web/index.html" + (auto?.let { "?autoplay=$it" } ?: ""))
    }

    /** The key pasted on this phone, else the one baked into a personal build. */
    private fun key(): String = prefs.getString("key", null)?.takeIf { it.isNotBlank() } ?: BuildConfig.PRESAGE_KEY

    private fun dp(v: Float) = v * resources.displayMetrics.density

    inner class Bridge {
        @JavascriptInterface fun getKey(): String = key()
        @JavascriptInterface fun saveKey(key: String) { prefs.edit().putString("key", key.trim()).apply() }
        @JavascriptInterface fun start() = runOnUiThread {
            if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) startSdk()
            else askCamera.launch(Manifest.permission.CAMERA)
        }
        @JavascriptInterface fun stop() = runOnUiThread { stopSdk() }
    }

    private fun startSdk() {
        if (running || starting) return
        starting = true
        val sdk = SmartSpectraSdk.shared
        lifecycleScope.launch {
            try {
                sdk.config.apiKey = key()
                sdk.config.enableTelemetry = false
                sdk.config.imageOutputEnabled = false
                sdk.config.previewSurfaceProvider = preview.surfaceProvider
                sdk.config.requestedMetrics = SmartSpectraConfig.breathingMetrics + SmartSpectraConfig.cardioMetrics + listOf(
                    MetricType.EDA_TRACE, MetricType.FACE_LANDMARKS, MetricType.BLINKING, MetricType.TALKING, MetricType.EXPRESSIONS,
                )
                // the SDK only takes a camera while it is fully stopped; a quick second flight can find it still stopping
                try { sdk.useCamera(CameraSelection.Front) } catch (e: SmartSpectraException) {
                    Log.i("Dragon", "camera busy, stopping first: ${e.message}")
                    runCatching { sdk.stop() }; delay(800)
                    sdk.useCamera(CameraSelection.Front)
                }
                preview.visibility = View.VISIBLE
                sdk.validationStatus.observe(this@MainActivity) { v -> if (v != null && running) status(v.code.name, v.hint) }
                sdk.error.observe(this@MainActivity) { e -> if (e != null) onSdkError(e) }
                collect = lifecycleScope.launch { sdk.metricsFlow.collect { m -> push(MetricsJson.of(m)) } }
                sdk.start()
                running = true; starting = false
                started(null)
            } catch (e: SmartSpectraException) {
                starting = false; onSdkError(e.error); started(e.error.message)
                stopSdk(force = true)
            } catch (e: Exception) {
                starting = false; started(e.message ?: "Presage could not start"); stopSdk(force = true)
            }
        }
    }

    private fun onSdkError(e: SmartSpectraError) {
        // a wrong key would fail every time: forget it so the next flight asks again
        if (e.code == SmartSpectraError.Code.AUTHENTICATION_FAILED) prefs.edit().remove("key").apply()
        status(e.code.name, e.message)
    }

    private fun stopSdk(force: Boolean = false) {
        collect?.cancel(); collect = null
        val sdk = SmartSpectraSdk.shared
        sdk.validationStatus.removeObservers(this); sdk.error.removeObservers(this)
        preview.visibility = View.GONE
        val wasRunning = running
        running = false; starting = false
        if (wasRunning || force) lifecycleScope.launch { runCatching { sdk.stop() } }
    }

    override fun onPause() { super.onPause(); stopSdk() }

    private fun js(code: String) = web.post { web.evaluateJavascript(code, null) }
    private fun push(json: String) = js("window.__dragonMetrics&&window.__dragonMetrics($json)")
    private fun status(code: String, hint: String?) = Log.i("Dragon", "status $code ${hint ?: ""}").let {
        js("window.__dragonStatus&&window.__dragonStatus(${JSONObject.quote(code)},${JSONObject.quote(hint ?: "")})") }
    private fun started(err: String?) = Log.i("Dragon", "started ${err ?: "ok"}").let {
        js("window.__dragonStarted&&window.__dragonStarted(${if (err == null) "null" else JSONObject.quote(err)})") }
}
