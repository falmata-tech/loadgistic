'use client';
import React from 'react';

// A row selection is a hint. The server-supplied accepted connections decide
// which partner may be shown and the grant command checks again on submit.
export const SharingPartnerContext=React.createContext('');
