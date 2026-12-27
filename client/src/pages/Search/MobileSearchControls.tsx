import React from 'react';
import { SearchControl } from '../../components/SearchInput/SearchControl';
import { SearchFilters } from './SearchFilters';
import styles from './MobileSearch.module.css';

export const MobileSearchControls: React.FC = () => (
    <>
        <div className={styles.searchBox}>
            <SearchControl />
        </div>
        <SearchFilters className={styles.filters} />
    </>
);
