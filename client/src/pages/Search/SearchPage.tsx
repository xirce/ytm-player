import React from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import Stack from '@mui/material/Stack';
import { skipToken } from '@reduxjs/toolkit/dist/query';
import type { ISearchResponse } from '../../../../shared';
import { useSearchQuery } from '../../apiClient';
import type { SearchLayoutContext } from './SearchLayout';
import { SearchResultLists } from './SearchResultLists';
import styles from './Search.module.css';

export const SearchPage: React.FC = () => {
    const [params] = useSearchParams();
    const { groupedResultsClassName } = useOutletContext<SearchLayoutContext>();
    const query = params.get('q');
    const { data, error, isLoading } = useSearchQuery(query ? { query } : skipToken);

    if (isLoading) {
        return <h1>Загружаю...</h1>;
    }

    if (error) {
        return <h1>Что-то пошло не так</h1>;
    }

    return (
        <Stack className={`${styles.container} ${groupedResultsClassName}`} justifyContent='left' alignItems='stretch' direction='column'>
            <SearchResultLists results={query ? data as ISearchResponse | undefined : undefined} />
        </Stack>
    );
}
