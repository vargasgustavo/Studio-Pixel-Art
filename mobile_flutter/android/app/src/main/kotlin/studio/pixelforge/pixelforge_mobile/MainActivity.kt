package studio.pixelforge.pixelforge_mobile

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    companion object {
        private const val STORAGE_CHANNEL = "studio.pixelforge.mobile/storage"
        private const val REQ_PICK_FILE = 4101
        private const val REQ_SAVE_FILE = 4102
        private const val MAX_PICK_FILE_BYTES = 25 * 1024 * 1024 // 25 MB safety guard
    }

    private var pendingPickResult: MethodChannel.Result? = null
    private var pendingSaveResult: MethodChannel.Result? = null
    private var pendingSaveBytes: ByteArray? = null
    private var pendingSaveSuggestedName: String = "pixelforge_export.bin"

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(
            flutterEngine.dartExecutor.binaryMessenger,
            STORAGE_CHANNEL
        ).setMethodCallHandler { call, result ->
            when (call.method) {
                "getAppFilesDir" -> {
                    result.success(filesDir.absolutePath)
                }

                "pickFile" -> {
                    if (pendingPickResult != null || pendingSaveResult != null) {
                        result.error("BUSY", "Já existe um seletor de arquivos aberto.", null)
                        return@setMethodCallHandler
                    }
                    val mimeTypes = call.argument<List<String>>("mimeTypes") ?: listOf("*/*")
                    val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        if (mimeTypes.size == 1) {
                            type = mimeTypes[0]
                        } else {
                            type = "*/*"
                            putExtra(Intent.EXTRA_MIME_TYPES, mimeTypes.toTypedArray())
                        }
                    }
                    try {
                        pendingPickResult = result
                        @Suppress("DEPRECATION")
                        startActivityForResult(intent, REQ_PICK_FILE)
                    } catch (e: Exception) {
                        pendingPickResult = null
                        result.error("PICK_LAUNCH_FAILED", e.message, null)
                    }
                }

                "saveFile" -> {
                    if (pendingPickResult != null || pendingSaveResult != null) {
                        result.error("BUSY", "Já existe uma operação de arquivo em andamento.", null)
                        return@setMethodCallHandler
                    }
                    val suggestedName =
                        call.argument<String>("suggestedName") ?: "pixelforge_export.bin"
                    val mimeType =
                        call.argument<String>("mimeType") ?: "application/octet-stream"
                    val bytes = call.argument<ByteArray>("bytes")
                    if (bytes == null) {
                        result.error("INVALID_ARGS", "Bytes de exportação ausentes.", null)
                        return@setMethodCallHandler
                    }
                    val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = mimeType
                        putExtra(Intent.EXTRA_TITLE, suggestedName)
                    }
                    try {
                        pendingSaveResult = result
                        pendingSaveBytes = bytes
                        pendingSaveSuggestedName = suggestedName
                        @Suppress("DEPRECATION")
                        startActivityForResult(intent, REQ_SAVE_FILE)
                    } catch (e: Exception) {
                        pendingSaveResult = null
                        pendingSaveBytes = null
                        result.error("SAVE_LAUNCH_FAILED", e.message, null)
                    }
                }

                else -> result.notImplemented()
            }
        }
    }

    @Deprecated("Deprecated in Android API, still supported by FlutterActivity")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)

        when (requestCode) {
            REQ_PICK_FILE -> {
                val callback = pendingPickResult ?: return
                pendingPickResult = null

                if (resultCode != Activity.RESULT_OK || data?.data == null) {
                    callback.success(null)
                    return
                }
                val uri = data.data!!
                try {
                    val displayName = resolveDisplayName(uri) ?: "arquivo_importado"
                    val bytes = contentResolver.openInputStream(uri)?.use { stream ->
                        val buffer = ByteArray(16 * 1024)
                        val out = java.io.ByteArrayOutputStream()
                        var total = 0
                        while (true) {
                            val read = stream.read(buffer)
                            if (read <= 0) break
                            total += read
                            if (total > MAX_PICK_FILE_BYTES) {
                                throw IllegalStateException(
                                    "Arquivo excede o limite seguro de 25 MB."
                                )
                            }
                            out.write(buffer, 0, read)
                        }
                        out.toByteArray()
                    }
                    if (bytes == null) {
                        callback.error("READ_FAILED", "Não foi possível ler o arquivo selecionado.", null)
                    } else {
                        callback.success(
                            mapOf(
                                "name" to displayName,
                                "bytes" to bytes
                            )
                        )
                    }
                } catch (e: Exception) {
                    callback.error("PICK_READ_ERROR", e.message ?: "Erro ao ler arquivo.", null)
                }
            }

            REQ_SAVE_FILE -> {
                val callback = pendingSaveResult ?: return
                val bytesToWrite = pendingSaveBytes
                val fallbackName = pendingSaveSuggestedName
                pendingSaveResult = null
                pendingSaveBytes = null

                if (resultCode != Activity.RESULT_OK || data?.data == null || bytesToWrite == null) {
                    callback.success(null)
                    return
                }
                val uri = data.data!!
                try {
                    contentResolver.openOutputStream(uri, "wt")?.use { out ->
                        out.write(bytesToWrite)
                        out.flush()
                    } ?: run {
                        callback.error("WRITE_FAILED", "Não foi possível abrir o destino de gravação.", null)
                        return
                    }
                    val savedName = resolveDisplayName(uri) ?: fallbackName
                    callback.success(
                        mapOf(
                            "saved" to true,
                            "name" to savedName,
                            "uri" to uri.toString()
                        )
                    )
                } catch (e: Exception) {
                    callback.error("SAVE_WRITE_ERROR", e.message ?: "Erro ao gravar arquivo.", null)
                }
            }
        }
    }

    private fun resolveDisplayName(uri: Uri): String? {
        return try {
            contentResolver.query(
                uri,
                arrayOf(OpenableColumns.DISPLAY_NAME),
                null,
                null,
                null
            )?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (idx >= 0) cursor.getString(idx) else null
                } else {
                    null
                }
            }
        } catch (_: Exception) {
            null
        }
    }
}
