import type { IPodcastChapter, IPodcastDetails, IPodcastEpisode, IPodcastEpisodesPage, IPodcastShow } from '../../shared';
import { getThumbnailUrl } from './index';

type Raw = Record<string, unknown>;

const object = (value: unknown): Raw | undefined =>
    value && typeof value === 'object' && !Array.isArray(value) ? value as Raw : undefined;
const array = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const string = (value: unknown): string => typeof value === 'string' ? value : '';
const at = (data: unknown, ...keys: string[]): unknown =>
    keys.reduce<unknown>((current, key) => object(current)?.[key], data);

function* renderers(data: unknown, ...names: string[]): Generator<Raw> {
    if (Array.isArray(data)) {
        for (const child of data) yield* renderers(child, ...names);
    } else if (object(data)) {
        for (const [key, child] of Object.entries(data as Raw)) {
            const renderer = object(child);
            if (renderer && names.includes(key)) yield renderer;
            yield* renderers(child, ...names);
        }
    }
}

const runs = (data: unknown) => array(at(data, 'runs'));
const text = (data: unknown) => string(at(data, 'simpleText')) || runs(data).map(run => string(at(run, 'text'))).join('');
const columnText = (row: Raw, index: number) =>
    at(array(row.flexColumns)[index], 'musicResponsiveListItemFlexColumnRenderer', 'text');
const rowNames = ['musicResponsiveListItemRenderer', 'musicMultiRowListItemRenderer', 'musicTwoRowItemRenderer', 'musicCardShelfRenderer'];
const episodeId = /^[\w-]{11}$/;
const showId = /^MPSP[\w-]+$/;
const timestamp = /^(?:(\d+):)?(\d{1,3}):([0-5]\d)$/;

const seconds = (value: string): number | undefined => {
    const match = timestamp.exec(value.trim());
    if (!match || (match[1] && Number(match[2]) >= 60)) return undefined;
    return Number(match[1] || 0) * 3600 + Number(match[2]) * 60 + Number(match[3]);
};

const durationSeconds = (value: string): number | undefined => {
    const formatted = value.replace(/^[\s•·]+/, '').trim();
    const exact = seconds(formatted);
    if (exact !== undefined) return exact;
    const units = /^(?:(\d+)\s*(?:hrs?|hours?|ч\.?)\s*)?(?:(\d+)\s*(?:min(?:utes?)?|мин\.?)\s*)?(?:(\d+)\s*(?:sec(?:onds?)?|сек\.?))?$/i.exec(formatted);
    if (!units || !units.slice(1).some(Boolean)) return undefined;
    return Number(units[1] || 0) * 3600 + Number(units[2] || 0) * 60 + Number(units[3] || 0);
};

const imageUrl = (row: Raw): string => {
    const [renderer] = renderers(row.thumbnail ?? row.thumbnailRenderer, 'musicThumbnailRenderer');
    const thumbnails = array(at(renderer, 'thumbnail', 'thumbnails'));
    return getThumbnailUrl(thumbnails.flatMap(item => {
        const url = string(at(item, 'url'));
        return url ? [{ url, width: Number(at(item, 'width')), height: Number(at(item, 'height')) }] : [];
    }));
};

const rowEndpoints = (row: Raw) => [
    row.onTap, row.navigationEndpoint,
    ...runs(row.title ?? columnText(row, 0)).map(run => at(run, 'navigationEndpoint')),
    ...Array.from(renderers(row.overlay ?? row.thumbnailOverlay, 'musicPlayButtonRenderer'), button => button.playNavigationEndpoint)
];

export function mapPodcastShows(contents: unknown): IPodcastShow[] {
    const shows = new Map<string, IPodcastShow>();
    for (const row of renderers(contents, ...rowNames)) {
        const id = rowEndpoints(row).map(endpoint => string(at(endpoint, 'browseEndpoint', 'browseId'))).find(id => showId.test(id));
        const title = text(row.title ?? columnText(row, 0)).trim();
        if (!id || !title || shows.has(id)) continue;
        const subtitle = runs(row.subtitle ?? columnText(row, 1));
        const author = subtitle.find(run => string(at(run, 'navigationEndpoint', 'browseEndpoint', 'browseId')).startsWith('UC'));
        shows.set(id, { id, title, author: string(at(author, 'text')), imageUrl: imageUrl(row) });
    }
    return [...shows.values()];
}

