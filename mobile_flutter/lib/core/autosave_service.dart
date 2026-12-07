import 'dart:convert';
import 'dart:io';
import 'package:flutter/services.dart';
import 'sprite_document.dart';

class MobileAutosaveEntry {
  final String projectId;
  final String projectName;
  final int width;
  final int height;
  final String savedAt;
  final String checksumCrc32;
  final String serializedPxForgeJson;
  final String filePath;

  const MobileAutosaveEntry({
    required this.projectId,
    required this.projectName,
    required this.width,
    required this.height,
    required this.savedAt,
    required this.checksumCrc32,
    required this.serializedPxForgeJson,
    required this.filePath,
  });

  Map<String, dynamic> toJson() => {
        'projectId': projectId,
        'projectName': projectName,
        'width': width,
        'height': height,
        'savedAt': savedAt,
        'checksumCrc32': checksumCrc32,
        'serializedPxForgeJson': serializedPxForgeJson,
      };
}

class MobileRecoveredSession {
  final DeserializedPxForgeDocument deserialized;
  final MobileAutosaveEntry entry;

  const MobileRecoveredSession({
    required this.deserialized,
    required this.entry,
  });
}

/// Serviço de Autosave Atômico em Disco e Recuperação de Falhas para Mobile Flutter.
/// Grava em `.tmp` -> `flushSync` -> `renameSync` no diretório privado Android (via MethodChannel)
/// ou em diretório injetado/temporário, com validação de integridade CRC32.
class MobileAutosaveService {
  static const MethodChannel _storageChannel =
      MethodChannel('studio.pixelforge.mobile/storage');
  static const String _autosaveFileName = 'pixelforge_autosave_v2.json';

  final Directory? overrideDirectory;
  Directory? _cachedDir;
  Future<void>? _activeWrite;
  static int _tmpCounter = 1;

  MobileAutosaveService({this.overrideDirectory});

  Future<Directory> resolveStorageDirectory() async {
    if (overrideDirectory != null) {
      if (!overrideDirectory!.existsSync()) {
        overrideDirectory!.createSync(recursive: true);
      }
      return overrideDirectory!;
    }
    if (_cachedDir != null) return _cachedDir!;

    try {
      final nativePath =
          await _storageChannel.invokeMethod<String>('getAppFilesDir');
      if (nativePath != null && nativePath.trim().isNotEmpty) {
        final dir = Directory(nativePath);
        if (!dir.existsSync()) dir.createSync(recursive: true);
        _cachedDir = dir;
        return dir;
      }
    } catch (_) {
      // Fallback seguro quando executado fora do Android (testes unitários / desktop)
    }

    final fallback =
        Directory('${Directory.systemTemp.path}${Platform.pathSeparator}pixelforge_mobile_autosave');
    if (!fallback.existsSync()) {
      fallback.createSync(recursive: true);
    }
    _cachedDir = fallback;
    return fallback;
  }

  Future<File> _autosaveFile() async {
    final dir = await resolveStorageDirectory();
    return File('${dir.path}${Platform.pathSeparator}$_autosaveFileName');
  }

  /// Grava atomicamente um snapshot `.pxforge 2.0.0` (com Cels Zlib e imagem de referência) no disco.
  Future<MobileAutosaveEntry> writeAutosaveSnapshot({
    required SpriteDocument document,
    required List<PalettePreset> palettes,
    PxForgeReferenceSnapshot? referenceImage,
  }) async {
    while (_activeWrite != null) {
      await _activeWrite;
    }

    Future<MobileAutosaveEntry> performWrite() async {
      final serialized = document.serializeToPxForgeJson(
        palettes,
        referenceImage: referenceImage,
        compressZlib: true,
      );
      final checksum = computeCrc32Hex(utf8.encode(serialized));
      final file = await _autosaveFile();
      final tmpFile = File('${file.path}.$pid.${_tmpCounter++}.tmp');

      final entry = MobileAutosaveEntry(
        projectId: document.id,
        projectName: document.name,
        width: document.width,
        height: document.height,
        savedAt: DateTime.now().toUtc().toIso8601String(),
        checksumCrc32: checksum,
        serializedPxForgeJson: serialized,
        filePath: file.path,
      );

      final envelopeJson = jsonEncode(entry.toJson());
      final raf = tmpFile.openSync(mode: FileMode.write);
      try {
        raf.writeStringSync(envelopeJson);
        raf.flushSync();
      } finally {
        raf.closeSync();
      }

      try {
        // Em Android/POSIX, renameSync substitui o destino atomicamente sem janela de perda.
        tmpFile.renameSync(file.path);
      } on FileSystemException {
        if (file.existsSync()) {
          file.deleteSync();
        }
        tmpFile.renameSync(file.path);
      }
      return entry;
    }

    final future = performWrite();
    _activeWrite = future.then((_) {}, onError: (_) {});
    try {
      return await future;
    } finally {
      _activeWrite = null;
    }
  }

