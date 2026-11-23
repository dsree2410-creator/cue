package expo.modules.cuebackground

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Looper
import android.util.Log
import com.google.android.gms.location.FusedLocationProviderClient
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Guiding that keeps going with Cue in the background (2026-11-23).
 *
 * expo-location stops its position updates whenever the app leaves the
 * screen, so navigation went silent. While guiding, Cue instead runs
 * CueGuidingService (a "location" foreground service with a notification)
 * and takes GPS fixes here, which Android keeps delivering in the
 * background because of that service. Fixes go to JS as "onLocation"
 * events; the route tracking there is unchanged.
 */
class CueBackgroundModule : Module() {
  private var client: FusedLocationProviderClient? = null
  private var callback: LocationCallback? = null

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("CueBackground")

    Events("onLocation")

    Function("isSupported") { true }

    // Start the notification and background GPS. Call while Cue is on screen.
    AsyncFunction("start") { title: String, text: String, promise: Promise ->
      try {
        if (!hasLocationPermission()) {
          promise.reject("NO_PERMISSION", "Location permission is not granted.", null)
          return@AsyncFunction
        }
        val intent = Intent(context, CueGuidingService::class.java)
          .putExtra(CueGuidingService.EXTRA_TITLE, title)
          .putExtra(CueGuidingService.EXTRA_TEXT, text)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent) else context.startService(intent)
        startLocation()
        promise.resolve(null)
      } catch (e: Exception) {
        Log.w(TAG, "start", e)
        stopAll()
        promise.reject("START_FAILED", "Background guiding could not start (${e.message}).", e)
      }
    }

    AsyncFunction("stop") { promise: Promise ->
      stopAll()
      promise.resolve(null)
    }

    OnDestroy { stopAll() }
  }

  private fun hasLocationPermission(): Boolean =
    context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
      context.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED

  @SuppressLint("MissingPermission") // checked in start()
  private fun startLocation() {
    if (callback != null) return
    val c = LocationServices.getFusedLocationProviderClient(context)
    val request = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 1000L)
      .setMinUpdateIntervalMillis(500L)
      .build()
    val cb = object : LocationCallback() {
      override fun onLocationResult(result: LocationResult) {
        for (l in result.locations) {
          try {
            sendEvent(
              "onLocation",
              mapOf(
                "latitude" to l.latitude,
                "longitude" to l.longitude,
                "accuracy" to (if (l.hasAccuracy()) l.accuracy.toDouble() else null),
              ),
            )
          } catch (e: Exception) {
            Log.w(TAG, "onLocation", e)
          }
        }
      }
    }
    c.requestLocationUpdates(request, cb, Looper.getMainLooper())
    client = c
    callback = cb
  }

  private fun stopAll() {
    val cb = callback
    if (cb != null) {
      try {
        client?.removeLocationUpdates(cb)
      } catch (e: Exception) {
        Log.w(TAG, "removeLocationUpdates", e)
      }
    }
    callback = null
    client = null
    try {
      appContext.reactContext?.let { it.stopService(Intent(it, CueGuidingService::class.java)) }
    } catch (e: Exception) {
      Log.w(TAG, "stopService", e)
    }
  }

  companion object {
    private const val TAG = "CueBackground"
  }
}
