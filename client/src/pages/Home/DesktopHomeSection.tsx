import React from 'react';
import type { HomeSectionLayout } from '../../../../shared';
import { HomeSectionItems } from './HomeSectionItems';
import commonStyles from './Home.module.css';
import styles from './DesktopHome.module.css';

export const DesktopHomeSection: React.FC<{ title: string; layout?: HomeSectionLayout }> = ({ title, layout, children }) => (
    <section className={commonStyles.section}>
        <div className={`${commonStyles.sectionHeading} ${styles.sectionHeading}`}>
            <h2>{title}</h2>
        </div>
        <HomeSectionItems title={title} gridClassName={styles.items} layout={layout}>{children}</HomeSectionItems>
    </section>
);
