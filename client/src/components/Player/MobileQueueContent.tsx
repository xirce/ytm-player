import React, { useLayoutEffect, useRef } from 'react';
import { QueueList } from '../Queue/QueueList';
import { useAppSelector } from '../../store';
import { getCurrentTrack, getTracks } from '../../store/player';
import styles from './MobileQueueContent.module.css';

interface MobileQueueContentProps {
    autoScrollCurrent: boolean;
    scrollToCurrentRequest: number;
}

export const MobileQueueContent: React.FC<MobileQueueContentProps> = React.memo(({
    autoScrollCurrent,
    scrollToCurrentRequest
}) => {
    const currentTrackId = useAppSelector(state => getCurrentTrack(state)?.id);
    const hasTracks = useAppSelector(state => getTracks(state).length > 0);
    const containerRef = useRef<HTMLDivElement>(null);
    const handledScrollRequestRef = useRef(0);
    const previousCurrentTrackIdRef = useRef(currentTrackId);

    useLayoutEffect(() => {
        const trackChanged = previousCurrentTrackIdRef.current !== currentTrackId;
        const requestChanged = handledScrollRequestRef.current !== scrollToCurrentRequest;
        previousCurrentTrackIdRef.current = currentTrackId;
        handledScrollRequestRef.current = scrollToCurrentRequest;
        if (!autoScrollCurrent || !scrollToCurrentRequest || (!requestChanged && !trackChanged)) return;

        let frame = 0;
        const startScroll = () => {
            frame = requestAnimationFrame(() => {
                const container = containerRef.current;
                const current = container?.querySelector<HTMLElement>('[data-current-track="true"]');
                if (!container || !current) return;
                container.style.setProperty('--queue-scroll-tail', `${Math.max(0, container.clientHeight - current.offsetHeight)}px`);
                const from = container.scrollTop;
                const to = Math.max(0, from + current.getBoundingClientRect().top - container.getBoundingClientRect().top);
                const distance = to - from;
                const duration = Math.min(420, Math.max(220, Math.abs(distance) * 0.45));
                let startedAt: number | undefined;
                const animate = (time: number) => {
                    startedAt ??= time;
                    const progress = Math.min(1, (time - startedAt) / duration);
                    const eased = progress < 0.5
                        ? 2 * progress * progress
                        : 1 - Math.pow(-2 * progress + 2, 2) / 2;
                    container.scrollTop = from + distance * eased;
                    if (progress < 1) frame = requestAnimationFrame(animate);
                };
                frame = requestAnimationFrame(animate);
            });
        };
        const delay = requestChanged ? window.setTimeout(startScroll, 1000) : undefined;
        if (!requestChanged) startScroll();
        return () => {
            if (delay !== undefined) window.clearTimeout(delay);
            cancelAnimationFrame(frame);
        };
    }, [autoScrollCurrent, scrollToCurrentRequest, currentTrackId]);

    const list = <QueueList containerRef={containerRef} className={styles.list} padding={8} />;
    return hasTracks ? <div className={styles.container}>{list}</div> : list;
});
