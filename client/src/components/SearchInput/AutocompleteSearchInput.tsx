import React, { useEffect, useState } from 'react';
import { Autocomplete, TextField } from "@mui/material";
import { ISearchInputProps } from "./SearchInput";
import { useGetSearchSuggestionsQuery } from "../../apiClient";
import styles from './AutocompleteSearchInput.module.css';


export const AutocompleteSearchInput: React.FC<ISearchInputProps> = ({ value, onSearch }) => {
    const [query, setQuery] = useState(value ?? '');
    const { data: suggestions } = useGetSearchSuggestionsQuery(query, { skip: !query });

    useEffect(() => setQuery(value ?? ''), [value]);

    return (
        <Autocomplete
            freeSolo
            id="autocomplete-search"
            classes={{
                inputRoot: styles.inputRoot,
                paper: styles.paper,
                clearIndicator: styles.clearIndicator
            }}
            options={suggestions || []}
            value={value || null}
            inputValue={query}
            onInputChange={(_, input, reason) => {
                if (reason !== 'input' && reason !== 'clear') return;
                setQuery(input);
                if (!input.trim()) onSearch?.('');
            }}
            onChange={(_, newValue) => {
                if (newValue === null) return;
                setQuery(newValue);
                onSearch?.(newValue);
            }}
            renderInput={(params) => (
                <TextField
                    {...params}
                    placeholder={'Поиск'}
                />
            )}
        />
    );
}
