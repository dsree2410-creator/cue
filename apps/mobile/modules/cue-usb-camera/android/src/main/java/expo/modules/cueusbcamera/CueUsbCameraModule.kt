package expo.modules.cueusbcamera

import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.usb.UsbConstants
import android.hardware.usb.UsbDevice
import android.hardware.usb.UsbManager
import android.media.Image
import android.media.ImageReader
import android.net.Uri
import android.os.Handler
import android.os.HandlerThread
import android.os.SystemClock
import android.util.Log
import com.serenegiant.usb.Size
import com.serenegiant.usb.USBMonitor
import com.serenegiant.usb.UVCCamera
import com.serenegiant.usb.UVCParam
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream
import java.nio.ByteBuffer
import java.util.UUID
import kotlin.math.abs

// The camera clipped to the user's glasses, plugged into the phone's USB-C
// port (through a hub that also carries the wired earphones). It is a
// standard UVC webcam, so this reads it with libuvc (UVCAndroid), not the
// phone's camera stack: Samsung phones don't expose USB cameras to Camera2.
//
// The JS side asks for one photo a second, exactly like the phone camera's
// still captures, so obstacle detection and "Read text" run unchanged on
// these photos. Frames stream into an ImageReader (the library only streams
// with somewhere to draw); takePhoto() turns the newest one into a JPEG in
// the app's cache and returns its file URI.
//
// Every camera call runs on one background thread (`handler`), so no frame,
// open or close ever races another.
class CueUsbCameraModule : Module() {
  private val thread = HandlerThread("CueUsbCamera").also { it.start() }
  private val handler = Handler(thread.looper)

  // Touched only on `handler`'s thread.
  private var monitor: USBMonitor? = null
  private var reader: ImageReader? = null
  private var openPromise: Promise? = null
  private var pendingDevice: UsbDevice? = null
  private var permissionTimeout: Runnable? = null
  private var latest: Image? = null
  private var latestAt = 0L
  /** Reused for the live preview, so drawing a frame doesn't allocate. */
  private var previewBitmap: Bitmap? = null
  private var packedBuffer: ByteBuffer? = null

  // Read from the JS thread by getStatus().
  @Volatile private var camera: UVCCamera? = null
  @Volatile private var openDevice: UsbDevice? = null
  @Volatile private var frameWidth = 0
  @Volatile private var frameHeight = 0

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("CueUsbCamera")

    Events("onChange")

    // Live picture from the glasses camera (CueUsbCameraPreviewView).
    View(CueUsbCameraPreviewView::class) {}

    // Tells JS this build has the preview view (older builds don't).
    Function("hasPreview") { true }

    Function("isSupported") {
      context.packageManager.hasSystemFeature(PackageManager.FEATURE_USB_HOST)
    }

    Function("getStatus") {
      statusMap(null)
    }

    // Start listening for the glasses camera being plugged in or out.
    Function("startWatching") {
      handler.post { ensureMonitor() }
      Unit
    }

    AsyncFunction("open") { promise: Promise ->
      handler.post { open(promise) }
    }

    AsyncFunction("close") { promise: Promise ->
      handler.post {
        closeCamera()
        promise.resolve(null)
      }
    }

    AsyncFunction("takePhoto") { quality: Int, promise: Promise ->
      handler.post { takePhoto(quality.coerceIn(10, 100), SystemClock.elapsedRealtime() + PHOTO_WAIT_MS, promise) }
    }

