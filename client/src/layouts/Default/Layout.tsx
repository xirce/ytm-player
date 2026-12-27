import React, { lazy, useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AsyncView } from '../../components/AsyncView/AsyncView';
import { PlayerWrapper } from '../../components/Player/PlayerWrapper';
import { useIsMobileLayout } from '../../hooks/useIsMobileLayout';
import { MobileHeader } from '../Mobile/MobileHeader';
import { MobileNavigation } from '../Mobile/MobileNavigation';
import desktopStyles from '../Desktop/DesktopLayout.module.css';
import mobileStyles from '../Mobile/MobileLayout.module.css';
import styles from './Layout.module.css';
import { ScrollContainerContext } from './ScrollContainerContext';

const DesktopHeader = lazy(() => import(/* webpackChunkName: "desktop-header" */ '../Desktop/DesktopHeader')
    .then(({ DesktopHeader }) => ({ default: DesktopHeader })));

export const Layout: React.FC = () => {
    const isMobile = useIsMobileLayout();
    const viewportStyles = isMobile ? mobileStyles : desktopStyles;
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const { pathname, search } = useLocation();
    const rootPath = pathname.toLowerCase().split('/')[1];
    const showMobileHeader = isMobile && ['', 'search', 'library', 'history', 'account', 'queue'].includes(rootPath);

    useLayoutEffect(() => {
        const container = scrollContainerRef.current;
        if (!container) return;
        container.scrollTop = 0;
        container.scrollLeft = 0;
    }, [pathname, search]);

    return (
        <ScrollContainerContext.Provider value={scrollContainerRef}>
            <div className={styles.iosStatusBarBlurGuard} aria-hidden='true' />
            {isMobile ? <MobileNavigation /> : (
                <AsyncView pending={<div className={desktopStyles.headerPlaceholder} aria-hidden='true' />}>
                    <DesktopHeader />
                </AsyncView>
            )}
            <div
                className={`${styles.container} ${viewportStyles.container}${showMobileHeader ? ` ${mobileStyles.withHeader}` : ''}`}
                ref={scrollContainerRef}
            >
                {showMobileHeader && <MobileHeader />}
                <div className={`${styles.content} ${viewportStyles.content}`}>
                    <Outlet />
                </div>
            </div>
            <PlayerWrapper />
        </ScrollContainerContext.Provider>
    );
}
