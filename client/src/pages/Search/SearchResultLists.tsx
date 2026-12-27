import React from 'react';
import type { ISearchResponse } from '../../../../shared';
import { List } from '../../components/List/List';
import { Album } from '../../components/SearchResult/Album';
import { Artist } from '../../components/SearchResult/Artist';
import { Playlist } from '../../components/SearchResult/Playlist';
import { TrackList } from '../../components/TrackList/TrackList';

interface SearchResultListsProps {
    results?: Partial<ISearchResponse>;
}

export const SearchResultLists: React.FC<SearchResultListsProps> = ({ results }) => (
    <>
        <List title='Артисты' source={results?.artists} renderItem={artist => <Artist info={artist} />} />
        {results?.tracks && <TrackList title='Треки' source={results.tracks} />}
        <List title='Плейлисты' source={results?.playlists} renderItem={playlist => <Playlist info={playlist} />} />
        <List title='Альбомы' source={results?.albums} renderItem={album => <Album info={album} />} />
    </>
);
