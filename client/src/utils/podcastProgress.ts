import type { IPodcastProgress } from '../../../shared';

const storagePrefix = 'unison.podcasts.progress.';
export const podcastProgressEvent = 'unison:podcast-progress';
const storageKey = (account: string | null) => storagePrefix + (account ?? 'guest');

export function readPodcastProgress(account: string | null): IPodcastProgress[] {
    try {
        const values = JSON.parse(localStorage.getItem(storageKey(account)) ?? '[]');
        return Array.isArray(values) ? values : [];
    } catch {
        return [];
    }
}

export function mergePodcastProgress(local: IPodcastProgress[], remote: IPodcastProgress[]): IPodcastProgress[] {
    const episodes = new Map<string, IPodcastProgress>();
    for (const progress of [...remote, ...local]) {
        const previous = episodes.get(progress.episode.id);
        if (!previous || progress.sampledAt > previous.sampledAt) episodes.set(progress.episode.id, progress);
    }
    return Array.from(episodes.values()).sort((first, second) => second.sampledAt - first.sampledAt);
}

export function cachePodcastProgress(account: string | null, progress: IPodcastProgress): void {
    try {
        const values = mergePodcastProgress([progress], readPodcastProgress(account)).slice(0, 100);
        localStorage.setItem(storageKey(account), JSON.stringify(values));
        window.dispatchEvent(new Event(podcastProgressEvent));
    } catch {
        // Server synchronization can still work when local storage is unavailable.
    }
}

const progressUrl = (account: string, id: string) =>
    '/api/podcasts/progress/' + encodeURIComponent(id) + '?account=' + encodeURIComponent(account);

export async function fetchPodcastProgress(account: string, id: string, signal: AbortSignal): Promise<IPodcastProgress | null> {
    const response = await fetch(progressUrl(account, id), { signal, cache: 'no-store' });
    if (!response.ok) throw new Error('Podcast progress unavailable');
    return response.json();
}

export function syncPodcastProgress(account: string, progress: IPodcastProgress): void {
    void fetch(progressUrl(account, progress.episode.id), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(progress),
        keepalive: true
    }).catch(() => undefined);
}
