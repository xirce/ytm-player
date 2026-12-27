import React from 'react';
import { IAlbumInfo } from '../../../../shared';
import { PlaylistBase } from './PlaylistBase';

export interface IAlbumProps {
    info: IAlbumInfo;
    coverCard?: boolean;
}

export const Album: React.FC<IAlbumProps> = React.memo(({ info, coverCard }) => {
    return <PlaylistBase info={info} link={`/album/${info.id}`} coverCard={coverCard} />;
});
