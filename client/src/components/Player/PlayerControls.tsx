import React, { lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useIsMobileLayout } from '../../hooks/useIsMobileLayout';
import { AsyncView } from '../AsyncView/AsyncView';
import { MediaPlayer, type MediaPlayerClass } from './ShakaPlayerAdapter';
import { PlaybackTimingPanel } from './PlaybackTimingPanel';
import { usePlaybackController, type PlaybackController } from './usePlaybackController';
import { useAppDispatch, useAppSelector } from '../../store';
import { getIsPlaying, playerSlice } from '../../store/player';
import { loadPlayerVolume } from '../../utils/playerPersistence';

const DesktopPlayer = lazy(() => import(/* webpackChunkName: "desktop-player" */ './DesktopPlayer')
    .then(({ DesktopPlayer }) => ({ default: DesktopPlayer })));
const MobilePlayer = lazy(() => import(/* webpackChunkName: "mobile-player" */ './MobilePlayer')
    .then(({ MobilePlayer }) => ({ default: MobilePlayer })));

type NavigatorWithAudioSession = Navigator & {
    audioSession?: {
        type: string;
    };
};

const createSilentAudio = () => {
    const sampleRate = 8000;
    const dataLength = sampleRate * 10;
    const buffer = new ArrayBuffer(44 + dataLength);
    const view = new DataView(buffer);
    const write = (offset: number, value: string) => {
        for (let index = 0; index < value.length; index++) view.setUint8(offset + index, value.charCodeAt(index));
    };

    write(0, 'RIFF');
    view.setUint32(4, 36 + dataLength, true);
    write(8, 'WAVEfmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate, true);
    view.setUint16(32, 1, true);
    view.setUint16(34, 8, true);
    write(36, 'data');
    view.setUint32(40, dataLength, true);
    new Uint8Array(buffer, 44).fill(128);
    return new Blob([buffer], { type: 'audio/wav' });
};

const ResponsivePlayer: React.FC<{ playback: PlaybackController }> = ({ playback }) => {
    const isMobile = useIsMobileLayout();
    const { pathname, search } = useLocation();
    const expanded = useAppSelector(state => state.player.isExpanded);
    const dispatch = useAppDispatch();

    useEffect(() => {
        dispatch(playerSlice.actions.setPlayerExpanded(false));
    }, [pathname, search, dispatch]);

    useEffect(() => {
        if (!isMobile && expanded) dispatch(playerSlice.actions.setPlayerExpanded(false));
    }, [isMobile, expanded, dispatch]);

    const View = isMobile ? MobilePlayer : DesktopPlayer;
    return (
        <AsyncView key={isMobile ? 'mobile' : 'desktop'}>
            <View playback={playback} />
        </AsyncView>
    );
};

interface PlayerPlaybackProps {
    player: MediaPlayerClass;
    standbyPlayer: MediaPlayerClass;
    swapPlayers: () => void;
    startKeepalive: () => void;
}

const PlayerPlayback: React.FC<PlayerPlaybackProps> = ({ player, standbyPlayer, swapPlayers, startKeepalive }) => {
    // Keep playback subscriptions mounted when the responsive view changes.
    const playback = usePlaybackController({ player, standbyPlayer, swapPlayers, onPlayRequested: startKeepalive });
    return <ResponsivePlayer playback={playback} />;
};

export const PlayerControls: React.FC = React.memo(() => {
    const firstAudioRef = useRef<HTMLAudioElement>(null);
    const secondAudioRef = useRef<HTMLAudioElement>(null);
    const keepaliveAudioRef = useRef<HTMLAudioElement>(null);
    const [players, setPlayers] = useState<MediaPlayerClass[]>([]);
    const [activePlayerIndex, setActivePlayerIndex] = useState(0);
    const isPlaying = useAppSelector(getIsPlaying);

    useEffect(() => {
        const audioSession = (navigator as NavigatorWithAudioSession).audioSession;
        if (!audioSession) return;
        try {
            // Tell supporting WebKit versions that this page provides primary media playback.
            audioSession.type = 'playback';
        } catch {
            // Audio Session is still experimental and may expose only part of the API.
        }
    }, []);

    useEffect(() => {
        const audio = keepaliveAudioRef.current;
        if (!audio) return;
        const source = URL.createObjectURL(createSilentAudio());
        audio.src = source;
        return () => URL.revokeObjectURL(source);
    }, []);

    const startKeepalive = useCallback(() => {
        const audio = keepaliveAudioRef.current;
        if (!audio || !audio.paused) return;
        void audio.play().catch(() => {
            // A later user-initiated Play can retry if WebKit rejects this attempt.
        });
    }, []);

    useEffect(() => {
        if (isPlaying) {
            startKeepalive();
        } else {
            keepaliveAudioRef.current?.pause();
        }
    }, [isPlaying, startKeepalive]);

    useEffect(() => {
        if (!firstAudioRef.current || !secondAudioRef.current) return;
        const volume = loadPlayerVolume();
        const createdPlayers = [firstAudioRef.current, secondAudioRef.current].map(element => {
            const player = MediaPlayer().create();
            player.initialize(element, undefined, false);
            if (volume) {
                player.setVolume(volume.volume);
                player.setMute(volume.muted);
            }
            return player;
        });
        setPlayers(createdPlayers);

        return () => {
            createdPlayers.forEach(player => player.reset());
        };
    }, []);

    const player = players[activePlayerIndex];
    const standbyPlayer = players[1 - activePlayerIndex];
    const swapPlayers = useCallback(() => setActivePlayerIndex(index => 1 - index), []);

    return (
        <>
            <PlaybackTimingPanel />
            <audio
                ref={keepaliveAudioRef}
                preload='auto'
                aria-hidden
                style={{ display: 'none' }}
                onEnded={() => isPlaying && startKeepalive()}
            />
            <audio ref={firstAudioRef} style={{ display: 'none' }} />
            <audio ref={secondAudioRef} style={{ display: 'none' }} />
            {player && standbyPlayer && (
                <PlayerPlayback
                    player={player}
                    standbyPlayer={standbyPlayer}
                    swapPlayers={swapPlayers}
                    startKeepalive={startKeepalive}
                />
            )}
        </>
    );
});
