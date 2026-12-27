import React from 'react';
import type { IArtistInfo } from '../../../../shared';
import { MobileStickyHeader } from '../../components/MobileStickyHeader/MobileStickyHeader';
import styles from './ArtistHeader.module.css';
import desktopStyles from './DesktopArtist.module.css';
import mobileStyles from './MobileArtist.module.css';

interface ArtistHeaderProps {
    info: IArtistInfo;
    isMobile: boolean;
}

export const ArtistHeader: React.FC<ArtistHeaderProps> = React.memo(({ info, isMobile }) => {
    const viewportStyles = isMobile ? mobileStyles : desktopStyles;

    return (
        <MobileStickyHeader title={info.name} headerClassName={`${styles.container} ${viewportStyles.header}`}
            showStickyPanel={isMobile}>
            <div className={styles.imageContainer}>
                <img
                    className={styles.image}
                    src={info.imageUrl}
                    alt={info.name}
                    referrerPolicy='no-referrer'
                />
            </div>
            <div className={`${styles.info} ${viewportStyles.info}`}>
                <h1 className={styles.name}>{info.name}</h1>
            </div>
        </MobileStickyHeader>
    );
});