  /// Verifica se existe um snapshot de recuperação íntegro no disco (validando JSON e CRC32).
  Future<MobileAutosaveEntry?> checkAvailableRecovery() async {
    try {
      final file = await _autosaveFile();
      if (!file.existsSync()) return null;
      final raw = file.readAsStringSync();
      if (raw.trim().isEmpty) return null;

      final decoded = jsonDecode(raw) as Map<String, dynamic>;
      final serialized = decoded['serializedPxForgeJson'] as String?;
      final expectedCrc = (decoded['checksumCrc32'] as String?)?.toUpperCase();
      if (serialized == null || expectedCrc == null) return null;

      final actualCrc = computeCrc32Hex(utf8.encode(serialized));
      if (actualCrc != expectedCrc) {
        return null;
      }

      return MobileAutosaveEntry(
        projectId: (decoded['projectId'] as String?) ?? 'recovered',
        projectName: (decoded['projectName'] as String?) ?? 'Projeto_Recuperado',
        width: (decoded['width'] as num?)?.toInt() ?? 32,
        height: (decoded['height'] as num?)?.toInt() ?? 32,
        savedAt: (decoded['savedAt'] as String?) ?? '',
        checksumCrc32: expectedCrc,
        serializedPxForgeJson: serialized,
        filePath: file.path,
      );
    } catch (_) {
      return null;
    }
  }

  /// Recupera e valida o documento completo a partir do arquivo de autosave no disco.
  Future<MobileRecoveredSession> recoverFromAutosaveSnapshot() async {
    final file = await _autosaveFile();
    if (!file.existsSync()) {
      throw const FormatException('Nenhum snapshot de recuperação encontrado no disco.');
    }

    final raw = file.readAsStringSync();
    final decoded = jsonDecode(raw) as Map<String, dynamic>;
    final serialized = decoded['serializedPxForgeJson'] as String?;
    final expectedCrc = (decoded['checksumCrc32'] as String?)?.toUpperCase();
    if (serialized == null || expectedCrc == null) {
      throw const FormatException('Arquivo de autosave incompleto ou corrompido.');
    }

    final actualCrc = computeCrc32Hex(utf8.encode(serialized));
    if (actualCrc != expectedCrc) {
      throw FormatException(
        'Snapshot de autosave corrompido: CRC32 divergente (esperado $expectedCrc, calculado $actualCrc).',
      );
    }

    final deserialized =
        SpriteDocument.deserializeFromPxForgeJsonDetailed(serialized);
    final entry = MobileAutosaveEntry(
      projectId: (decoded['projectId'] as String?) ?? deserialized.document.id,
      projectName:
          (decoded['projectName'] as String?) ?? deserialized.document.name,
      width: deserialized.document.width,
      height: deserialized.document.height,
      savedAt: (decoded['savedAt'] as String?) ?? '',
      checksumCrc32: expectedCrc,
      serializedPxForgeJson: serialized,
      filePath: file.path,
    );

    return MobileRecoveredSession(deserialized: deserialized, entry: entry);
  }

  /// Remove o arquivo de autosave do disco (incluindo temporários órfãos).
  Future<void> discardAutosaveSnapshot() async {
    try {
      final file = await _autosaveFile();
      if (file.existsSync()) file.deleteSync();
      final tmp = File('${file.path}.tmp');
      if (tmp.existsSync()) tmp.deleteSync();
    } catch (_) {
      // Ignora falhas de remoção
    }
  }
}
