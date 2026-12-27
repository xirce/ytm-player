import React from 'react';
import commonStyles from './Home.module.css';
import styles from './DesktopHome.module.css';

export const DesktopHomeSection: React.FC<{ title: string }> = ({ title, children }) => (
    <section className={commonStyles.section}>
        <div className={`${commonStyles.sectionHeading} ${styles.sectionHeading}`}>
            <h2>{title}</h2>
        </div>
        <div className={styles.items}>{children}</div>
    </section>
);
