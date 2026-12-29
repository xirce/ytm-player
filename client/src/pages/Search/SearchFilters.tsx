import React from 'react';
import { Link, NavLink, useSearchParams } from 'react-router-dom';
import styles from './SearchFilters.module.css';

const filters = [
    { type: 'tracks', label: 'Треки' },
    { type: 'albums', label: 'Альбомы' },
    { type: 'artists', label: 'Артисты' },
    { type: 'playlists', label: 'Плейлисты' },
    { type: 'podcasts', label: 'Подкасты' }
];

export const SearchFilters: React.FC<{ className: string }> = ({ className }) => {
    const [params] = useSearchParams();
    const query = encodeURIComponent(params.get('q') ?? '');
    const getPath = (type: string) => `/search${type ? `/${type}` : ''}?q=${query}`;

    return (
        <div className={`${styles.container} ${className}`}>
            {filters.map(({ type, label }) => (
                <NavLink
                    key={type}
                    className={({ isActive }) => isActive ? `${styles.item} ${styles.active}` : styles.item}
                    to={getPath(type)}
                >
                    {label}
                </NavLink>
            ))}
            <Link className={styles.item} to={getPath('')}>Показать всё</Link>
        </div>
    );
};
