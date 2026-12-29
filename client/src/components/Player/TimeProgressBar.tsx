import React, { useEffect, useRef, useState } from 'react';
import Grid from '@mui/material/Grid';
import { MediaPlayer, MediaPlayerClass } from './ShakaPlayerAdapter';
import { formatSeconds } from '../../utils/formatting';
import { SliderWrapper } from '../Slider/SliderWrapper';
import { loadPlayerProgress } from '../../utils/playerPersistence';
import styles from './TimeProgressBar.module.css';

export interface ITimeProgressBarProps {
    player: MediaPlayerClass;
    canReadImmediately?: boolean;
    trackId?: string;
    fallbackDuration?: number | null;
    compact?: boolean;
}

export const TimeProgressBar: React.FC<ITimeProgressBarProps> = React.memo(({
    player,
    canReadImmediately = false,
    trackId,
    fallbackDuration,
    compact = false
}) => {
    const cachedProgress = loadPlayerProgress();
    const cachedForInitialTrack = cachedProgress?.trackId === trackId ? cachedProgress : undefined;
    const initialPosition = cachedForInitialTrack?.position ?? 0;
    const initialDuration = cachedForInitialTrack
        ? cachedForInitialTrack.duration ?? fallbackDuration ?? 0
        : fallbackDuration ?? 0;
    const [currentTime, setCurrentTime] = useState(initialPosition);
    const isDragging = useRef(false);
    const pendingSeek = useRef<{ position: number; requestedAt: number }>();
    const [duration, setDuration] = useState(initialDuration);

    const formattedCurrentTime = formatSeconds(currentTime);
    const formattedDuration = formatSeconds(duration);
    const sliderMax = Number.isFinite(duration) && duration > 0 ? Math.ceil(duration) : 1;
    const sliderValue = duration > 0 && currentTime >= duration
        ? sliderMax : Math.min(sliderMax, Math.floor(currentTime));

    useEffect(() => {
        const media = player.getVideoElement();
        const onTimeUpdate = () => {
            if (isDragging.current || media?.seeking) return;
            const time = player.time() || 0;
            const seek = pendingSeek.current;
            // Some browsers deliver queued time updates from before the seek.
            if (seek && Math.abs(time - seek.position) >= 1 && performance.now() - seek.requestedAt < 2000) return;
            pendingSeek.current = undefined;
            setCurrentTime(time);
            setDuration(current => current || player.duration() || 0);
        };
        const onSeeked = () => {
            if (media?.seeking) return;
            pendingSeek.current = undefined;
            onTimeUpdate();
        };

        const onMetadataLoaded = () => {
            const dur = player.duration() || 0;
            setDuration(dur);
        };

        player.on(MediaPlayer.events.PLAYBACK_TIME_UPDATED, onTimeUpdate);
        player.on(MediaPlayer.events.PLAYBACK_METADATA_LOADED, onMetadataLoaded);
        media?.addEventListener('seeked', onSeeked);

        return () => {
            player.off(MediaPlayer.events.PLAYBACK_TIME_UPDATED, onTimeUpdate);
            player.off(MediaPlayer.events.PLAYBACK_METADATA_LOADED, onMetadataLoaded);
            media?.removeEventListener('seeked', onSeeked);
        };
    }, [player, trackId]);

    const startDrag = () => {
        isDragging.current = true;
    };

    const changeCurrentTime = (_event: Event, value: number) => {
        startDrag();
        setCurrentTime(Math.min(value, duration));
    };

    const commitCurrentTime = (_event: Event | React.SyntheticEvent, value: number) => {
        isDragging.current = false;
        if (!Number.isFinite(duration) || duration <= 0) return;
        const position = Math.min(value, duration);
        pendingSeek.current = { position, requestedAt: performance.now() };
        setCurrentTime(position);
        player.seek(position);
    };

    useEffect(() => {
        // A newly displayed player may already have a source attached,
        // but still be between source attachment and stream initialization.
        // Reading time/duration in that window throws; player events fill these
        // values as soon as the stream is ready.
        const cached = loadPlayerProgress();
        const cachedForTrack = cached?.trackId === trackId ? cached : undefined;
        isDragging.current = false;
        pendingSeek.current = undefined;
        setCurrentTime(canReadImmediately
            ? player.time() ?? cachedForTrack?.position ?? 0
            : cachedForTrack?.position || 0);
        setDuration(canReadImmediately
            ? player.duration() || cachedForTrack?.duration || fallbackDuration || 0
            : cachedForTrack?.duration || fallbackDuration || 0);
        // Finishing a crossfade changes canReadImmediately, but keeps the same
        // player. Resetting on that flag change would erase the known duration.
    }, [player, trackId]);

    if (compact) {
        const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
        return (
            <div className={styles.compactProgress} aria-hidden='true'>
                <div className={styles.compactProgressValue} style={{ width: `${progress * 100}%` }} />
            </div>
        );
    }

    return (
        <Grid container
            justifyContent='space-between'
            alignItems='center'
            direction='row'
            gap={1}
            fontSize='small'
            width='100%'
            minWidth={0}
        >
            <Grid item className={styles.elapsed} data-duration={formattedDuration}>
                <span className={styles.time}>{formattedCurrentTime}</span>
            </Grid>
            <Grid container item xs minWidth={0}>
                <SliderWrapper
                    value={sliderValue}
                    max={sliderMax}
                    step={1}
                    onChange={changeCurrentTime}
                    onChangeCommitted={commitCurrentTime}
                    onMouseDown={startDrag}
                    onTouchStart={startDrag}
                />
            </Grid>
            <Grid item><span className={styles.time}>{formattedDuration}</span></Grid>
        </Grid>
    );
});
