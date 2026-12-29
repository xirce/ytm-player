import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { skipToken } from '@reduxjs/toolkit/query';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import type { IPodcastDetails, IPodcastEpisodesPage } from '../../../../shared';
import { useGetPodcastQuery, useLazyGetPodcastContinuationQuery } from '../../apiClient';
import { TrackList } from '../../components/TrackList/TrackList';
import styles from './PodcastPage.module.css';

const PodcastDetails: React.FC<{ podcast: IPodcastDetails }> = ({ podcast }) => {
    const [more, setMore] = useState<IPodcastEpisodesPage>();
    const [loadMore, { isFetching, isError }] = useLazyGetPodcastContinuationQuery();
    const { show } = podcast;
    const continuation = more ? more.continuation : podcast.continuation;
    const episodes = Array.from(new Map(
        [...podcast.episodes, ...(more?.episodes ?? [])].map(episode => [episode.id, episode])
    ).values());

    const loadNextPage = async () => {
        if (!continuation || isFetching) return;
        try {
            const page = await loadMore({ id: show.id, continuation }).unwrap();
            setMore(previous => ({
                episodes: [...previous?.episodes ?? [], ...page.episodes.map(episode => ({
                    ...episode,
                    artist: { id: null, name: show.title },
                    imageUrl: episode.imageUrl || show.imageUrl
                }))],
                continuation: page.continuation === continuation ? null : page.continuation
            }));
        } catch {
            // The query state shows the error and keeps the button available for retry.
        }
    };

    return (
        <>
            <header className={styles.header}>
                {show.imageUrl && <img src={show.imageUrl} alt='' referrerPolicy='no-referrer' />}
                <div>
                    <h1>{show.title}</h1>
                    {show.author && <p>{show.author}</p>}
                </div>
            </header>
            <TrackList title='Выпуски' source={episodes} />
            {!episodes.length && !continuation && <p>Выпуски не найдены.</p>}
            {continuation && (
                <button type='button' className={styles.loadMore} onClick={loadNextPage} disabled={isFetching}>
                    {isFetching ? 'Загружаем…' : 'Показать ещё выпуски'}
                    {!isFetching && <KeyboardArrowDownRoundedIcon fontSize='small' />}
                </button>
            )}
            {isError && <p role='alert'>Не удалось загрузить следующие выпуски.</p>}
        </>
    );
};

export const PodcastPage: React.FC = () => {
    const { id } = useParams();
    const { currentData, isFetching } = useGetPodcastQuery(id ?? skipToken);
    if (!currentData) return isFetching
        ? <p role='status'>Загружаем подкаст…</p>
        : <p role='alert'>Не удалось загрузить подкаст.</p>;
    return <PodcastDetails key={currentData.show.id} podcast={currentData} />;
};
