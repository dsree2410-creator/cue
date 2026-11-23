package expo.modules.cueusbcamera

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.SurfaceTexture
import android.util.Log
import android.view.Surface
import android.view.TextureView
import android.view.ViewGroup
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Live picture from the glasses camera, for testing (seeing what it points
 * at and how sharp it is). The camera already streams every frame into the
 * module's ImageReader; while one of these views is on screen, each frame is
 * also drawn here. With no view on screen nothing extra is done.
 *
 * Frames are drawn to cover the view (centre-cropped), the same way the
 * phone camera's preview fills its box, so "Read text"'s guide box matches.
 */
class CueUsbCameraPreviewView(context: Context, appContext: AppContext) :
  ExpoView(context, appContext), TextureView.SurfaceTextureListener {

  override val shouldUseAndroidLayout = true

  private var surface: Surface? = null

  init {
    setBackgroundColor(Color.BLACK)
    val texture = TextureView(context)
    texture.surfaceTextureListener = this
    addView(texture, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
  }

  override fun onSurfaceTextureAvailable(st: SurfaceTexture, width: Int, height: Int) {
    val s = Surface(st)
    surface = s
    PreviewTargets.add(s, width, height)
  }

  override fun onSurfaceTextureSizeChanged(st: SurfaceTexture, width: Int, height: Int) {
    surface?.let { PreviewTargets.add(it, width, height) }
  }

  override fun onSurfaceTextureDestroyed(st: SurfaceTexture): Boolean {
    surface?.let {
      PreviewTargets.remove(it)
      it.release()
    }
    surface = null
    return true
  }

  override fun onSurfaceTextureUpdated(st: SurfaceTexture) = Unit
}

/** The preview views on screen. Added/removed on the UI thread, drawn on the camera thread. */
internal object PreviewTargets {
  private const val TAG = "CueUsbCameraPreview"
  private val lock = Any()
  private val targets = LinkedHashMap<Surface, Pair<Int, Int>>()
  private val paint = Paint(Paint.FILTER_BITMAP_FLAG)

  val isEmpty: Boolean
    get() = synchronized(lock) { targets.isEmpty() }

  fun add(surface: Surface, width: Int, height: Int) = synchronized(lock) { targets[surface] = width to height }

  // Under the same lock as draw(), so a surface is never released mid-frame.
  fun remove(surface: Surface) = synchronized(lock) { targets.remove(surface) }

  fun draw(frame: Bitmap) =
    synchronized(lock) {
      for ((surface, size) in targets) {
        val (w, h) = size
        if (w <= 0 || h <= 0 || !surface.isValid) continue
        try {
          val canvas = surface.lockCanvas(null)
          try {
            canvas.drawColor(Color.BLACK)
            // Cover the view: scale up until both sides fill it, crop the rest.
            val scale = max(w.toFloat() / frame.width, h.toFloat() / frame.height)
            val dw = (frame.width * scale).roundToInt()
            val dh = (frame.height * scale).roundToInt()
            val left = (w - dw) / 2
            val top = (h - dh) / 2
            canvas.drawBitmap(frame, null, Rect(left, top, left + dw, top + dh), paint)
          } finally {
            surface.unlockCanvasAndPost(canvas)
          }
        } catch (e: Exception) {
          Log.w(TAG, "Could not draw a frame", e)
        }
      }
    }
}
