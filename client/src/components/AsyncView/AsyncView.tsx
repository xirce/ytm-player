import React, { Suspense } from 'react';

interface AsyncViewProps {
    pending?: React.ReactNode;
}

export class AsyncView extends React.Component<AsyncViewProps, { failed: boolean }> {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    render() {
        if (this.state.failed) return <p role='status'>Не удалось загрузить интерфейс.</p>;
        return <Suspense fallback={this.props.pending ?? null}>{this.props.children}</Suspense>;
    }
}
