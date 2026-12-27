import React, { useMemo, type RefObject } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import DraggableList from 'react-draggable-list';
import { QueueTrack, type QueueTrackOptions } from '../Track/QueueTrack';
import type { ITrackProps } from '../Track/Track';
import { useAppAction, useAppSelector } from '../../store';
import { getCurrentTrack, getTrackListItems } from '../../store/player';
import styles from './QueueList.module.css';

interface QueueListProps {
    containerRef: RefObject<HTMLDivElement>;
    padding: number;
    className?: string;
}

export const QueueList: React.FC<QueueListProps> = ({ containerRef, padding, className }) => {
    const { setTracks, setTrackIndex } = useAppAction();
    const items = useAppSelector(getTrackListItems);
    const currentTrack = useAppSelector(getCurrentTrack);
    const dragByHandle = useMediaQuery('(max-width: 700px), (pointer: coarse)');
    const rowOptions = useMemo<QueueTrackOptions>(() => ({ dragByHandle }), [dragByHandle]);

    const handleListChange = (newList: ReadonlyArray<ITrackProps>, _movedItem: ITrackProps, oldIndex: number, newIndex: number) => {
        if (newIndex === oldIndex) return;
        const newTrackList = newList.map(item => item.source[item.index]);
        const nextCurrentIndex = newTrackList.findIndex(track => track.id === currentTrack?.id);
        setTracks(newTrackList);
        if (nextCurrentIndex >= 0) setTrackIndex(nextCurrentIndex);
    };

    if (!items.length) return <p className={styles.empty}>Очередь пуста</p>;

    return (
        <div ref={containerRef} className={className} data-player-queue-list>
            <DraggableList<ITrackProps, QueueTrackOptions, QueueTrack>
                unsetZIndex
                constrainDrag
                padding={padding}
                itemKey={item => `${item.source[item.index]?.id ?? 'track'}-${item.index}`}
                template={QueueTrack}
                commonProps={rowOptions}
                list={items}
                onMoveEnd={handleListChange}
                container={() => containerRef.current || document.body}
            />
        </div>
    );
};
