import React, { useEffect, useRef } from 'react';
import GoogleIcon from '@mui/icons-material/Google';
import SettingsRounded from '@mui/icons-material/SettingsRounded';
import { Link } from 'react-router-dom';
import { useGetYouTubeAuthStatusQuery } from '../../apiClient';
import { useIsMobileLayout } from '../../hooks/useIsMobileLayout';
import { HomeSection } from './HomeSection';
import { MobileHomeRefreshIndicator, useMobileHome } from './MobileHome';
import { isListenAgainSection } from './homeSections';
import { useHomeFeed } from './useHomeFeed';
import styles from './Home.module.css';
import desktopStyles from './DesktopHome.module.css';
import mobileStyles from './MobileHome.module.css';

export const HomePage: React.FC = () => {
    const isMobile = useIsMobileLayout();
    const auth = useGetYouTubeAuthStatusQuery();
    const isAuthenticated = auth.data?.status === 'authenticated';
    const canLoadRecommendations = auth.data?.status === 'authenticated'
        && auth.data.musicRecommendationsAvailable;
    const { home, sections, continuation, continuationState, feedRevision, refresh, loadNextPage } =
        useHomeFeed(canLoadRecommendations);
    const { mainRef, expandedSection, toggleListenAgain, pull } =
        useMobileHome(isMobile, sections, canLoadRecommendations, refresh);
    const loadMoreRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const target = loadMoreRef.current;
        if (!target || !continuation || expandedSection) return;
        const observer = new IntersectionObserver(entries => {
            if (entries[0].isIntersecting) loadNextPage();
        }, { rootMargin: '400px 0px' });
        observer.observe(target);
        return () => observer.disconnect();
    }, [continuation, loadNextPage, expandedSection]);

    if (auth.isLoading) {
        return <h1>Загружаем рекомендации...</h1>;
    }
    if (!isAuthenticated) {
        return (
            <div className={styles.message}>
                <h1>Персональные рекомендации</h1>
                <p>Войдите через Google, чтобы открыть свою главную страницу.</p>
                <a className={styles.messageAction} href='/api/auth/google/start'>
                    <GoogleIcon />
                    <span>Войти через Google</span>
                </a>
            </div>
        );
    }
    if (auth.data && auth.data.status === 'authenticated' && !auth.data.musicRecommendationsAvailable) {
        return (
            <div className={styles.message}>
                <h1>Для рекомендаций нужна cookie-авторизация</h1>
                <p>
                    Подключите YouTube Music на странице аккаунта, вставив Cookie из авторизованного запроса.
                </p>
                <Link className={styles.messageAction} to='/account'>
                    <SettingsRounded />
                    <span>Открыть настройки</span>
                </Link>
            </div>
        );
    }
    if ((home.isLoading || home.isFetching) && !home.data && !sections.length) {
        return <h1>Загружаем рекомендации...</h1>;
    }
    if (home.error && !sections.length) return <h1>Не удалось загрузить рекомендации</h1>;
    if (!sections.length) return <h1>Рекомендации пока пусты</h1>;

    const viewportStyles = isMobile ? mobileStyles : desktopStyles;

    return (
        <main className={`${styles.container} ${viewportStyles.feed}`} ref={mainRef} data-pull-phase={pull.phase} style={{
            transform: `translate3d(0, ${pull.distance}px, 0)`,
            transition: pull.phase === 'pulling' || pull.phase === 'armed'
                ? 'none' : 'transform 180ms ease-out'
        }}>
            {isMobile && <MobileHomeRefreshIndicator pull={pull} />}
            {(expandedSection ? [expandedSection] : sections).map(section => (
                <HomeSection
                    key={`${feedRevision}:${section.title}`}
                    section={section}
                    mobile={isMobile ? {
                        mode: section === expandedSection ? 'expanded' : isListenAgainSection(section) ? 'carousel' : 'grid',
                        onToggle: toggleListenAgain
                    } : undefined}
                />
            ))}
            {!expandedSection && <div className={styles.loadMore} ref={loadMoreRef}>
                {continuationState.isFetching && 'Загружаем ещё рекомендации...'}
                {continuationState.isError && 'Не удалось загрузить следующие рекомендации'}
            </div>}
        </main>
    );
};