    OnDestroy {
      handler.post {
        closeCamera()
        openPromise?.reject("CLOSED", "Cue closed.", null)
        openPromise = null
        monitor?.destroy()
        monitor = null
        thread.quitSafely()
      }
    }
  }

  // --- devices -------------------------------------------------------------

  private fun isUvc(device: UsbDevice): Boolean {
    if (device.deviceClass == UsbConstants.USB_CLASS_VIDEO) return true
    for (i in 0 until device.interfaceCount) {
      if (device.getInterface(i).interfaceClass == UsbConstants.USB_CLASS_VIDEO) return true
    }
    return false
  }

  private fun findUvcDevice(): UsbDevice? {
    val manager = context.getSystemService(Context.USB_SERVICE) as? UsbManager ?: return null
    return manager.deviceList.values.firstOrNull { isUvc(it) }
  }

  private fun nameOf(device: UsbDevice): String =
    try {
      device.productName?.trim()?.takeIf { it.isNotEmpty() } ?: "USB camera"
    } catch (e: Exception) {
      "USB camera"
    }

  private fun statusMap(reason: String?): Map<String, Any?> {
    val device = openDevice ?: findUvcDevice()
    return mapOf(
      "attached" to (device != null),
      "open" to (camera != null),
      "name" to device?.let { nameOf(it) },
      "width" to frameWidth,
      "height" to frameHeight,
      "reason" to reason,
    )
  }

  private fun emit(reason: String) {
    try {
      sendEvent("onChange", statusMap(reason))
    } catch (e: Exception) {
      Log.w(TAG, "Could not send $reason", e)
    }
  }

  private val listener = object : USBMonitor.OnDeviceConnectListener {
    override fun onAttach(device: UsbDevice) {
      if (isUvc(device)) emit("attached")
    }

    override fun onDetach(device: UsbDevice) {
      if (!isUvc(device)) return
      if (device.deviceName == openDevice?.deviceName) closeCamera()
      if (device.deviceName == pendingDevice?.deviceName) failOpen("DISCONNECTED", "The glasses camera was unplugged.")
      emit("detached")
    }

    override fun onDeviceOpen(device: UsbDevice, ctrlBlock: USBMonitor.UsbControlBlock, createNew: Boolean) {
      if (device.deviceName != pendingDevice?.deviceName) return
      startCamera(device, ctrlBlock)
    }

    override fun onDeviceClose(device: UsbDevice, ctrlBlock: USBMonitor.UsbControlBlock) {
      if (device.deviceName == openDevice?.deviceName) {
        closeCamera()
        emit("closed")
      }
    }

    override fun onCancel(device: UsbDevice) {
      if (device.deviceName == pendingDevice?.deviceName) {
        failOpen("PERMISSION_DENIED", "Permission to use the glasses camera was not given.")
      }
    }

    override fun onError(device: UsbDevice, e: USBMonitor.USBException) {
      if (device.deviceName == pendingDevice?.deviceName) {
        failOpen("OPEN_FAILED", "The glasses camera could not be opened (${e.message}).")
      }
    }
  }

  private fun ensureMonitor(): USBMonitor {
    val existing = monitor
    if (existing != null) return existing
    // Callbacks arrive on `handler`, like everything else here.
    return USBMonitor(context, listener, handler).also {
      it.register()
      monitor = it
    }
  }

  // --- open / close --------------------------------------------------------

  private fun open(promise: Promise) {
    if (camera != null) {
      promise.resolve(statusMap(null))
      return
    }
    if (openPromise != null) {
      promise.reject("BUSY", "The glasses camera is already being opened.", null)
      return
    }
    val device = findUvcDevice()
    if (device == null) {
      promise.reject("NO_CAMERA", "No glasses camera is plugged in.", null)
      return
    }
    openPromise = promise
    pendingDevice = device
    // Android asks the user once ("Allow Cue to access USB camera?"). If
    // nobody answers, don't wait forever.
    val timeout = Runnable { failOpen("PERMISSION_TIMEOUT", "Permission to use the glasses camera was not answered.") }
    permissionTimeout = timeout
    handler.postDelayed(timeout, PERMISSION_TIMEOUT_MS)
    // Calls onDeviceOpen at once when permission is already given.
    ensureMonitor().requestPermission(device)
  }

  private fun failOpen(code: String, message: String) {
    permissionTimeout?.let { handler.removeCallbacks(it) }
    permissionTimeout = null
    openPromise?.reject(code, message, null)
    openPromise = null
    pendingDevice = null
  }

  private fun startCamera(device: UsbDevice, ctrlBlock: USBMonitor.UsbControlBlock) {
    permissionTimeout?.let { handler.removeCallbacks(it) }
    permissionTimeout = null
    var cam: UVCCamera? = null
    try {
      cam = UVCCamera(UVCParam(null, UVCCamera.getRecommendedPlatformQuirks()))
      val result = cam.open(ctrlBlock)
      if (result != 0) throw IllegalStateException("open returned $result")

      val size = pickSize(cam.supportedSizeList)
      if (size != null) {
        try {
          cam.setPreviewSize(size.width, size.height, size.type, pickFps(size))
        } catch (e: Exception) {
          Log.w(TAG, "Preferred size ${size.width}x${size.height} refused; trying its default frame rate", e)
          try {
            cam.setPreviewSize(size.width, size.height, size.type)
          } catch (e2: Exception) {
            Log.w(TAG, "Keeping the camera's own default size", e2)
          }
        }
      }
      val actual = cam.previewSize ?: throw IllegalStateException("no preview size")

      val imageReader = ImageReader.newInstance(actual.width, actual.height, PixelFormat.RGBA_8888, 3)
      imageReader.setOnImageAvailableListener({ r ->
        val image =
          try {
            r.acquireLatestImage()
          } catch (e: Exception) {
            null
          }
        if (image != null) {
          latest?.close()
          latest = image
          latestAt = SystemClock.elapsedRealtime()
          drawPreview(image)
        }
      }, handler)
      cam.setPreviewDisplay(imageReader.surface)
      cam.startPreview()

      camera = cam
      reader = imageReader
      openDevice = device
      frameWidth = actual.width
      frameHeight = actual.height
      Log.i(TAG, "Glasses camera open: ${nameOf(device)} ${actual.width}x${actual.height} type=${actual.type}")
      val promise = openPromise
      openPromise = null
      pendingDevice = null
      promise?.resolve(statusMap(null))
      emit("opened")
    } catch (e: Exception) {
      Log.w(TAG, "Could not start the glasses camera", e)
      try {
        cam?.destroy()
      } catch (ignored: Exception) {
      }
      failOpen("OPEN_FAILED", "The glasses camera could not be started (${e.message}).")
    }
  }

  private fun closeCamera() {
    val cam = camera
    camera = null
    openDevice = null
    frameWidth = 0
    frameHeight = 0
    if (cam != null) {
      try {
        cam.stopPreview()
      } catch (e: Exception) {
        Log.w(TAG, "stopPreview", e)
      }
      try {
        cam.destroy()
      } catch (e: Exception) {
        Log.w(TAG, "destroy", e)
      }
    }
    latest?.close()
    latest = null
    reader?.close()
    reader = null
    previewBitmap?.recycle()
    previewBitmap = null
    packedBuffer = null
  }

  /** Draw the frame on any preview view on screen. */
  private fun drawPreview(image: Image) {
    if (PreviewTargets.isEmpty) return
    try {
      val reuse = previewBitmap?.takeIf { it.width == image.width && it.height == image.height }
      val bitmap = toBitmap(image, reuse)
      previewBitmap = bitmap
      PreviewTargets.draw(bitmap)
    } catch (e: Exception) {
      Log.w(TAG, "preview", e)
    }
  }

  /** An RGBA_8888 frame as a bitmap (into `into` when given, same size). */
  private fun toBitmap(image: Image, into: Bitmap? = null): Bitmap {
    val width = image.width
    val height = image.height
    val plane = image.planes[0]
    val src = plane.buffer
    val rowStride = plane.rowStride
    val rowBytes = width * 4
    // Rows can be padded; copy just the pixels.
    val needed = rowBytes * height
    val packed = packedBuffer?.takeIf { it.capacity() == needed } ?: ByteBuffer.allocateDirect(needed).also { packedBuffer = it }
    packed.clear()
    for (y in 0 until height) {
      src.limit(src.capacity())
      src.position(y * rowStride)
      src.limit(y * rowStride + rowBytes)
      packed.put(src)
    }
    packed.rewind()
    val bitmap = into ?: Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    bitmap.copyPixelsFromBuffer(packed)
    bitmap.setHasAlpha(false) // the 4th byte is padding, not transparency
    return bitmap
  }

  /**
   * MJPEG keeps USB bandwidth low. 1280×720 gives "Read text" enough detail
   * for signs; detection downsizes it anyway. Uncompressed (YUYV) cameras
   * only manage 640×480 over USB 2.
   */
  private fun pickSize(sizes: List<Size>?): Size? {
    if (sizes.isNullOrEmpty()) return null
    val mjpeg = sizes.filter { it.type == UVCCamera.UVC_VS_FRAME_MJPEG }
    val pool = mjpeg.ifEmpty { sizes }
    val targets = if (mjpeg.isNotEmpty()) listOf(1280 to 720, 640 to 480) else listOf(640 to 480)
    for ((w, h) in targets) {
      pool.firstOrNull { it.width == w && it.height == h }?.let { return it }
    }
    val (tw, th) = targets.first()
    val withinLimit = pool.filter { it.width * it.height <= 1920 * 1080 }.ifEmpty { pool }
    return withinLimit.minByOrNull { abs(it.width * it.height - tw * th) }
  }

  /** Cue takes about one photo a second, so 15 fps saves battery and heat over 30. */
  private fun pickFps(size: Size): Int {
    val rates = size.fpsList?.filter { it > 0 }.orEmpty()
    if (rates.isEmpty()) return size.fps
    if (15 in rates) return 15
    return rates.filter { it >= 10 }.minOrNull() ?: rates.max()
  }

  // --- photos --------------------------------------------------------------

  private fun takePhoto(quality: Int, deadline: Long, promise: Promise) {
    if (camera == null) {
      promise.reject("NOT_OPEN", "The glasses camera is not open.", null)
      return
    }
    val image = latest
    val fresh = image != null && SystemClock.elapsedRealtime() - latestAt <= FRAME_MAX_AGE_MS
    if (!fresh) {
      if (SystemClock.elapsedRealtime() >= deadline) {
        promise.reject("NO_FRAME", "The glasses camera is not sending pictures.", null)
      } else {
        handler.postDelayed({ takePhoto(quality, deadline, promise) }, 50)
      }
      return
    }
    try {
      val width = image!!.width
      val height = image.height
      val bitmap = toBitmap(image)

      val file = File(context.cacheDir, "cue-glasses-${UUID.randomUUID()}.jpg")
      FileOutputStream(file).use { out -> bitmap.compress(Bitmap.CompressFormat.JPEG, quality, out) }
      bitmap.recycle()
      promise.resolve(
        mapOf(
          "uri" to Uri.fromFile(file).toString(),
          "width" to width,
          "height" to height,
        ),
      )
    } catch (e: Exception) {
      Log.w(TAG, "takePhoto", e)
      promise.reject("PHOTO_FAILED", "Could not take a photo with the glasses camera (${e.message}).", null)
    }
  }

  companion object {
    private const val TAG = "CueUsbCamera"
    private const val PERMISSION_TIMEOUT_MS = 60_000L
    /** How long takePhoto waits for a frame before giving up. */
    private const val PHOTO_WAIT_MS = 3_000L
    /** A frame older than this means the stream has stalled. */
    private const val FRAME_MAX_AGE_MS = 1_500L
  }
}
