import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { IHomeItem, IHomeSection } from '../../../../shared';
import { useLazyGetHomeSectionQuery } from '../../apiClient';
import { Artist } from '../../components/SearchResult/Artist';
import { Album } from '../../components/SearchResult/Album';
import { Playlist } from '../../components/SearchResult/Playlist';
import { Track } from '../../components/Track/Track';
import { DesktopHomeSection } from './DesktopHomeSection';
import { MobileHomeSection, type MobileHomeSectionOptions } from './MobileHomeSection';
import { isQuickPicksSection, uniqueItems } from './homeSections';

const LIST_BATCH_SIZE = 18;

interface HomeSectionProps {
    section: IHomeSection;
    mobile?: MobileHomeSectionOptions;
}

export const HomeSection: React.FC<HomeSectionProps> = ({ section, mobile }) => {
    const expanded = mobile?.mode === 'expanded';
    const endRef = useRef<HTMLDivElement>(null);
    const [extraItems, setExtraItems] = useState<IHomeItem[]>([]);
    const [cursor, setCursor] = useState(section.continuation);
    const [visibleCount, setVisibleCount] = useState(LIST_BATCH_SIZE);
    const [loadSection, sectionRequest] = useLazyGetHomeSectionQuery();
    const loadingRef = useRef(false);
    const items = uniqueItems([...section.items, ...extraItems]);

    useEffect(() => {
        setExtraItems([]);
        setCursor(section.continuation);
        setVisibleCount(LIST_BATCH_SIZE);
    }, [section]);

    const loadMore = useCallback(() => {
        if (visibleCount < items.length) {
            setVisibleCount(count => count + LIST_BATCH_SIZE);
        }
        // Fetch while revealing the last buffered batch, not after it runs out.
        if (cursor && !loadingRef.current && visibleCount + LIST_BATCH_SIZE >= items.length) {
            loadingRef.current = true;
            void loadSection(cursor, true).unwrap().then(page => {
                loadingRef.current = false;
                setExtraItems(current => uniqueItems([...current, ...page.items]));
                setCursor(page.continuation);
                setVisibleCount(count => Math.max(count, visibleCount + LIST_BATCH_SIZE));
            }).catch(() => { loadingRef.current = false; });
        }
    }, [cursor, items.length, loadSection, visibleCount]);

    useEffect(() => {
        const target = endRef.current;
        if (!expanded || !target || sectionRequest.isError || (visibleCount >= items.length && !cursor)) return;
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) loadMore();
        }, { rootMargin: '0px 0px 1200px 0px' });
        observer.observe(target);
        return () => observer.disconnect();
    }, [expanded, cursor, items.length, visibleCount, loadMore, sectionRequest.isError]);

    const isQuickPicks = isQuickPicksSection(section);
    const layout = expanded ? undefined : section.layout;
    const coverCard = layout?.type === 'covers' || (Boolean(mobile) && layout?.type !== 'rows');
    const tracks = items
        .filter((item): item is Extract<typeof item, { type: 'track' }> => item.type === 'track')
        .map(item => item.data);

    const renderItem = (item: IHomeItem) => {
        const key = `${item.type}-${item.data.id}`;
        switch (item.type) {
            case 'track':
                return <Track source={tracks} index={tracks.indexOf(item.data)} showPlayCount
                    showDuration={!isQuickPicks} compactPlayCount={isQuickPicks} coverCard={coverCard}
                    playWithRadioQueue key={key} />;
            case 'album': return <Album info={item.data} coverCard={coverCard} key={key} />;
            case 'playlist': return <Playlist info={item.data} coverCard={coverCard} key={key} />;
            case 'artist': return <Artist info={item.data} coverCard={coverCard} key={key} />;
        }
    };

    if (!mobile) {
        return <DesktopHomeSection title={section.title} layout={layout}>{items.map(renderItem)}</DesktopHomeSection>;
    }

    return (
        <MobileHomeSection
            {...mobile}
            title={section.title}
            layout={layout}
            items={expanded ? items.slice(0, visibleCount) : items}
            renderItem={renderItem}
            endRef={endRef}
            isFetching={sectionRequest.isFetching}
            isError={sectionRequest.isError}
            loadMore={loadMore}
        />
    );
};
