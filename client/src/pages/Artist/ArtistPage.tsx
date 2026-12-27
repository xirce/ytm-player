import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useGetArtistQuery, useGetArtistTracksQuery } from '../../apiClient';
import { TrackList } from '../../components/TrackList/TrackList';
import { useIsMobileLayout } from '../../hooks/useIsMobileLayout';
import { ArtistHeader } from './ArtistHeader';
import { ArtistDiscography } from './ArtistDiscography';
import styles from './Artist.module.css';

export const ArtistPage: React.FC = () => {
    const { id } = useParams();
    const isMobile = useIsMobileLayout();
    const { isLoading, data } = useGetArtistQuery(id as string);
    const allTracks = useGetArtistTracksQuery(id as string);

    if (isLoading) {
        return <h1 style={{ color: 'white' }}>ЗАГРУЖАЮ...</h1>
    }

    if (!data) {
        return <h1>Что-то пошло не так</h1>
    }

    const to = `/artist/${id}/tracks`;
    const topSongs = allTracks.data?.tracks.slice(0, 5) ?? data.topSongs ?? data.tracks;

    return (
        <>
            <ArtistHeader info={data.info} isMobile={isMobile} />
            <div className={styles.tracks}>
                <TrackList title='Треки' source={topSongs} showPlayCount />
                <div>
                    <Link to={to}>Показать всё</Link>
                </div>
            </div>
            <ArtistDiscography albums={data.albums} singles={data.singles} isMobile={isMobile} />
        </>
    );
};
