import React from 'react';
import { Link, LinkProps } from 'react-router-dom';
import { ITrackBase } from '../../../../shared';

export interface IAlbumLinkProps {
    info: NonNullable<ITrackBase['album']>;
}

export const AlbumLink = React.forwardRef<HTMLAnchorElement, Omit<LinkProps, 'to'> & IAlbumLinkProps>(
    function AlbumLink({ info, children, ...rest }, ref) {
        return <Link {...rest} ref={ref} to={`/album/${info.id}`}>
            {children ?? info.name}
        </Link>;
    }
);
