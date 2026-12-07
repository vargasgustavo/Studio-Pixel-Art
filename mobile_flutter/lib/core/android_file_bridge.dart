import 'package:flutter/services.dart';

class PickedNativeFile {
  final String name;
  final Uint8List bytes;

  const PickedNativeFile({
    required this.name,
    required this.bytes,
  });
}

class SavedNativeFile {
  final String name;
  final String uri;

  const SavedNativeFile({
    required this.name,
    required this.uri,
  });
}

enum NativeIoStatus {
  ok,
  cancelled,
  unavailable,
  error,
}

class NativeIoResult<T> {
  final NativeIoStatus status;
  final T? data;
  final String? errorMessage;

  const NativeIoResult._(this.status, {this.data, this.errorMessage});

  factory NativeIoResult.ok(T data) =>
      NativeIoResult._(NativeIoStatus.ok, data: data);
  factory NativeIoResult.cancelled() =>
      const NativeIoResult._(NativeIoStatus.cancelled);
  factory NativeIoResult.unavailable() =>
      const NativeIoResult._(NativeIoStatus.unavailable);
  factory NativeIoResult.error(String msg) =>
      NativeIoResult._(NativeIoStatus.error, errorMessage: msg);
}

/// Ponte nativa Android via Storage Access Framework (`ACTION_OPEN_DOCUMENT` / `ACTION_CREATE_DOCUMENT`).
/// Permite importar fotos reais da galeria, abrir `.pxforge`/`.aseprite` e salvar
/// arquivos reais (`.png`, `.gif`, `.json`, `.ase`, `.pxforge`) sem depender do Clipboard.
class AndroidFileBridge {
  static const MethodChannel _channel =
      MethodChannel('studio.pixelforge.mobile/storage');

  /// Ganchos opcionais para injeção em testes unitários/widget.
  static Future<NativeIoResult<PickedNativeFile>> Function(
      List<String> mimeTypes)? testPickOverride;
  static Future<NativeIoResult<SavedNativeFile>> Function(
    String suggestedName,
    String mimeType,
    Uint8List bytes,
  )? testSaveOverride;

  static Future<NativeIoResult<PickedNativeFile>> pickImage() {
    return pickFile(const ['image/png', 'image/jpeg', 'image/webp']);
  }

  static Future<NativeIoResult<PickedNativeFile>> pickAnyDocument() {
    return pickFile(const ['*/*']);
  }

  static Future<NativeIoResult<PickedNativeFile>> pickFile(
    List<String> mimeTypes,
  ) async {
    if (testPickOverride != null) {
      return testPickOverride!(mimeTypes);
    }
    try {
      final raw = await _channel.invokeMapMethod<String, dynamic>(
        'pickFile',
        <String, dynamic>{'mimeTypes': mimeTypes},
      );
      if (raw == null) {
        return NativeIoResult.cancelled();
      }
      final name = (raw['name'] as String?) ?? 'arquivo_importado';
      final bytes = raw['bytes'];
      if (bytes is! Uint8List) {
        return NativeIoResult.error('Conteúdo binário inválido ao abrir arquivo.');
      }
      return NativeIoResult.ok(PickedNativeFile(name: name, bytes: bytes));
    } on MissingPluginException {
      return NativeIoResult.unavailable();
    } on PlatformException catch (e) {
      return NativeIoResult.error(e.message ?? e.code);
    } catch (e) {
      return NativeIoResult.error(e.toString());
    }
  }

  static Future<NativeIoResult<SavedNativeFile>> saveBytes({
    required String suggestedName,
    required String mimeType,
    required Uint8List bytes,
  }) async {
    if (testSaveOverride != null) {
      return testSaveOverride!(suggestedName, mimeType, bytes);
    }
    try {
      final raw = await _channel.invokeMapMethod<String, dynamic>(
        'saveFile',
        <String, dynamic>{
          'suggestedName': suggestedName,
          'mimeType': mimeType,
          'bytes': bytes,
        },
      );
      if (raw == null) {
        return NativeIoResult.cancelled();
      }
      final name = (raw['name'] as String?) ?? suggestedName;
      final uri = (raw['uri'] as String?) ?? '';
      return NativeIoResult.ok(SavedNativeFile(name: name, uri: uri));
    } on MissingPluginException {
      return NativeIoResult.unavailable();
    } on PlatformException catch (e) {
      return NativeIoResult.error(e.message ?? e.code);
    } catch (e) {
      return NativeIoResult.error(e.toString());
    }
  }
}
