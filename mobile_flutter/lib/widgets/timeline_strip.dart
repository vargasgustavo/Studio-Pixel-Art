part of '../main.dart';

extension _TimelineStripExt on _PixelForgeMobileHomeState {
  Widget _buildTimelineStrip(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
      decoration: BoxDecoration(
        color: widget.bgPanel,
        border: Border(top: BorderSide(color: widget.borderCol)),
      ),
      child: Row(
        children: [
          InkWell(
            key: const Key('btn-play-pause'),
            onTap: c.togglePlayback,
            borderRadius: BorderRadius.circular(5),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                color: c.isPlaying
                    ? const Color(0xFF38BDF8)
                    : const Color(0xFFF59E0B),
                borderRadius: BorderRadius.circular(5),
              ),
              child: Row(
                children: [
                  Icon(
                    c.isPlaying ? Icons.pause : Icons.play_arrow,
                    size: 14,
                    color: const Color(0xFF090B10),
                  ),
                  const SizedBox(width: 3),
                  Text(
                    c.isPlaying ? 'Pausar' : 'Play',
                    style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFF090B10),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(width: 6),
          _topIconBtn(
            key: const Key('btn-add-frame'),
            icon: Icons.add,
            tooltip: 'Novo Frame',
            onTap: c.addFrame,
          ),
          _topIconBtn(
            icon: Icons.copy,
            tooltip: 'Duplicar Frame',
            onTap: c.duplicateActiveFrame,
          ),
          _topIconBtn(
            icon: Icons.delete_outline,
            tooltip: 'Excluir Frame',
            enabled: c.document.frames.length > 1,
            onTap: c.removeActiveFrame,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: SizedBox(
              height: 36,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: c.document.frames.length,
                separatorBuilder: (_, _) => const SizedBox(width: 5),
                itemBuilder: (_, idx) {
                  final f = c.document.frames[idx];
                  final selected = f.id == c.activeFrameId;
                  return InkWell(
                    onTap: () => c.selectFrame(f.id),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: selected
                            ? const Color(0x28F59E0B)
                            : widget.bgElevated,
                        borderRadius: BorderRadius.circular(5),
                        border: Border.all(
                          color: selected
                              ? const Color(0xFFF59E0B)
                              : widget.borderCol,
                        ),
                      ),
                      child: Row(
                        children: [
                          Text(
                            '#${idx + 1}',
                            style: TextStyle(
                              fontWeight: FontWeight.bold,
                              fontSize: 11,
                              color: selected
                                  ? const Color(0xFFF59E0B)
                                  : widget.textPrimary,
                            ),
                          ),
                          const SizedBox(width: 4),
                          Text(
                            '${f.durationMs}ms',
                            style: TextStyle(
                              fontFamily: 'monospace',
                              fontSize: 9.5,
                              color: widget.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStatusBar() {
    return Container(
      height: 24,
      padding: const EdgeInsets.symmetric(horizontal: 10),
      decoration: BoxDecoration(
        color: widget.bgApp,
        border: Border(top: BorderSide(color: widget.borderCol)),
      ),
      child: Row(
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: const BoxDecoration(
              color: Color(0xFF10B981),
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
                color: widget.textPrimary,
              ),
            ),
          ),
          Text(
            '${c.document.name}.pxforge (v2.0.1)',
            style: TextStyle(
              fontFamily: 'monospace',
              fontSize: 10,
              color: widget.textSecondary,
            ),
          ),
        ],
      ),
    );
  }
}
