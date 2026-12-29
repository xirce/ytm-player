import { Router } from 'express';
import { requireUser } from '../middleware/appAuth';
import { asyncHandler, HttpError } from '../middleware/errors';
import { getRequiredParam } from '../middleware/validation';
import type { IPodcastProgress } from '../shared';
import { database } from '../utils/database';
import ytmusic from '../utils/YTMusicApiWrapper';

const router = Router();
const progressRouter = Router();
const parseEpisodeId = (id: string) => {
    if (!/^[\w-]{11}$/.test(id)) throw new HttpError(400, 'Invalid episode ID');
    return id;
};
const parseShowId = (id: string) => {
    if (!/^MPSP[\w-]{1,160}$/.test(id)) throw new HttpError(400, 'Invalid podcast ID');
    return id;
};

progressRouter.use(requireUser, (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.query.account !== req.user!.id) throw new HttpError(403, 'Podcast progress account changed');
    next();
});

progressRouter.get('/', asyncHandler(async (req, res) => {
    res.json(await database.listPodcastProgress(req.user!.id));
}));

progressRouter.get('/:id', asyncHandler(async (req, res) => {
    res.json(await database.getPodcastProgress(req.user!.id, parseEpisodeId(getRequiredParam(req, 'id'))));
}));

progressRouter.put('/:id', asyncHandler(async (req, res) => {
    const id = parseEpisodeId(getRequiredParam(req, 'id'));
    const { episode, position, completed, sampledAt } = req.body as Partial<IPodcastProgress> ?? {};
    if (!episode || episode.id !== id || episode.kind !== 'podcast' ||
        typeof episode.title !== 'string' || !episode.title.trim() || episode.title.length > 1000 ||
        typeof episode.artist?.name !== 'string' || episode.artist.name.length > 1000 ||
        typeof episode.imageUrl !== 'string' || episode.imageUrl.length > 2048 ||
        (episode.imageUrl !== '' && !/^https:\/\/[^/\s]+(?:\/|$)/i.test(episode.imageUrl)) ||
        (episode.duration !== null && (!Number.isFinite(episode.duration) || episode.duration <= 0)) ||
        typeof position !== 'number' || !Number.isFinite(position) || position < 0 ||
        typeof completed !== 'boolean' || typeof sampledAt !== 'number' ||
        !Number.isSafeInteger(sampledAt) || sampledAt <= 0 || sampledAt > Date.now() + 60_000) {
        throw new HttpError(400, 'Invalid podcast progress');
    }

    await database.savePodcastProgress(req.user!.id, {
        episode: {
            id, title: episode.title, kind: 'podcast', radioId: '',
            artist: { id: null, name: episode.artist.name }, imageUrl: episode.imageUrl, duration: episode.duration
        },
        position: episode.duration ? Math.min(position, episode.duration) : position,
        completed,
        sampledAt
    });
    res.status(204).end();
}));

router.use('/progress', progressRouter);

router.get('/episodes/:id/chapters', asyncHandler(async (req, res) => {
    res.json(await ytmusic.getPodcastChapters(parseEpisodeId(getRequiredParam(req, 'id'))));
}));

router.get('/shows/:id', asyncHandler(async (req, res) => {
    const id = parseShowId(getRequiredParam(req, 'id'));
    const show = await ytmusic.getPodcast(id);
    if (!show) throw new HttpError(404, 'Podcast not found');
    res.json(show);
}));

router.get('/shows/:id/continuation', asyncHandler(async (req, res) => {
    const id = parseShowId(getRequiredParam(req, 'id'));
    const continuation = req.query.continuation;
    if (typeof continuation !== 'string' || !continuation || continuation.length > 5000) {
        throw new HttpError(400, 'Invalid podcast continuation');
    }
    res.json(await ytmusic.getPodcastContinuation(id, continuation));
}));

export default router;
