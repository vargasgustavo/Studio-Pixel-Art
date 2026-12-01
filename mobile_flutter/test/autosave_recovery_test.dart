import 'dart:convert';
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:pixelforge_mobile/core/autosave_service.dart';
import 'package:pixelforge_mobile/core/pixel_buffer.dart';
import 'package:pixelforge_mobile/state/editor_controller.dart';

void main() {
  group('MobileAutosaveService & Recuperação de Falhas em Disco', () {
    late Directory tempDir;

    setUp(() {
      tempDir = Directory.systemTemp.createTempSync('pixelforge_autosave_test_');
    });

    tearDown(() {
      if (tempDir.existsSync()) {
        tempDir.deleteSync(recursive: true);
      }
    });

    test('grava atomicamente no disco (sem .tmp residual) e recupera projeto + referência/recorte', () async {
      final service = MobileAutosaveService(overrideDirectory: tempDir);
      final ctrlA = EditorController(autosaveService: service);

      ctrlA.createNewProject(name: 'Dragao_CrashTest', newWidth: 24, newHeight: 24);
      const crimson = RGBA(244, 63, 94);
      ctrlA.setPrimaryColor(crimson);
      ctrlA.paintSinglePixel(7, 9);
      ctrlA.loadSampleRealImage('portrait', displayMode: ReferenceDisplayMode.underlay);
      ctrlA.setReferenceCrop(centerX: 0.3, centerY: 0.7, zoom: 2.2);

      final entry = await ctrlA.saveAutosaveToDisk();
      expect(entry.projectName, 'Dragao_CrashTest');
      expect(File(entry.filePath).existsSync(), isTrue);
      expect(File('${entry.filePath}.tmp').existsSync(), isFalse);

      // Novo controller simulando reabertura após encerramento inesperado
      final ctrlB = EditorController(autosaveService: service);
      final available = await ctrlB.checkDiskRecovery();
      expect(available, isNotNull);
      expect(available!.projectName, 'Dragao_CrashTest');
      expect(available.checksumCrc32, entry.checksumCrc32);

      final ok = await ctrlB.recoverFromDiskAutosave();
      expect(ok, isTrue);
      expect(ctrlB.document.name, 'Dragao_CrashTest');
      expect(ctrlB.width, 24);
      expect(ctrlB.height, 24);
      expect(ctrlB.activeCelBuffer.getPixel(7, 9), crimson);
      expect(ctrlB.hasReferenceImage, isTrue);
      expect(ctrlB.referenceDisplayMode, ReferenceDisplayMode.underlay);
      expect(ctrlB.referenceCropZoom, closeTo(2.2, 0.001));
      expect(ctrlB.referenceCropCenterX, closeTo(0.3, 0.001));
    });

    test('detecta corrupção de CRC32 e JSON truncado sem travar a aplicação', () async {
      final service = MobileAutosaveService(overrideDirectory: tempDir);
      final ctrl = EditorController(autosaveService: service);
      final entry = await ctrl.saveAutosaveToDisk();

      // 1. Corrompe CRC32 no envelope salvo em disco
      final file = File(entry.filePath);
      final decoded = jsonDecode(file.readAsStringSync()) as Map<String, dynamic>;
      decoded['checksumCrc32'] = '00000000';
      file.writeAsStringSync(jsonEncode(decoded));

      expect(await service.checkAvailableRecovery(), isNull);
      expect(await ctrl.recoverFromDiskAutosave(), isFalse);
      expect(ctrl.statusMessage.toLowerCase().contains('falha'), isTrue);

      // 2. Simula arquivo truncado por queda de energia
      file.writeAsStringSync('{"projectId": "broken", "serializedPxForgeJson": ');
      expect(await service.checkAvailableRecovery(), isNull);
      expect(await ctrl.recoverFromDiskAutosave(), isFalse);
    });

    test('discardDiskAutosave remove o snapshot do disco e limpa o estado de recuperação', () async {
      final service = MobileAutosaveService(overrideDirectory: tempDir);
      final ctrl = EditorController(autosaveService: service);
      final entry = await ctrl.saveAutosaveToDisk();
      expect(File(entry.filePath).existsSync(), isTrue);

      await ctrl.discardDiskAutosave();
      expect(File(entry.filePath).existsSync(), isFalse);
      expect(await ctrl.checkDiskRecovery(), isNull);
      expect(ctrl.availableDiskRecovery, isNull);
    });
  });
}
