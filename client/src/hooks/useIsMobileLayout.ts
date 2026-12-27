import useMediaQuery from '@mui/material/useMediaQuery';

export const useIsMobileLayout = () => useMediaQuery('(max-width:700px)', { noSsr: true });
