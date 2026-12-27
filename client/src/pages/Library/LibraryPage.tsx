import React from 'react';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import FavoriteBorderRounded from '@mui/icons-material/FavoriteBorderRounded';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import { Link } from 'react-router-dom';
import styles from './LibraryPage.module.css';

export const LibraryPage: React.FC = () => (
    <main className={styles.page}>
        <h1 id='library-title'>Библиотека</h1>
        <nav aria-labelledby='library-title'>
            <ul className={styles.items}>
                <li>
                    <Link to='/history' className={styles.item}>
                        <HistoryRounded />
                        <span>История прослушиваний</span>
                        <ChevronRightRounded className={styles.chevron} />
                    </Link>
                </li>
                <li>
                    <Link to='/playlist/LM' className={styles.item}>
                        <FavoriteBorderRounded />
                        <span>Понравившаяся музыка</span>
                        <ChevronRightRounded className={styles.chevron} />
                    </Link>
                </li>
            </ul>
        </nav>
    </main>
);
