import React from 'react';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import {
    PauseRounded, PlayArrowRounded, RepeatOneRounded, RepeatRounded, ShuffleRounded,
    SkipNextRounded, SkipPreviousRounded
} from '@mui/icons-material';
import { TimeProgressBar } from './TimeProgressBar';
import { PodcastChapters } from './PodcastChapters';
import { PodcastPlaybackSpeed } from './PodcastPlaybackSpeed';
import type { PlaybackController } from './usePlaybackController';
import styles from './PlayerControls.module.css';

interface TransportProps {
    playback: PlaybackController;
}

const PlayAndNextButtons: React.FC<TransportProps> = ({ playback }) => (
    <>
        <button className={styles.iconBtn} data-player-play onClick={playback.togglePlaying} aria-label={playback.isPlaying ? 'Пауза' : 'Воспроизвести'}>
            {playback.isPlaying ? <PauseRounded fontSize='large' /> : <PlayArrowRounded fontSize='large' />}
        </button>
        <button className={styles.iconBtn} onClick={playback.next} aria-label='Следующий трек'>
            <SkipNextRounded fontSize='large' />
        </button>
    </>
);

const PlaybackProgress: React.FC<TransportProps & { compact?: boolean }> = ({ playback, compact }) => (
    <TimeProgressBar
        player={playback.progressPlayer}
        canReadImmediately={playback.canReadProgress()}
        trackId={playback.displayedTrack?.id}
        fallbackDuration={playback.displayedTrack?.duration}
        compact={compact}
    />
);

export const MiniPlayerTransport: React.FC<TransportProps> = ({ playback }) => (
    <>
        <PlayAndNextButtons playback={playback} />
        <PlaybackProgress playback={playback} compact />
    </>
);

export const PlayerTransport: React.FC<TransportProps> = ({ playback }) => (
    <Stack className={styles.trackControlStack}>
        <Grid className={styles.transportControls} data-player-transport container justifyContent='center' alignItems='center'
            data-podcast-controls={playback.displayedTrack?.kind === 'podcast' || undefined}
            gap={playback.displayedTrack?.kind === 'podcast' ? { xs: 0.25, md: 1 } : 2} marginBottom={1}>
            {playback.displayedTrack?.kind === 'podcast'
                ? <PodcastChapters key={playback.displayedTrack.id} episodeId={playback.displayedTrack.id} playback={playback} />
                : <button className={`${styles.iconBtn} ${styles.mobileSecondaryControl}`} onClick={playback.shuffle}>
                    <ShuffleRounded />
                </button>}
            <button className={styles.iconBtn} onClick={playback.previous}>
                <SkipPreviousRounded fontSize='large' />
            </button>
            <PlayAndNextButtons playback={playback} />
            {playback.displayedTrack?.kind === 'podcast'
                ? <PodcastPlaybackSpeed rate={playback.podcastPlaybackRate} onChange={playback.changePodcastPlaybackRate} />
                : <button className={`${styles.iconBtn} ${styles.mobileSecondaryControl}`} onClick={playback.toggleRepeat}>
                    {playback.repeat ? <RepeatOneRounded /> : <RepeatRounded />}
                </button>}
        </Grid>
        <PlaybackProgress playback={playback} />
    </Stack>
);
