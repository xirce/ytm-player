import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ITrackBase, IPodcastEpisode, IPodcastProgress } from '../../../../shared';
import { useGetYouTubeAuthStatusQuery } from '../../apiClient';
import {
    cachePodcastProgress, fetchPodcastProgress, mergePodcastProgress, readPodcastProgress, syncPodcastProgress
} from '../../utils/podcastProgress';
import type { MediaPlayerClass } from './ShakaPlayerAdapter';

const checkpointIntervalMs = 10_000;

interface ResumeState {
    key: object;
    progress: IPodcastProgress | undefined;
}

interface ActiveEpisode {
    account: string | null;
    episode: IPodcastEpisode;
    lastSave: number;
    position: number;
    started: boolean;
    completed: boolean;
    resumeSeek: boolean;
}

export function usePodcastProgress(track: ITrackBase | undefined, player: MediaPlayerClass) {
    const id = track?.kind === 'podcast' ? track.id : undefined;
    const { data: auth, isLoading } = useGetYouTubeAuthStatusQuery(undefined, { skip: !id });
    const account = auth?.status === 'authenticated' ? auth.user.id ?? null : null;
    const key = useMemo(() => id ? { id, account } : undefined, [id, account]);
    const [resume, setResume] = useState<ResumeState>();
    const active = useRef<ActiveEpisode>();

    useEffect(() => {
        if (!id || !key || isLoading) return;
        const local = () => readPodcastProgress(account).filter(entry => entry.episode.id === id);
        if (!account) {
            setResume({ key, progress: local()[0] });
            return;
        }

        const controller = new AbortController();
        let cancelled = false;
        const timeout = window.setTimeout(() => controller.abort(), 2500);
        void fetchPodcastProgress(account, id, controller.signal).catch(() => null).then(remote => {
            if (cancelled) return;
            const [progress] = mergePodcastProgress(local(), remote ? [remote] : []);
            if (progress && (!remote || progress.sampledAt > remote.sampledAt)) syncPodcastProgress(account, progress);
            setResume({ key, progress });
        }).finally(() => window.clearTimeout(timeout));
        return () => {
            cancelled = true;
            controller.abort();
            window.clearTimeout(timeout);
        };
    }, [account, id, isLoading, key]);

    const checkpoint = useCallback((completed = false, force = false) => {
        const session = active.current;
        if (!session?.started || session.completed) return;
        const now = Date.now();
        if (!force && now - session.lastSave < checkpointIntervalMs) return;
        const position = player.time();
        const duration = player.duration();
        if (!Number.isFinite(position) || position < 0 || !Number.isFinite(duration) || duration <= 0) return;
        if (!completed && Math.abs(position - session.position) < 0.1) return;
        const progress: IPodcastProgress = {
            episode: { ...session.episode, duration },
            position: Math.min(position, duration),
            completed,
            sampledAt: Math.max(now, session.lastSave + 1)
        };
        session.lastSave = progress.sampledAt;
        session.position = progress.position;
        session.completed = completed;
        cachePodcastProgress(session.account, progress);
        if (session.account) syncPodcastProgress(session.account, progress);
    }, [player]);

    useEffect(() => {
        const media = player.getVideoElement();
        if (!key || !media) return;
        const flush = () => checkpoint(false, true);
        const onPlaying = () => {
            if (!active.current) return;
            active.current.started = true;
            active.current.completed = false;
        };
        const onSeeked = () => {
            if (!active.current) return;
            if (active.current.resumeSeek) {
                active.current.resumeSeek = false;
                if (Math.abs(player.time() - active.current.position) < 0.5) return;
            }
            if (player.time() < player.duration()) active.current.completed = false;
            active.current.started = true;
            flush();
        };
        const onTimeUpdate = () => {
            if (!media.paused && !media.seeking) checkpoint();
        };
        const onVisibilityChange = () => {
            if (document.visibilityState === 'hidden') flush();
        };
        const onOnline = () => {
            const progress = readPodcastProgress(account).find(entry => entry.episode.id === id);
            if (progress && account) syncPodcastProgress(account, progress);
        };
        media.addEventListener('playing', onPlaying);
        media.addEventListener('pause', flush);
        media.addEventListener('seeked', onSeeked);
        media.addEventListener('timeupdate', onTimeUpdate);
        document.addEventListener('visibilitychange', onVisibilityChange);
        window.addEventListener('pagehide', flush);
        window.addEventListener('online', onOnline);
        return () => {
            flush();
            active.current = undefined;
            media.removeEventListener('playing', onPlaying);
            media.removeEventListener('pause', flush);
            media.removeEventListener('seeked', onSeeked);
            media.removeEventListener('timeupdate', onTimeUpdate);
            document.removeEventListener('visibilitychange', onVisibilityChange);
            window.removeEventListener('pagehide', flush);
            window.removeEventListener('online', onOnline);
        };
    }, [account, checkpoint, id, key, player]);

    const ready = !key || (!isLoading && resume?.key === key);
    const activate = () => {
        if (track?.kind !== 'podcast' || !ready || active.current) return;
        const progress = resume?.progress;
        const duration = player.duration();
        const position = progress && !progress.completed && progress.position < duration ? progress.position : 0;
        active.current = {
            episode: { ...track, kind: 'podcast' }, account, position,
            lastSave: progress?.sampledAt ?? Date.now(),
            started: false, completed: false, resumeSeek: position > 0
        };
        if (position > 0) player.seek(position);
    };

    return { ready, activate, complete: () => checkpoint(true, true) };
}
