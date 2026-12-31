import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Text } from './AppText';
import type { SaveStore } from '../application/saveStore';
import {
  LINKS_HINT_MS,
  LINKS_WIN_DELAY_MS,
  LINK_COLORS,
  canRefundLinks,
  connectedCount,
  createLinks,
  dragTo,
  endAt,
  endDrag,
  hintLinks,
  isLinksWon,
  linksStars,
  ownerOf,
  startDrag,
  type LinksState,
} from '../domain/linksPuzzle';
import type { Progress } from '../domain/progress';
import type { PuzzleDifficulty } from '../domain/puzzles';
import { levelPalette } from '../infrastructure/content/legacyThemes';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { useTranslation } from '../infrastructure/i18n';
import { Cardboard } from './Cardboard';
import { CELL, GRID, linksBoardSize, linksCellAt, linksCellOrigin, linksCellSize } from './linksGeometry';
import { MiniTile } from './miniTiles';
import { PuzzleFrame } from './PuzzleFrame';
import { BODY_GAP, DIF_NOTE } from './puzzleLayout';
import { useTileSvgs } from './svgs';
import { fontFamilies } from './theme/typography';
import { usePuzzleSession } from './usePuzzleSession';
import { useTimedMessage } from './useTimedMessage';

export type LinksScreenProps = {
  difficulty: PuzzleDifficulty;
  store: SaveStore;
  progress: Progress;
  /** Aggiorna i progressi in memoria dopo costo, rimborso o vittoria. */
  onProgress: (progress: Progress) => void;
  onExit: () => void;
  /** Seme della partita; assente: casuale. I test lo fissano. */
  seed?: number;
};

/** Collega le coppie: la partita con le regole di `linksPuzzle.ts` dentro la cornice comune dei rompicapi (`PuzzleFrame`). */
export function LinksScreen({ difficulty, store, progress, onProgress, onExit, seed }: LinksScreenProps) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const svgs = useTileSvgs();
  const palette = levelPalette(1);
  const [game, setGame] = useState<LinksState>(() => createLinks(difficulty, ANIMAL_DESIGNS, seed ?? Math.floor(Math.random() * 2 ** 31)));
  // Il dito si muove più in fretta di quanto si ridisegni: i gesti leggono sempre lo stato più nuovo da qui
  const latest = useRef(game);
  const update = (next: LinksState) => {
    latest.current = next;
    setGame(next);
  };
  const session = usePuzzleSession({ id: 'links', difficulty, store, progress, onProgress, onExit, canRefund: canRefundLinks(game) });
  const { phase, finish, audio } = session;
  const { message, show } = useTimedMessage();
  const won = isLinksWon(game);
  const playing = phase === 'playing' && !won;

  useEffect(() => {
    if (!won || phase !== 'playing') return;
    const timer = setTimeout(() => finish(linksStars(game), game.hintsUsed > 0), LINKS_WIN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [won, phase, finish, game]);

  const n = game.size;
  const cell = linksCellSize(n, width, height);
  const board = linksBoardSize(n, cell);
  const art = cell * CELL.art;

  const touch = (x: number, y: number, step: (state: LinksState, index: number) => LinksState) => {
    if (phase !== 'playing') return;
    const index = linksCellAt(x, y, n, cell);
    if (index < 0) return;
    const next = step(latest.current, index);
    if (next !== latest.current) update(next);
  };

  /** Il dito si alza: la coppia è collegata (`match`) o il tracciato sparisce (`blocked`). */
  const release = () => {
    const { state, outcome } = endDrag(latest.current);
    if (outcome === 'none') return;
    update(state);
    if (outcome === 'connected') audio.match();
    else audio.blocked();
  };

  const pan = Gesture.Pan()
    .runOnJS(true)
    .maxPointers(1)
    .minDistance(0)
    .onBegin((e) => touch(e.x, e.y, startDrag))
    .onUpdate((e) => touch(e.x, e.y, dragTo))
    .onFinalize(release);

  const hint = () => {
    if (!playing) return;
    const next = hintLinks(latest.current);
    if (!next) {
      audio.blocked();
      show(t('aidNone'));
      return;
    }
    update(next);
    audio.select();
    show(t('aidPairs'), LINKS_HINT_MS);
  };

  return (
    <PuzzleFrame prefix="links" title={t('pz_pairs')} session={session} info={t('pzInfoPairs', { a: connectedCount(game), b: game.paths.length })} infoTestID="links-pairs" hintsUsed={game.hintsUsed} onHint={hint} note={message}>
      <View style={styles.content}>
        <Cardboard width={board} height={board} radius={GRID.radius} shadow={GRID.shadow} from={GRID.color} to={GRID.color}>
          <GestureDetector gesture={pan}>
            <View style={{ width: board, height: board }} collapsable={false} testID="links-board">
              {Array.from({ length: n * n }, (_, i) => {
                const owner = ownerOf(game, i);
                const pair = endAt(game, i);
                return (
                  <View
                    key={i}
                    style={[styles.cell, linksCellOrigin(i, n, cell), { width: cell, height: cell, backgroundColor: owner === undefined ? CELL.color : `${LINK_COLORS[owner % LINK_COLORS.length]}${CELL.tint}` }]}
                    testID={`links-cell-${i}`}
                  >
                    {pair !== undefined ? (
                      <>
                        {/* L'anello sta sotto il disegno, come il `box-shadow: inset` dell'originale */}
                        <View style={[StyleSheet.absoluteFill, styles.ring, { borderColor: LINK_COLORS[pair % LINK_COLORS.length] }]} testID={`links-ring-${i}`} />
                        <MiniTile slot={game.designs[pair]} svgs={svgs ?? []} palette={palette} width={art} height={art} flat testID={`links-animal-${i}`} />
                      </>
                    ) : owner !== undefined ? (
                      <Text fixed style={[styles.dot, { color: LINK_COLORS[owner % LINK_COLORS.length] }]} testID={`links-dot-${i}`}>
                        ●
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </GestureDetector>
        </Cardboard>
        <Text style={styles.note}>{t('pzTapPairs')}</Text>
      </View>
    </PuzzleFrame>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', gap: BODY_GAP },
  cell: { position: 'absolute', borderRadius: CELL.radius, alignItems: 'center', justifyContent: 'center' },
  ring: { borderRadius: CELL.radius, borderWidth: CELL.ring },
  dot: { fontSize: CELL.dot, fontWeight: '700' },
  // il margine in alto lascia posto all'ombra del pannello
  note: { fontFamily: fontFamilies.body, fontSize: DIF_NOTE.size, lineHeight: DIF_NOTE.size * DIF_NOTE.lineHeight, color: DIF_NOTE.caption, textAlign: 'center', marginTop: 2 },
});
