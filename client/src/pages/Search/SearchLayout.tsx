import React from 'react';
import { Outlet } from 'react-router-dom';
import { useIsMobileLayout } from '../../hooks/useIsMobileLayout';
import { MobileSearchControls } from './MobileSearchControls';
import { SearchFilters } from './SearchFilters';
import desktopStyles from './DesktopSearch.module.css';
import mobileStyles from './MobileSearch.module.css';

export interface SearchLayoutContext {
    groupedResultsClassName: string;
}

export const SearchLayout: React.FC = () => {
    const isMobile = useIsMobileLayout();
    const styles = isMobile ? mobileStyles : desktopStyles;
    const context: SearchLayoutContext = { groupedResultsClassName: styles.groupedResults };

    return (
        <>
            {isMobile ? <MobileSearchControls /> : <SearchFilters className={desktopStyles.filters} />}
            <Outlet context={context} />
        </>
    );
};
