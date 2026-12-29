import React from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { skipToken } from '@reduxjs/toolkit/query';
import type { ISearchResponse } from '../../../../shared';
import { useSearchQuery } from '../../apiClient';
import { SearchResultLists } from './SearchResultLists';

export const FilteredSearchPage: React.FC = () => {
    const [params] = useSearchParams();
    const { type } = useParams();
    const query = params.get('q');
    const { data, isFetching } = useSearchQuery(query ? { query, type } : skipToken);

    if (!query) return null;

    if (isFetching) {
        return <h1>Загружаю...</h1>;
    }

    if (type === 'artists' && data) {
        return <SearchResultLists results={{ artists: data as ISearchResponse['artists'] }} />;
    }

    if (type === 'playlists' && data) {
        return <SearchResultLists results={{ playlists: data as ISearchResponse['playlists'] }} />;
    }

    if (type === 'tracks' && data) {
        return <SearchResultLists results={{ tracks: data as ISearchResponse['tracks'] }} />;
    }

    if (type === 'albums' && data) {
        return <SearchResultLists results={{ albums: data as ISearchResponse['albums'] }} />;
    }

    return <h1>Что-то пошло не так</h1>;
};
