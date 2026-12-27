import React from 'react';
import { Filters} from "../../components/Filters/Filters";
import { Outlet } from 'react-router-dom';
import { SearchControl } from '../../components/SearchInput/SearchControl';
import { useIsMobileLayout } from '../../hooks/useIsMobileLayout';
import styles from './FiltersLayout.module.css';

export const FiltersLayout = () => {
    const isMobile = useIsMobileLayout();
    return (
        <>
            {isMobile && (
                <div className={styles.mobileSearch}>
                    <SearchControl />
                </div>
            )}
            <Filters/>
            <Outlet />
        </>
    )
}
