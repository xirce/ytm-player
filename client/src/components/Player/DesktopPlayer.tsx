import React from 'react';
import { Link } from 'react-router-dom';
import Grid from '@mui/material/Grid';
import QueueMusicRoundedIcon from '@mui/icons-material/QueueMusicRounded';
import { PlayerTransport } from './PlayerTransport';
import { TrackInfo } from './TrackInfo';
import { TrackRatingControls } from './TrackRatingControls';
import { VolumeControl } from './VolumeControl';
import type { PlaybackController } from './usePlaybackController';
import styles from './PlayerControls.module.css';

export const DesktopPlayer: React.FC<{ playback: PlaybackController }> = ({ playback }) => {
    const { currentTrack, displayedTrack, progressPlayer, isCrossfading } = playback;
    const visibility = currentTrack ? 'visible' : 'hidden';
    return (
        <div style={{ visibility }}>
            <Grid
                data-player-panel
                container
                className={`${styles.container} ${styles.mini}`}
                justifyContent='center'
                alignItems='center'
                direction='row'
                visibility={visibility}
            >
                <Grid item xs className={styles.trackInfoColumn} data-player-layer='full'>
                    <TrackInfo source={displayedTrack} />
                    {displayedTrack?.id && displayedTrack.kind !== 'podcast' && <TrackRatingControls trackId={displayedTrack.id} />}
                </Grid>
                <Grid item xs={4} className={styles.trackControlColumn} data-player-layer='full' data-player-controls>
                    <PlayerTransport playback={playback} />
                </Grid>
                <Grid container item xs justifyContent='center' className={styles.volumeColumn} data-player-layer='full'>
                    <Grid item xs={8}>
                        <VolumeControl player={progressPlayer} ignorePlayerVolumeChanges={isCrossfading} />
                    </Grid>
                    <Grid item className={styles.queueButton}>
                        <Link to='/queue'>
                            <button className={styles.iconBtn} title='Очередь'>
                                <QueueMusicRoundedIcon />
                            </button>
                        </Link>
                    </Grid>
                </Grid>
            </Grid>
        </div>
    );
};
