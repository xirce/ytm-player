import React, { useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { PlayerWrapper } from '../../components/Player/PlayerWrapper';
import { useIsMobileLayout } from '../../hooks/useIsMobileLayout';
import { DesktopHeader } from '../Desktop/DesktopHeader';
import { MobileNavigation } from '../Mobile/MobileNavigation';
import desktopStyles from '../Desktop/DesktopLayout.module.css';
import mobileStyles from '../Mobile/MobileLayout.module.css';
import styles from './Layout.module.css';
import { ScrollContainerContext } from './ScrollContainerContext';

export const Layout: React.FC = () => {
    const isMobile = useIsMobileLayout();
    const viewportStyles = isMobile ? mobileStyles : desktopStyles;
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const { pathname, search } = useLocation();

    useLayoutEffect(() => {
        const container = scrollContainerRef.current;
        if (!container) return;
        container.scrollTop = 0;
        container.scrollLeft = 0;
    }, [pathname, search]);

    return (
        <ScrollContainerContext.Provider value={scrollContainerRef}>
            <div className={styles.iosStatusBarBlurGuard} aria-hidden='true' />
            {isMobile ? <MobileNavigation /> : <DesktopHeader />}
            <div className={`${styles.container} ${viewportStyles.container}`} ref={scrollContainerRef}>
                <div className={`${styles.content} ${viewportStyles.content}`}>
                    <Outlet />
                </div>
            </div>
            <PlayerWrapper />
        </ScrollContainerContext.Provider>
    );
}
