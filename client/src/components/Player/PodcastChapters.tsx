import React, { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogTitle, List, ListItemButton, ListItemText, Menu, MenuItem, Tooltip } from '@mui/material';
import FormatListNumberedRoundedIcon from '@mui/icons-material/FormatListNumberedRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { useGetPodcastChaptersQuery } from '../../apiClient';
import { useIsMobileLayout } from '../../hooks/useIsMobileLayout';
import { formatSeconds } from '../../utils/formatting';
import type { PlaybackController } from './usePlaybackController';
import styles from './PlayerControls.module.css';
import chapterStyles from './PodcastChapters.module.css';

export const PodcastChapters: React.FC<{ episodeId: string; playback: PlaybackController }> = ({ episodeId, playback }) => {
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const anchor = useRef<HTMLButtonElement>(null);
    const isMobile = useIsMobileLayout();
    const { currentData: chapters, isFetching, isError, refetch } = useGetPodcastChaptersQuery(episodeId);
    const player = playback.progressPlayer;

    useEffect(() => {
        if (!open || !chapters) return;
        const update = () => {
            const position = player.time();
            setActive(chapters.reduce((current, chapter, index) => chapter.start <= position ? index : current, -1));
        };
        update();
        player.on('playbackTimeUpdated', update);
        return () => { player.off('playbackTimeUpdated', update); };
    }, [chapters, open, player]);

    const hasChapters = Boolean(chapters?.length);
    if (isMobile && !hasChapters) return <span aria-hidden='true' />;
    const openChapters = () => {
        if (hasChapters) setOpen(true);
        else if (isError && !isFetching) void refetch();
    };
    const disabled = !hasChapters && (isFetching || !isError);
    const chapterStatus = hasChapters ? 'Главы'
        : isFetching ? 'Загружаем главы…'
        : isError ? 'Не удалось загрузить главы. Нажмите, чтобы повторить.'
        : 'В этом выпуске нет таймкодов';
    const closeChapters = () => setOpen(false);

    const items = chapters?.map((chapter, index) => {
        const selected = active === index;
        const props = {
            className: chapterStyles.chapter,
            selected,
            'aria-current': selected ? 'true' as const : undefined,
            onClick: () => {
                if (!playback.canReadProgress()) return;
                const duration = player.duration();
                if (!Number.isFinite(duration) || chapter.start >= duration) return;
                player.seek(chapter.start);
                closeChapters();
            }
        };
        const label = <>
            <span className={chapterStyles.time}>{formatSeconds(chapter.start)}</span>
            <ListItemText className={chapterStyles.title} primary={chapter.title} />
        </>;
        return isMobile
            ? <ListItemButton component='button' key={chapter.start} {...props}>{label}</ListItemButton>
            : <MenuItem key={chapter.start} {...props}>{label}</MenuItem>;
    });

    return (
        <>
            <Tooltip describeChild title={chapterStatus} placement='top'>
                <button ref={anchor} type='button'
                    className={isMobile ? styles.iconBtn : styles.iconBtn + ' ' + chapterStyles.desktopButton}
                    onClick={openChapters} aria-label='Главы' aria-disabled={disabled || undefined}
                    aria-haspopup={hasChapters ? (isMobile ? 'dialog' : 'menu') : undefined}
                    aria-expanded={hasChapters ? open : undefined}>
                    <FormatListNumberedRoundedIcon />
                </button>
            </Tooltip>
            {isMobile ? <Dialog
                open={open}
                onClose={closeChapters}
                aria-labelledby='podcast-chapters-title'
                fullWidth
                maxWidth='xs'
                PaperProps={{ className: chapterStyles.paper }}
                classes={{ container: chapterStyles.mobile }}
            >
                <DialogTitle id='podcast-chapters-title' className={chapterStyles.heading}>
                    Главы
                    <button type='button' className={styles.iconBtn} onClick={closeChapters} aria-label='Закрыть главы'>
                        <CloseRoundedIcon />
                    </button>
                </DialogTitle>
                <DialogContent className={chapterStyles.content}>
                    <List component='div' disablePadding>{items}</List>
                </DialogContent>
            </Dialog> : <Menu
                anchorEl={anchor.current}
                anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
                transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                open={open}
                onClose={closeChapters}
                disableScrollLock
                PaperProps={{ className: chapterStyles.menu }}
                MenuListProps={{ 'aria-label': 'Главы' }}
            >
                {items}
            </Menu>}
        </>
    );
};
