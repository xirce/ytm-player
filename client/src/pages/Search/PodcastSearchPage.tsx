import React, { useEffect, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { skipToken } from '@reduxjs/toolkit/query';
import type { IPodcastSearch } from '../../../../shared';
import { useListPodcastProgressQuery, useSearchPodcastsQuery, useGetYouTubeAuthStatusQuery } from '../../apiClient';
import { List } from '../../components/List/List';
import { TrackList } from '../../components/TrackList/TrackList';
import { mergePodcastProgress, podcastProgressEvent, readPodcastProgress } from '../../utils/podcastProgress';
import type { SearchLayoutContext } from './SearchLayout';
import resultStyles from '../../components/SearchResult/SearchResult.module.css';
import styles from './Search.module.css';

const normalizeSearch = (text: string) => text.normalize('NFKC').toLowerCase().replace(/ё/g, 'е').trim();

const ContinuePodcasts: React.FC<{ query: string; results?: IPodcastSearch }> = ({ query, results }) => {
    const { data: auth, isLoading } = useGetYouTubeAuthStatusQuery();
    const account = auth?.status === 'authenticated' ? auth.user.id ?? null : null;
    const { currentData, refetch } = useListPodcastProgressQuery(account ?? skipToken, { refetchOnMountOrArgChange: true });
    const [, refreshLocal] = useState(0);

    useEffect(() => {
        const refresh = () => refreshLocal(version => version + 1);
        window.addEventListener(podcastProgressEvent, refresh);
        window.addEventListener('storage', refresh);
        return () => {
            window.removeEventListener(podcastProgressEvent, refresh);
            window.removeEventListener('storage', refresh);
        };
    }, []);

    useEffect(() => {
        if (!account) return;
        const refresh = () => { void refetch(); };
        window.addEventListener('focus', refresh);
        return () => window.removeEventListener('focus', refresh);
    }, [account, refetch]);

    if (isLoading) return null;
    const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
    const matchingEpisodeIds = new Set(results?.episodes.map(episode => episode.id));
    const matchingShows = new Set(results?.shows.map(show => normalizeSearch(show.title)));
    const progress = mergePodcastProgress(readPodcastProgress(account), currentData ?? [])
        .filter(({ completed, position, episode }) => {
            if (completed || position <= 0) return false;
            const show = normalizeSearch(episode.artist.name);
            const text = normalizeSearch(episode.title) + ' ' + show;
            return matchingEpisodeIds.has(episode.id) || matchingShows.has(show) || terms.every(term => text.includes(term));
        })
        .slice(0, 20);
    return <TrackList
        title='Продолжить прослушивание'
        source={progress.map(entry => entry.episode)}
        resumePositions={new Map(progress.map(entry => [entry.episode.id, entry.position]))}
    />;
};

export const PodcastSearchPage: React.FC = () => {
    const [params] = useSearchParams();
    const query = params.get('q')?.trim() ?? '';
    const { groupedResultsClassName } = useOutletContext<SearchLayoutContext>();
    const { currentData, isFetching, isError } = useSearchPodcastsQuery(query || skipToken);

    return (
        <div className={styles.container + ' ' + groupedResultsClassName}>
            <ContinuePodcasts query={query} results={currentData} />
            {!query && <p>Введите название подкаста или выпуска.</p>}
            {isFetching && !currentData && <p role='status'>Ищем подкасты…</p>}
            {isError && <p role='alert'>Не удалось найти подкасты. Попробуйте ещё раз.</p>}
            {currentData && (
                <>
                    <List title='Шоу' source={currentData.shows} renderItem={show => (
                        <Link className={resultStyles.container} to={'/podcast/' + encodeURIComponent(show.id)}>
                            <span className={resultStyles.content}>
                                <span className={resultStyles.imageContainer}>
                                    {show.imageUrl && <img className={resultStyles.image} src={show.imageUrl} alt='' referrerPolicy='no-referrer' />}
                                </span>
                                <span className={resultStyles.infoContainer}>
                                    <span className={resultStyles.name}>{show.title}</span>
                                    {show.author && <span>{show.author}</span>}
                                </span>
                            </span>
                        </Link>
                    )} />
                    <TrackList title='Выпуски' source={currentData.episodes} />
                    {!currentData.shows.length && !currentData.episodes.length && <p>Подкасты не найдены.</p>}
                </>
            )}
        </div>
    );
};
