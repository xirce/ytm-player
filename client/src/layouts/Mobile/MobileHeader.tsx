import React from 'react';
import PersonRounded from '@mui/icons-material/PersonRounded';
import { Link, NavLink } from 'react-router-dom';
import { useGetYouTubeAuthStatusQuery } from '../../apiClient';
import styles from './MobileHeader.module.css';

export const MobileHeader: React.FC = () => {
    const { data: auth } = useGetYouTubeAuthStatusQuery();
    const user = auth?.status === 'authenticated' ? auth.user : undefined;
    const initial = user && (user.name.trim() || user.email.trim()).charAt(0).toUpperCase();

    return (
        <header className={styles.container} aria-label='Шапка приложения'>
            <Link to='/' className={styles.home}>UNISON</Link>
            {user && (
                <NavLink to='/account' className={styles.account} aria-label='Аккаунт' title='Аккаунт'>
                    {user.pictureUrl ? (
                        <img src={user.pictureUrl} className={styles.avatar} alt='' referrerPolicy='no-referrer' />
                    ) : (
                        <span className={`${styles.avatar} ${styles.initial}`} aria-hidden='true'>
                            {initial || <PersonRounded />}
                        </span>
                    )}
                </NavLink>
            )}
        </header>
    );
};
