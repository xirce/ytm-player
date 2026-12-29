import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { MediaPlayer } from './ShakaPlayerAdapter';
import { TimeProgressBar } from './TimeProgressBar';

let mockSliderProps;
jest.mock('../Slider/SliderWrapper', () => ({
    SliderWrapper: props => {
        mockSliderProps = props;
        return <div />;
    }
}));
jest.mock('../../utils/playerPersistence', () => ({ loadPlayerProgress: () => null }));

test('playback updates cannot move the slider while dragging or while a seek is pending', () => {
    const container = document.createElement('div');
    const media = document.createElement('audio');
    const listeners = {};
    let playbackTime = 10;
    let seeking = false;
    Object.defineProperty(media, 'seeking', { get: () => seeking });
    const player = {
        getVideoElement: () => media,
        time: () => playbackTime,
        duration: () => 100,
        seek: jest.fn(),
        on: (event, listener) => { listeners[event] = listener; },
        off: jest.fn()
    };

    try {
        act(() => {
            ReactDOM.render(<TimeProgressBar player={player} canReadImmediately />, container);
        });
        expect(mockSliderProps).toMatchObject({ value: 10, max: 100, step: 1 });

        act(() => {
            mockSliderProps.onTouchStart();
            playbackTime = 11;
            listeners[MediaPlayer.events.PLAYBACK_TIME_UPDATED]();
        });
        expect(mockSliderProps.value).toBe(10);

        act(() => {
            mockSliderProps.onChange(new Event('change'), 50);
            playbackTime = 12;
            listeners[MediaPlayer.events.PLAYBACK_TIME_UPDATED]();
        });
        expect(mockSliderProps.value).toBe(50);

        act(() => mockSliderProps.onChangeCommitted(new Event('change'), 50));
        expect(player.seek).toHaveBeenCalledWith(50);

        act(() => listeners[MediaPlayer.events.PLAYBACK_TIME_UPDATED]());
        expect(mockSliderProps.value).toBe(50);

        act(() => {
            seeking = true;
            playbackTime = 40;
            listeners[MediaPlayer.events.PLAYBACK_TIME_UPDATED]();
        });
        expect(mockSliderProps.value).toBe(50);

        act(() => {
            seeking = false;
            playbackTime = 51;
            media.dispatchEvent(new Event('seeked'));
        });
        expect(mockSliderProps.value).toBe(51);

        act(() => {
            playbackTime = 52;
            listeners[MediaPlayer.events.PLAYBACK_TIME_UPDATED]();
        });
        expect(mockSliderProps.value).toBe(52);
    } finally {
        ReactDOM.unmountComponentAtNode(container);
    }
});
