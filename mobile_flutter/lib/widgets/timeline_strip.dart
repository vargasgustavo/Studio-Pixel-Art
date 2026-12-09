part of '../main.dart';

extension _TimelineStripExt on _PixelForgeMobileHomeState {
  Widget _buildTimelineStrip(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
      decoration: BoxDecoration(
        color: t.bgPanel,
        border: Border(top: BorderSide(color: t.border)),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (c.timelineAudioPeaks.isNotEmpty)
            Container(
              key: const Key('mobile-timeline-waveform'),
              height: 18,
              margin: const EdgeInsets.only(bottom: 4),
              padding: const EdgeInsets.symmetric(horizontal: 6),
              decoration: BoxDecoration(
                color: t.bgElevated,
                borderRadius: BorderRadius.circular(5),
                border: Border.all(color: t.border),
              ),
              child: Row(
                children: [
                  Icon(Icons.music_note, size: 11, color: t.turquoise),
                  const SizedBox(width: 4),
                  Text(
                    '${c.timelineAudioName ?? "Áudio"} (${(c.timelineAudioDurationMs / 1000).toStringAsFixed(1)}s)',
                    style: TextStyle(fontSize: 9, color: t.turquoise, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        for (final p in c.timelineAudioPeaks)
                          Expanded(
                            child: Container(
                              margin: const EdgeInsets.symmetric(horizontal: 0.5),
                              height: math.max(2.0, p * 14.0),
                              color: t.turquoise.withValues(alpha: 0.8),
                            ),
                          ),
                      ],
                    ),
                  ),
                  InkWell(
                    key: const Key('btn-mobile-clear-audio'),
                    onTap: c.clearTimelineAudio,
                    child: Icon(Icons.close, size: 12, color: t.textSecondary),
                  ),
                ],
              ),
            ),
          Row(
            children: [
          InkWell(
            key: const Key('btn-play-pause'),
            onTap: c.togglePlayback,
            borderRadius: BorderRadius.circular(6),
            child: Container(
              constraints: const BoxConstraints(minHeight: 34),
              padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
              decoration: BoxDecoration(
                color: c.isPlaying ? t.turquoise : t.accent,
                borderRadius: BorderRadius.circular(6),
              ),
              child: Row(
                children: [
                  Icon(
                    c.isPlaying ? Icons.pause : Icons.play_arrow,
                    size: 15,
                    color: t.onAccent,
                  ),
                  const SizedBox(width: 4),
                  Text(
                    c.isPlaying
                        ? c.tr('Pausar', 'Pause')
                        : c.tr('Reproduzir', 'Play'),
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      color: t.onAccent,
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(width: 4),
          Expanded(
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  _topIconBtn(
                    key: const Key('btn-add-frame'),
                    icon: Icons.add,
                    tooltip: c.tr('Novo Quadro', 'New Frame'),
                    onTap: c.addFrame,
                  ),
                  _topIconBtn(
                    icon: Icons.copy,
                    tooltip: c.tr('Duplicar Quadro', 'Duplicate Frame'),
                    onTap: c.duplicateActiveFrame,
                  ),
                  _topIconBtn(
                    icon: Icons.delete_outline,
                    tooltip: c.tr('Excluir Quadro', 'Delete Frame'),
                    enabled: c.document.frames.length > 1,
                    onTap: c.removeActiveFrame,
                  ),
                  _topIconBtn(
                    key: const Key('btn-mobile-frame-duration'),
                    icon: Icons.timer_outlined,
                    tooltip: '${c.tr('Duração do Quadro', 'Frame Duration')} (${c.activeFrame.durationMs}ms)',
                    onTap: () => _showFrameDurationDialog(context),
                  ),
                  _topIconBtn(
                    key: const Key('btn-mobile-direction'),
                    icon: switch (c.playbackDirection) {
                      PlaybackDirection.forward => Icons.arrow_forward,
                      PlaybackDirection.reverse => Icons.arrow_back,
                      PlaybackDirection.pingPong => Icons.swap_horiz,
                    },
                    tooltip: switch (c.playbackDirection) {
                      PlaybackDirection.forward => c.tr('Direção: Avanço (→)', 'Direction: Forward (→)'),
                      PlaybackDirection.reverse => c.tr('Direção: Reverso (←)', 'Direction: Reverse (←)'),
                      PlaybackDirection.pingPong => c.tr('Direção: Vai-e-Volta (⇄)', 'Direction: Ping-Pong (⇄)'),
                    },
                    active: c.playbackDirection != PlaybackDirection.forward,
                    onTap: c.cyclePlaybackDirection,
                  ),
                  _topIconBtn(
                    key: const Key('btn-mobile-loop'),
                    icon: Icons.repeat,
                    tooltip: c.loopPlayback
                        ? c.tr('Repetir: ATIVO', 'Loop: ON')
                        : c.tr('Repetir: DESL.', 'Loop: OFF'),
                    active: c.loopPlayback,
                    onTap: c.toggleLoopPlayback,
                  ),
                  _actionChip(
                    key: const Key('btn-mobile-playback-speed'),
                    label: '${c.playbackSpeed}×',
                    icon: Icons.speed,
                    active: (c.playbackSpeed - 1.0).abs() > 0.01,
                    onTap: c.cyclePlaybackSpeed,
                  ),
                  if (c.showOnionSkin)
                    _actionChip(
                      key: const Key('btn-mobile-onion-tint'),
                      label: c.tr(
                        kOnionSkinTintPresets[c.onionSkinTintPreset]!.labelPt,
                        kOnionSkinTintPresets[c.onionSkinTintPreset]!.labelEn,
                      ),
                      icon: Icons.palette_outlined,
                      active: true,
                      onTap: c.cycleOnionSkinTintPreset,
                    ),
                  _topIconBtn(
                    key: const Key('btn-mobile-live-preview'),
                    icon: Icons.ondemand_video_outlined,
                    tooltip: '${c.tr('Prévia Ao Vivo', 'Live Preview')} (${c.livePreviewScale}x)',
                    active: c.showLivePreview,
                    onTap: c.toggleLivePreview,
                  ),
                  _topIconBtn(
                    key: const Key('btn-mobile-load-audio'),
                    icon: Icons.music_note_outlined,
                    tooltip: c.timelineAudioName != null
                        ? '${c.tr('Áudio', 'Audio')}: ${c.timelineAudioName}'
                        : c.tr('Sincronizar Áudio (.wav/.mp3)', 'Sync Audio (.wav/.mp3)'),
                    active: c.timelineAudioPeaks.isNotEmpty,
                    onTap: () async {
                      final picked = await AndroidFileBridge.pickAnyDocument();
                      if (picked.status == NativeIoStatus.ok && picked.data != null) {
                        c.loadTimelineAudioBytes(picked.data!.bytes, picked.data!.name);
                      }
                    },
                  ),
                  const SizedBox(width: 8),
                  for (int idx = 0; idx < c.document.frames.length; idx++)
                    Padding(
                      padding: const EdgeInsets.only(right: 5),
                      child: _buildFramePill(context, idx),
                    ),
                ],
              ),
            ),
          ),
        ],
      ),
        ],
      ),
    );
  }

  Widget _buildFramePill(BuildContext context, int idx) {
    final f = c.document.frames[idx];
    final selected = f.id == c.activeFrameId;
    return InkWell(
      onTap: () {
        if (selected) {
          _showFrameDurationDialog(context);
        } else {
          c.selectFrame(f.id);
        }
      },
      borderRadius: BorderRadius.circular(6),
      child: Container(
        height: 34,
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: selected ? t.accentSoft : t.bgElevated,
          borderRadius: BorderRadius.circular(6),
          border: Border.all(
            color: selected ? t.accent : t.border,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              '#${idx + 1}',
              style: TextStyle(
                fontWeight: FontWeight.bold,
                fontSize: 11,
                color: selected ? t.accent : t.textPrimary,
              ),
            ),
            const SizedBox(width: 4),
            Text(
              '${f.durationMs}ms',
              style: TextStyle(
                fontFamily: 'monospace',
                fontSize: 9.5,
                color: t.textSecondary,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatusBar() {
    return Container(
      height: 24,
      padding: const EdgeInsets.symmetric(horizontal: 10),
      decoration: BoxDecoration(
        color: t.bgApp,
        border: Border(top: BorderSide(color: t.border)),
      ),
      child: Row(
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: BoxDecoration(
              color: t.success,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 6),
          Expanded(
            child: Text(
              c.statusMessage,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 10.5,
                color: t.textPrimary,
              ),
            ),
          ),
          const SizedBox(width: 8),
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 165),
            child: Text(
              '${c.document.name}.pxforge (v3.5.0)',
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontFamily: 'monospace',
                fontSize: 10,
                color: t.textSecondary,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
