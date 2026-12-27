import React from 'react';
import Stack from '@mui/material/Stack';
import type { IAlbumInfo, IPlaylistInfo, ITrackBase } from '../../../../shared';
import { useIsMobileLayout } from '../../hooks/useIsMobileLayout';
import { MobileStickyHeader } from '../MobileStickyHeader/MobileStickyHeader';
import { PlaylistInfo } from '../PlaylistInfo/PlaylistInfo';
import { TrackList } from '../TrackList/TrackList';
import styles from './CollectionDetails.module.css';
import desktopStyles from './DesktopCollectionDetails.module.css';
import mobileStyles from './MobileCollectionDetails.module.css';

interface CollectionDetailsProps {
    info: IAlbumInfo | IPlaylistInfo;
    tracks: ITrackBase[];
    showPlayCount?: boolean;
}

export const CollectionDetails: React.FC<CollectionDetailsProps> = ({ info, tracks, showPlayCount, children }) => {
    const isMobile = useIsMobileLayout();
    const viewportStyles = isMobile ? mobileStyles : desktopStyles;

    return (
        <>
            {/* Keep scroll measurements and track rows mounted when the layout changes. */}
            <MobileStickyHeader title={info.name} showStickyPanel={isMobile}>
                <Stack className={`${styles.header} ${viewportStyles.header}`} direction='column' alignItems='center'>
                    <div className={styles.imageContainer}>
                        <img className={styles.image} src={info.imageUrl} alt={info.name} referrerPolicy='no-referrer' />
                    </div>
                    <div>
                        <h2>{info.name}</h2>
                        <PlaylistInfo source={info} centered />
                    </div>
                </Stack>
            </MobileStickyHeader>
            <TrackList source={tracks} showPlayCount={showPlayCount} />
            {children}
        </>
    );
};
