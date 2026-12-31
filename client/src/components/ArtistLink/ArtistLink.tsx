import React from "react";
import { Link, LinkProps } from 'react-router-dom';
import { IArtistInfoBase } from "../../../../shared";

export interface IArtistLinkProps {
    info: IArtistInfoBase;
}

export const ArtistLink = React.forwardRef<HTMLAnchorElement, Omit<LinkProps, 'to'> & IArtistLinkProps>(
    function ArtistLink({ info, children, ...rest }, ref) {
        return <Link {...rest} ref={ref} to={`/artist/${info?.id}`}>
            {children ?? info?.name}
        </Link>
    }
);
