import React, { createContext, useContext, useState, ReactNode } from 'react';

type VibeContextType = {
  accentColor: string;
  setAccentColor: (color: string) => void;
};

const VibeContext = createContext<VibeContextType>({
  accentColor: '#F97316', // Default orange
  setAccentColor: () => {},
});

export function VibeProvider({ children }: { children: ReactNode }) {
  const [accentColor, setAccentColor] = useState('#F97316');

  return (
    <VibeContext.Provider value={{ accentColor, setAccentColor }}>
      {children}
    </VibeContext.Provider>
  );
}

export function useVibe() {
  return useContext(VibeContext);
}