import React from 'react';
import type { IAlbumInfo } from '../../../../shared';
import { PlaylistItem } from '../../components/PlaylistItem/PlaylistItem';
import desktopStyles from './DesktopArtist.module.css';
import mobileStyles from './MobileArtist.module.css';

interface ArtistDiscographyProps {
    albums: IAlbumInfo[];
    singles: IAlbumInfo[];
    isMobile: boolean;
}

interface ReleasesProps {
    title: string;
    releases: IAlbumInfo[];
    className: string;
}

const Releases: React.FC<ReleasesProps> = ({ title, releases, className }) => (
    <>
        <h2>{title}</h2>
        <div className={className}>
            {releases.map(release => <PlaylistItem info={release} key={release.id} />)}
        </div>
    </>
);

export const ArtistDiscography: React.FC<ArtistDiscographyProps> = ({ albums, singles, isMobile }) => {
    const { releases } = isMobile ? mobileStyles : desktopStyles;
    return (
        <>
            <Releases title='Альбомы' releases={albums} className={releases} />
            {singles.length > 0 && <Releases title='Синглы и EP' releases={singles} className={releases} />}
        </>
    );
};
