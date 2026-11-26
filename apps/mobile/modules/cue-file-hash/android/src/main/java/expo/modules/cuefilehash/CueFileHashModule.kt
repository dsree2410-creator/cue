package expo.modules.cuefilehash

import android.net.Uri
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.security.MessageDigest

/**
 * SHA-256 of a local file, read in 1 MB pieces (security audit, 2026-11-26).
 * The in-app updater checks a downloaded APK against the release's
 * apk_sha256 before installing it; an APK is ~100 MB, too big to load into
 * JavaScript. AsyncFunction runs off the UI thread.
 */
class CueFileHashModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CueFileHash")

    AsyncFunction("sha256") { uri: String ->
      val path = if (uri.startsWith("file://")) Uri.parse(uri).path ?: uri.removePrefix("file://") else uri
      val digest = MessageDigest.getInstance("SHA-256")
      File(path).inputStream().buffered(1 shl 20).use { input ->
        val buffer = ByteArray(1 shl 20)
        while (true) {
          val n = input.read(buffer)
          if (n < 0) break
          digest.update(buffer, 0, n)
        }
      }
      digest.digest().joinToString("") { "%02x".format(it) }
    }
  }
}
