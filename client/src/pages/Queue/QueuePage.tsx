import React, { useRef } from 'react';
import { FormControlLabel, Switch } from '@mui/material';
import { QueueList } from '../../components/Queue/QueueList';
import { useAppAction, useAppSelector } from '../../store';
import { getAutoplay, getAutoplaySource, getTracks } from '../../store/player';
import styles from './QueuePage.module.css';

export const QueuePage: React.FC = React.memo(() => {
    const { setAutoplay } = useAppAction();
    const autoplay = useAppSelector(getAutoplay);
    const autoplaySource = useAppSelector(getAutoplaySource);
    const hasTracks = useAppSelector(state => getTracks(state).length > 0);
    const containerRef = useRef<HTMLDivElement>(null);
    const list = <QueueList containerRef={containerRef} padding={16} />;

    if (!hasTracks) return list;

    return (
        <div>
            <div className={styles.heading}>
                <h2>Очередь</h2>
                <FormControlLabel
                    control={<Switch checked={autoplay} onChange={(_, value) => setAutoplay(value)} />}
                    label='Автовоспроизведение'
                />
            </div>
            {autoplay && autoplaySource && (
                <p>Радио построено на основе трека «<strong>{autoplaySource.title}</strong>»</p>
            )}
            {list}
        </div>
    );
});
