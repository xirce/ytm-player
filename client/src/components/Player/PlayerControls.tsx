import React, { useCallback, useEffect, useRef, useState } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import { MediaPlayer, type MediaPlayerClass } from './ShakaPlayerAdapter';
import { PlaybackTimingPanel } from './PlaybackTimingPanel';
import { DesktopPlayer } from './DesktopPlayer';
import { MobilePlayer } from './MobilePlayer';
import { usePlaybackController, type PlaybackController } from './usePlaybackController';
import { useAppDispatch, useAppSelector } from '../../store';
import { getIsPlaying, playerSlice } from '../../store/player';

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
    const isMobile = useMediaQuery('(max-width:700px)');
    const expanded = useAppSelector(state => state.player.isExpanded);
    const dispatch = useAppDispatch();

    useEffect(() => {
        if (!isMobile && expanded) dispatch(playerSlice.actions.setPlayerExpanded(false));
    }, [isMobile, expanded, dispatch]);

    return isMobile ? <MobilePlayer playback={playback} /> : <DesktopPlayer playback={playback} />;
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
        const createdPlayers = [firstAudioRef.current, secondAudioRef.current].map(element => {
            const player = MediaPlayer().create();
            player.initialize(element, undefined, false);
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
