import React from 'react';
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AutocompleteSearchInput } from "./AutocompleteSearchInput";

export const SearchControl: React.FC = () => {
    const [params, _] = useSearchParams();
    const query = params.get('q') ?? '';
    const navigate = useNavigate();
    const location = useLocation();

    const handleSearch = (query: string) => {
        let pathName = location.pathname;
        if (!query.trim()) {
            if (pathName.startsWith('/search') && params.has('q')) navigate(pathName);
            return;
        }
        if (!pathName.startsWith('/search')) {
            pathName = '/search';
        }
        navigate(`${pathName}?q=${encodeURIComponent(query)}`);
    }

    return <AutocompleteSearchInput onSearch={handleSearch} value={query} />;
};
