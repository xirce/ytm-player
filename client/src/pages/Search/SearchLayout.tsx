import React, { lazy } from 'react';
import { Outlet } from 'react-router-dom';
import { AsyncView } from '../../components/AsyncView/AsyncView';
import { useIsMobileLayout } from '../../hooks/useIsMobileLayout';
import { SearchFilters } from './SearchFilters';
import desktopStyles from './DesktopSearch.module.css';
import mobileStyles from './MobileSearch.module.css';

const MobileSearchControls = lazy(() => import(/* webpackChunkName: "mobile-search-controls" */ './MobileSearchControls')
    .then(({ MobileSearchControls }) => ({ default: MobileSearchControls })));

export interface SearchLayoutContext {
    groupedResultsClassName: string;
}

export const SearchLayout: React.FC = () => {
    const isMobile = useIsMobileLayout();
    const styles = isMobile ? mobileStyles : desktopStyles;
    const context: SearchLayoutContext = { groupedResultsClassName: styles.groupedResults };

    return (
        <>
            {isMobile ? (
                <AsyncView pending={<div className={mobileStyles.controlsPlaceholder} aria-hidden='true' />}>
                    <MobileSearchControls />
                </AsyncView>
            ) : <SearchFilters className={desktopStyles.filters} />}
            <Outlet context={context} />
        </>
    );
};
