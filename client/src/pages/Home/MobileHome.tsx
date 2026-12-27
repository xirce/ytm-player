import React, { useEffect, useRef } from 'react';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import { useSearchParams } from 'react-router-dom';
import type { IHomeSection } from '../../../../shared';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useScrollContainerRef } from '../../layouts/Default/ScrollContainerContext';
import { isListenAgainSection } from './homeSections';
import styles from './MobileHome.module.css';

export const useMobileHome = (
    isMobile: boolean,
    sections: IHomeSection[],
    canLoadRecommendations: boolean,
    refresh: () => Promise<void>
) => {
    const scrollContainerRef = useScrollContainerRef();
    const [searchParams, setSearchParams] = useSearchParams();
    const mainRef = useRef<HTMLElement>(null);
    const expandedSection = isMobile && searchParams.get('section') === 'listen-again'
        ? sections.find(isListenAgainSection) : undefined;

    const toggleListenAgain = () => {
        const next = new URLSearchParams(searchParams);
        if (expandedSection) next.delete('section');
        else next.set('section', 'listen-again');
        setSearchParams(next);
    };

    useEffect(() => {
        if (expandedSection) mainRef.current?.scrollIntoView({ block: 'start' });
    }, [expandedSection]);

    const pull = usePullToRefresh({
        scrollContainerRef,
        disabled: !isMobile || !canLoadRecommendations || Boolean(expandedSection) || !sections.length,
        onRefresh: refresh
    });

    return { mainRef, expandedSection, toggleListenAgain, pull };
};

export const MobileHomeRefreshIndicator: React.FC<{ pull: ReturnType<typeof usePullToRefresh> }> = ({ pull }) => (
    <div
        className={styles.pullIndicator}
        role='status'
        aria-live='polite'
        aria-label={pull.phase === 'refreshing' ? 'Обновляем рекомендации' : 'Потяните для обновления'}
        aria-hidden={pull.phase === 'idle'}
        style={{ opacity: pull.progress }}
    >
        <RefreshRounded style={pull.phase === 'refreshing'
            ? undefined : { transform: `rotate(${pull.progress * 300}deg)` }} />
    </div>
);
