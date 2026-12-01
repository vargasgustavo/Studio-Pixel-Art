package studio.pixelforge.pixelforge_mobile

import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(
            flutterEngine.dartExecutor.binaryMessenger,
            "studio.pixelforge.mobile/storage"
        ).setMethodCallHandler { call, result ->
            if (call.method == "getAppFilesDir") {
                result.success(filesDir.absolutePath)
            } else {
                result.notImplemented()
            }
        }
    }
}