export function mapPodcastEpisodes(contents: unknown, show?: IPodcastShow): IPodcastEpisode[] {
    const episodes = new Map<string, IPodcastEpisode>();
    for (const row of renderers(contents, ...rowNames)) {
        const endpoints = rowEndpoints(row);
        const browseId = endpoints.map(endpoint => string(at(endpoint, 'browseEndpoint', 'browseId')))
            .find(id => id.startsWith('MPED') && episodeId.test(id.slice(4)));
        const watch = endpoints.map(endpoint => at(endpoint, 'watchEndpoint')).find(value =>
            at(value, 'watchEndpointMusicSupportedConfigs', 'watchEndpointMusicConfig', 'musicVideoType') === 'MUSIC_VIDEO_TYPE_PODCAST_EPISODE'
        );
        if (!show && !browseId && !watch) continue;
        const id = [
            string(at(watch, 'videoId')), browseId?.slice(4), string(at(row.playlistItemData, 'videoId')),
            ...endpoints.map(endpoint => string(at(endpoint, 'watchEndpoint', 'videoId')))
        ].find((id): id is string => !!id && episodeId.test(id));
        const title = text(row.title ?? columnText(row, 0)).trim();
        if (!id || !title || episodes.has(id)) continue;
        const subtitle = runs(row.subtitle ?? columnText(row, 1));
        const showRun = subtitle.find(run => showId.test(string(at(run, 'navigationEndpoint', 'browseEndpoint', 'browseId'))));
        const durationText = [
            ...Array.from(renderers(row.playbackProgress ?? row.progress, 'musicPlaybackProgressRenderer'), progress => text(progress.durationText)),
            ...array(row.fixedColumns).map(column => text(at(column, 'musicResponsiveListItemFixedColumnRenderer', 'text'))),
            ...subtitle.map(run => string(at(run, 'text')))
        ];
        const duration = durationText.map(durationSeconds).find(value => value !== undefined && value > 0);
        episodes.set(id, {
            id, title, kind: 'podcast', radioId: '',
            artist: { id: null, name: show?.title || string(at(showRun, 'text')) },
            imageUrl: imageUrl(row) || show?.imageUrl || '',
            duration: duration ?? null
        });
    }
    return [...episodes.values()];
}

export function mapPodcastEpisodesPage(contents: unknown, show?: IPodcastShow): IPodcastEpisodesPage {
    const [shelf] = renderers(contents, 'musicShelfContinuation', 'musicShelfRenderer');
    const continuation = at(array(shelf?.continuations)[0], 'nextContinuationData', 'continuation');
    return {
        episodes: mapPodcastEpisodes(shelf?.contents ?? contents, show),
        continuation: string(continuation) || null
    };
}

export function mapPodcastDetails(id: string, contents: unknown): IPodcastDetails | undefined {
    const [header] = renderers(contents, 'musicResponsiveHeaderRenderer', 'musicDetailHeaderRenderer');
    const title = text(header?.title).trim();
    if (!header || !title) return undefined;
    const show = { id, title, author: text(header.straplineTextOne), imageUrl: imageUrl(header) };
    const [layout] = renderers(contents, 'twoColumnBrowseResultsRenderer');
    return { show, ...mapPodcastEpisodesPage(layout?.secondaryContents ?? contents, show) };
}

function validChapters(chapters: IPodcastChapter[]): IPodcastChapter[] {
    const unique = new Map<number, IPodcastChapter>();
    for (const chapter of chapters) {
        if (Number.isFinite(chapter.start) && chapter.start >= 0 && chapter.title.trim() && !unique.has(chapter.start)) {
            unique.set(chapter.start, { ...chapter, title: chapter.title.trim() });
        }
    }
    return [...unique.values()].sort((first, second) => first.start - second.start);
}

export function mapPodcastChapters(contents: unknown): IPodcastChapter[] {
    const markers = Array.from(renderers(contents, 'chapterRenderer'), chapter => ({
        start: Number(chapter.timeRangeStartMillis ?? NaN) / 1000, title: text(chapter.title)
    }));
    const list = Array.from(renderers(contents, 'macroMarkersListItemRenderer'), item => ({
        start: seconds(text(item.timeDescription)) ?? NaN, title: text(item.title)
    }));
    return validChapters([...markers, ...list]);
}

export function mapPodcastDescriptionChapters(contents: unknown): IPodcastChapter[] {
    const [shelf] = renderers(contents, 'musicDescriptionShelfRenderer');
    const lines = text(shelf?.description).split(/\r?\n/);
    return validChapters(lines.flatMap(line => {
        const match = /^\s*(?:[-•]\s*)?\(?((?:\d+:)?\d{1,3}:[0-5]\d)\)?(?:\s+|\s*[-–—]\s*)(.+)$/.exec(line);
        return match ? [{ start: seconds(match[1]) ?? NaN, title: match[2].replace(/^[-–—]\s*/, '') }] : [];
    }));
}
