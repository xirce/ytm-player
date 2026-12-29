import React, { useState } from 'react';
import { Popover, Slider } from '@mui/material';
import { PODCAST_PLAYBACK_RATES, type PodcastPlaybackRate } from '../../utils/playerPersistence';
import styles from './PlayerControls.module.css';

interface PodcastPlaybackSpeedProps {
    rate: PodcastPlaybackRate;
    onChange: (rate: PodcastPlaybackRate) => void;
}

const speedMarks = PODCAST_PLAYBACK_RATES.map((rate, index) => ({ value: index, label: rate + '×' }));

export const PodcastPlaybackSpeed: React.FC<PodcastPlaybackSpeedProps> = ({ rate, onChange }) => {
    const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
    const close = () => setAnchor(null);

    return (
        <>
            <button type='button' className={styles.iconBtn + ' ' + styles.playbackSpeedButton}
                aria-label={'Скорость воспроизведения, ' + rate + '×'}
                title='Скорость воспроизведения'
                aria-haspopup='dialog'
                aria-expanded={Boolean(anchor)}
                onClick={event => setAnchor(event.currentTarget)}>
                {rate}×
            </button>
            <Popover
                anchorEl={anchor}
                anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
                transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                open={Boolean(anchor)}
                onClose={close}
                disableScrollLock
                PaperProps={{
                    className: styles.playbackSpeedPanel,
                    role: 'dialog',
                    'aria-labelledby': 'podcast-speed-title'
                }}
            >
                <div className={styles.playbackSpeedHeader}>
                    <span id='podcast-speed-title'>Скорость воспроизведения</span>
                    <span className={styles.playbackSpeedValue}>{rate}×</span>
                </div>
                <div className={styles.playbackSpeedScale}>
                    <Slider
                        aria-labelledby='podcast-speed-title'
                        getAriaValueText={index => PODCAST_PLAYBACK_RATES[index] + '×'}
                        value={PODCAST_PLAYBACK_RATES.indexOf(rate)}
                        min={0}
                        max={speedMarks.length - 1}
                        step={1}
                        marks={speedMarks}
                        onChange={(_, index) => {
                            if (typeof index === 'number') onChange(PODCAST_PLAYBACK_RATES[index]);
                        }}
                    />
                </div>
            </Popover>
        </>
    );
};
