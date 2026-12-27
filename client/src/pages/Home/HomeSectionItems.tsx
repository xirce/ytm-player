import React from 'react';
import type { HomeSectionLayout } from '../../../../shared';
import styles from './Home.module.css';

interface HomeSectionItemsProps {
    title: string;
    gridClassName: string;
    layout?: HomeSectionLayout;
}

export const HomeSectionItems: React.FC<HomeSectionItemsProps> = ({ title, gridClassName, layout, children }) => {
    if (!layout) return <div className={gridClassName}>{children}</div>;

    const rows = layout.type === 'rows'
        ? Math.min(layout.rowsPerColumn, React.Children.count(children))
        : 1;
    return (
        <div
            className={`${styles.shelf} ${layout.type === 'rows' ? styles.rowShelf : styles.coverShelf}`}
            style={{ gridTemplateRows: `repeat(${rows}, auto)` }}
            role='region'
            aria-label={`${title}: карусель`}
            tabIndex={0}
        >
            {children}
        </div>
    );
};
