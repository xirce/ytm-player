import React from 'react';
import { Outlet } from 'react-router-dom';
import KeyboardArrowLeftIcon from '@mui/icons-material/KeyboardArrowLeft';
import { useIsMobileLayout } from '../../hooks/useIsMobileLayout';
import { useNavigateBack } from '../../hooks/useNavigateBack';
import styles from './BackNavigationLayout.module.css';

export const BackNavigationLayout: React.FC = () => {
    const isMobile = useIsMobileLayout();
    const goBack = useNavigateBack();

    return (
        <div className={isMobile ? styles.mobileContainer : styles.container}>
            {isMobile && (
                <div className={styles.backPositioner}>
                    <button type="button" className={styles.back} onClick={goBack} aria-label="Назад" title="Назад">
                        <KeyboardArrowLeftIcon fontSize="large" />
                    </button>
                </div>
            )}
            <Outlet />
        </div>
    );
};
