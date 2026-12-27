import React from 'react';
import HomeRounded from '@mui/icons-material/HomeRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import LibraryMusicRounded from '@mui/icons-material/LibraryMusicRounded';
import { NavLink } from 'react-router-dom';
import styles from './MobileNavigation.module.css';

export const MobileNavigation: React.FC = () => (
    <header className={styles.container} data-player-navigation>
        <nav className={styles.navigation} aria-label='Основная навигация'>
            <NavLink to='/' end className={({ isActive }) => isActive ? styles.activeNavItem : styles.navItem}>
                <HomeRounded />
                <span>Главная</span>
            </NavLink>
            <NavLink to='/search' className={({ isActive }) => isActive ? styles.activeNavItem : styles.navItem}>
                <SearchRounded />
                <span>Поиск</span>
            </NavLink>
            <NavLink to='/history' className={({ isActive }) => isActive ? styles.activeNavItem : styles.navItem}>
                <LibraryMusicRounded />
                <span>Библиотека</span>
            </NavLink>
        </nav>
    </header>
);
