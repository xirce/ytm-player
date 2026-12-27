import React from 'react';
import Grid from '@mui/material/Grid';
import { Link, NavLink } from 'react-router-dom';
import { YouTubeAuthControl } from '../../components/Auth/YouTubeAuthControl';
import { SearchControl } from '../../components/SearchInput/SearchControl';
import styles from './DesktopHeader.module.css';

export const DesktopHeader: React.FC = () => {
    return (
        <header className={styles.container}>
            <Grid container justifyContent='space-between' alignItems='center' direction='row'>
                <Grid item xs={4}>
                    <div className={styles.navigation}>
                        <Link className={styles.home} to='/'>UNISON</Link>
                        <NavLink className={styles.library} to='/library'>Библиотека</NavLink>
                    </div>
                </Grid>
                <Grid item xs={4}>
                    <SearchControl />
                </Grid>
                <Grid item xs={4} className={styles.auth}>
                    <YouTubeAuthControl />
                </Grid>
            </Grid>
        </header>
    );
};
