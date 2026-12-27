import React from 'react';
import { ITrackProps, Track } from "./Track";
import { RemoveFromQueueAction } from '../Actions/RemoveFromQueueAction';
import DragIndicatorRounded from '@mui/icons-material/DragIndicatorRounded';
import styles from './QueueTrack.module.css';

export interface QueueTrackOptions {
    dragByHandle: boolean;
}

export interface IQueueTrackProps {
    item: ITrackProps;
    itemSelected: number;
    dragHandleProps: object;
    commonProps: QueueTrackOptions;
}

export class QueueTrack extends React.Component<IQueueTrackProps> {
    render() {
        const { item, dragHandleProps, commonProps: { dragByHandle } } = this.props;

        return (
            <div className={styles.container} {...(!dragByHandle ? dragHandleProps : {})}>
                <div className={styles.track}>
                    <Track {...item} playOnRowClick={dragByHandle} mobileDragHandle={dragByHandle}>
                        <RemoveFromQueueAction index={item.index} />
                    </Track>
                </div>
                {dragByHandle && (
                    <div
                        {...dragHandleProps}
                        className={styles.dragHandle}
                        data-drag-handle
                        aria-label='Перетащить трек'
                    >
                        <DragIndicatorRounded />
                    </div>
                )}
            </div>
        );
    }
}
