package expo.modules.cuebackground

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder

/**
 * Keeps Cue running while guiding with the app in the background (screen
 * locked, or another app open): Android lets a foreground service of type
 * "location", started while Cue was on screen, keep using GPS, and keeps the
 * app's process — and so its voice, route tracking and the USB glasses
 * camera — alive. It shows the "Cue is guiding" notification Android
 * requires; tapping it opens Cue. The work itself (GPS, speech, detection)
 * is done elsewhere; this service only keeps it allowed and alive.
 */
class CueGuidingService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val title = intent?.getStringExtra(EXTRA_TITLE) ?: "Cue is guiding"
    val text = intent?.getStringExtra(EXTRA_TEXT) ?: ""
    val notification = buildNotification(title, text)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION)
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
    // If Android kills Cue, don't restart guiding on its own: the user starts it again.
    return START_NOT_STICKY
  }

  private fun buildNotification(title: String, text: String): Notification {
    val launch = packageManager.getLaunchIntentForPackage(packageName)?.apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
    }
    val open = launch?.let {
      PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
    val builder =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val manager = getSystemService(NotificationManager::class.java)
        if (manager?.getNotificationChannel(CHANNEL_ID) == null) {
          val channel = NotificationChannel(CHANNEL_ID, "Guiding", NotificationManager.IMPORTANCE_LOW)
          channel.description = "Shown while Cue guides you with the app in the background."
          channel.setShowBadge(false)
          manager?.createNotificationChannel(channel)
        }
        Notification.Builder(this, CHANNEL_ID)
      } else {
        @Suppress("DEPRECATION")
        Notification.Builder(this)
      }
    return builder
      .setContentTitle(title)
      .setContentText(text)
      // A system icon: always a valid small icon on every Android version.
      .setSmallIcon(android.R.drawable.ic_menu_mylocation)
      .setOngoing(true)
      .setCategory(Notification.CATEGORY_NAVIGATION)
      .apply { if (open != null) setContentIntent(open) }
      .build()
  }

  companion object {
    const val EXTRA_TITLE = "title"
    const val EXTRA_TEXT = "text"
    private const val CHANNEL_ID = "cue-guiding"
    private const val NOTIFICATION_ID = 4242
  }
}
